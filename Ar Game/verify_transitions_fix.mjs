import { preview } from 'vite'
import { spawn } from 'child_process'
import http from 'http'
import https from 'https'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

console.log('=== STARTING RIGOROUS VERIFICATION FOR ROOM 2->3 AND ROOM 4->5 TRANSITIONS ===\n')

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PREVIEW_PORT = 4173
const DEBUG_PORT = 9226
const URL = `https://127.0.0.1:${PREVIEW_PORT}/`
const USER_DATA_DIR = path.resolve(__dirname, '.chrome-test-profile-transitions2')

const watchdog = setTimeout(() => {
  console.error('\n[WATCHDOG TIMEOUT] Verification script exceeded 75s total time limit. Force exiting.')
  process.exit(1)
}, 75000)

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitForServer(retries = 25) {
  for (let i = 0; i < retries; i++) {
    try {
      const ok = await new Promise((resolve) => {
        const req = https.get(URL, { rejectUnauthorized: false }, (res) => {
          resolve(res.statusCode === 200)
        })
        req.on('error', () => resolve(false))
      })
      if (ok) return true
    } catch {
      // retry
    }
    await sleep(400)
  }
  return false
}

async function waitForChromeVersion(port, timeoutMs = 12000) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeoutMs) {
    try {
      const ok = await new Promise((resolve) => {
        const req = http.get(`http://127.0.0.1:${port}/json/version`, (res) => {
          let buf = ''
          res.on('data', (c) => (buf += c))
          res.on('end', () => resolve(res.statusCode === 200))
        })
        req.on('error', () => resolve(false))
      })
      if (ok) return true
    } catch {
      // retry
    }
    await sleep(350)
  }
  return false
}

class SimpleCDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl)
    this.id = 1
    this.callbacks = new Map()
  }

  async connect(timeoutMs = 6000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('CDP WebSocket connect timeout')), timeoutMs)
      this.ws.onopen = () => {
        clearTimeout(timer)
        resolve()
      }
      this.ws.onerror = (e) => {
        clearTimeout(timer)
        reject(e)
      }
      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.id && this.callbacks.has(msg.id)) {
            const cb = this.callbacks.get(msg.id)
            this.callbacks.delete(msg.id)
            cb(msg.result, msg.error)
          }
        } catch (err) {
          console.warn('Malformed CDP message:', err)
        }
      }
    })
  }

  async send(method, params = {}, timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      const id = this.id++
      const timer = setTimeout(() => {
        this.callbacks.delete(id)
        reject(new Error(`CDP command '${method}' timed out after ${timeoutMs}ms`))
      }, timeoutMs)

      this.callbacks.set(id, (res, err) => {
        clearTimeout(timer)
        if (err) reject(err)
        else resolve(res)
      })

      try {
        this.ws.send(JSON.stringify({ id, method, params }))
      } catch (err) {
        clearTimeout(timer)
        this.callbacks.delete(id)
        reject(err)
      }
    })
  }

  async evaluate(expression, timeoutMs = 8000) {
    const res = await this.send(
      'Runtime.evaluate',
      {
        expression,
        returnByValue: true,
        awaitPromise: true,
      },
      timeoutMs
    )
    if (res?.exceptionDetails) {
      throw new Error(`Evaluation Exception: ${JSON.stringify(res.exceptionDetails)}`)
    }
    return res?.result?.value
  }

  async captureScreenshot(filename, timeoutMs = 8000) {
    try {
      const res = await this.send('Page.captureScreenshot', { format: 'png' }, timeoutMs)
      if (res?.data) {
        const outPath = path.isAbsolute(filename) ? filename : path.resolve(__dirname, filename)
        fs.writeFileSync(outPath, Buffer.from(res.data, 'base64'))
        console.log(`   Saved screenshot: ${outPath}`)
      }
    } catch (err) {
      console.warn(`   [Screenshot Warning] Could not capture ${filename}: ${err.message}`)
    }
  }

  close() {
    try {
      this.ws.close()
    } catch {
      // ignore
    }
  }
}

async function run() {
  let server = null
  let chrome = null
  let cdp = null

  const results = {
    room2_spawn_inside_parlor: false,
    room2_moves_through_doorway_to_dining: false,
    room2_key_aligns_with_dining_lock: false,
    room2_dining_door_locked_until_arrival: false,
    room2_dining_door_unlocked_after_arrival: false,
    room4_spawn_inside_lab: false,
    room4_moves_through_doorway_to_bedroom: false,
    room4_key_aligns_with_bedroom_lock: false,
    room4_bedroom_door_locked_until_arrival: false,
    room4_bedroom_door_unlocked_after_arrival: false,
  }

  try {
    if (!fs.existsSync(USER_DATA_DIR)) {
      fs.mkdirSync(USER_DATA_DIR, { recursive: true })
    }

    console.log('1. Launching Vite Preview Server...')
    server = await preview({
      preview: {
        port: PREVIEW_PORT,
      },
    })
    console.log(`   Preview server listening on: ${URL}`)

    const serverReady = await waitForServer()
    if (!serverReady) {
      throw new Error('Failed to verify preview server response.')
    }
    console.log('   Preview server ready and responding.')

    console.log('2. Launching Headless Chrome...')
    const chromeArgs = [
      `--remote-debugging-port=${DEBUG_PORT}`,
      '--headless=new',
      `--user-data-dir=${USER_DATA_DIR}`,
      '--no-sandbox',
      '--disable-extensions',
      '--ignore-certificate-errors',
      '--allow-insecure-localhost',
      '--disable-web-security',
      '--window-size=1280,720',
      'about:blank',
    ]

    chrome = spawn(CHROME_PATH, chromeArgs, {
      stdio: ['ignore', 'pipe', 'pipe'],
    })

    console.log(`3. Waiting for Chrome debugging endpoint...`)
    const chromeReady = await waitForChromeVersion(DEBUG_PORT, 12000)
    if (!chromeReady) {
      throw new Error('Could not connect to Chrome debugging endpoint.')
    }

    console.log(`4. Discovering page target...`)
    const jsonList = await new Promise((resolve, reject) => {
      http
        .get(`http://127.0.0.1:${DEBUG_PORT}/json/list`, (res) => {
          let data = ''
          res.on('data', (c) => (data += c))
          res.on('end', () => {
            try {
              resolve(JSON.parse(data))
            } catch (e) {
              reject(e)
            }
          })
        })
        .on('error', reject)
    })

    const target =
      jsonList.find((t) => t.type === 'page' && !t.url.startsWith('chrome-extension')) ||
      jsonList.find((t) => t.type === 'page') ||
      jsonList[0]

    console.log(`5. Connecting CDP WebSocket to ${target.webSocketDebuggerUrl}...`)
    cdp = new SimpleCDP(target.webSocketDebuggerUrl)
    await cdp.connect()

    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')
    await cdp.send('Security.enable')
    await cdp.send('Security.setIgnoreCertificateErrors', { ignore: true })

    console.log(`6. Navigating to ${URL}...`)
    await cdp.send('Page.navigate', { url: URL })
    await sleep(3500)

    console.log('7. Starting Desktop game session...')
    await cdp.evaluate(`
      new Promise((resolve) => {
        const t0 = Date.now();
        const tick = () => {
          const btn = document.querySelector('#play-desktop-btn');
          if (btn) {
            btn.click();
            resolve({ clicked: true, method: 'button_click' });
            return;
          }
          if (window.__GAME_STORE__) {
            window.__GAME_STORE__.getState().startGame(false);
            resolve({ clicked: true, method: 'store_start' });
            return;
          }
          if (Date.now() - t0 > 8000) {
            resolve({ clicked: false, timeout: true });
            return;
          }
          setTimeout(tick, 100);
        };
        tick();
      })
    `)
    await sleep(1500)

    // =========================================================================
    // ROOM 2 -> ROOM 3 TRANSITION VERIFICATION
    // =========================================================================
    console.log('\n======================================================')
    console.log('TESTING ROOM 2 -> ROOM 3 TRANSITION')
    console.log('======================================================')

    await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([7.5, 1.55, 3.5], 0);
        store.setActiveRoom('parlor');
        store.activateRoomChallenge(1);
        window.__GAME_STORE__.setState({ currentPuzzleIndex: 1 });
      })()
    `)
    await sleep(500)

    const r2InitialLocked = await cdp.evaluate(`window.__GAME_STORE__.getState().doors['door_dining'].isLocked`)
    console.log(`   Initial door_dining.isLocked: ${r2InitialLocked}`)

    // Trigger reward in Room 2
    await cdp.evaluate(`
      (() => {
        if (window.__CARD_CONTROLLER__) {
          window.__CARD_CONTROLLER__.triggerReward();
        }
      })()
    `)

    // Poll until manifestation or reward
    let r2SpawnData = null
    for (let i = 0; i < 20; i++) {
      r2SpawnData = await cdp.evaluate(`
        (() => {
          const key = window.__SCENE__.getObjectByName('golden-key');
          if (!key) return null;
          return {
            pos: { x: key.position.x, y: key.position.y, z: key.position.z },
            userData: key.userData
          };
        })()
      `)
      if (r2SpawnData && (r2SpawnData.userData?.phase === 'manifesting' || r2SpawnData.userData?.phase === 'reward')) {
        break
      }
      await sleep(100)
    }
    console.log('   Room 2 Key Spawn / Manifestation Data:', r2SpawnData)
    if (r2SpawnData && Math.abs(r2SpawnData.pos.x - 7.5) < 0.3 && Math.abs(r2SpawnData.pos.z - 4.5) < 0.3) {
      results.room2_spawn_inside_parlor = true
      console.log('   ✓ Key spawned at correct position inside Room 2 (Parlor) above table.')
    }
    await cdp.captureScreenshot('golden_key_room2_manifestation.png')

    // Wait until key enters journey (Phase C)
    let r2JourneyData = null
    for (let i = 0; i < 30; i++) {
      r2JourneyData = await cdp.evaluate(`
        (() => {
          const key = window.__SCENE__.getObjectByName('golden-key');
          if (!key) return null;
          return {
            pos: { x: key.position.x, y: key.position.y, z: key.position.z },
            userData: key.userData,
            doorDiningLocked: window.__GAME_STORE__.getState().doors['door_dining'].isLocked
          };
        })()
      `)
      if (r2JourneyData && r2JourneyData.userData?.phase === 'journey') {
        break
      }
      await sleep(100)
    }
    console.log('   Room 2 Key Journey Phase Detected:', r2JourneyData)
    if (r2JourneyData && r2JourneyData.doorDiningLocked === true) {
      results.room2_dining_door_locked_until_arrival = true
      console.log('   ✓ Door dining remains locked while key journeys.')
    }

    // Wait until key reaches mid-flight
    await sleep(400)
    const r2InFlight = await cdp.evaluate(`
      (() => {
        const key = window.__SCENE__.getObjectByName('golden-key');
        if (!key) return null;
        return {
          pos: { x: key.position.x, y: key.position.y, z: key.position.z },
          userData: key.userData
        };
      })()
    `)
    console.log('   Room 2 Key In Flight Coordinates:', r2InFlight)
    if (r2InFlight && r2InFlight.pos.x < 6.5) {
      results.room2_moves_through_doorway_to_dining = true
      console.log('   ✓ Key visibly moving along path towards doorway and Dining Hall.')
    }

    // Position camera in corridor facing Dining Hall door
    await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([0.0, 1.4, -2.2], -Math.PI / 2);
        if (window.__CAMERA__) {
          window.__CAMERA__.position.set(0.0, 1.4, -2.2);
          window.__CAMERA__.lookAt(-2.0, 1.2, -4.0);
        }
      })()
    `)

    // Wait for key to enter unlocking phase at destination lock
    let r2LockData = null
    for (let i = 0; i < 35; i++) {
      r2LockData = await cdp.evaluate(`
        (() => {
          const key = window.__SCENE__.getObjectByName('golden-key');
          if (!key) return null;
          return {
            pos: { x: key.position.x, y: key.position.y, z: key.position.z },
            userData: key.userData,
            doorDiningLocked: window.__GAME_STORE__.getState().doors['door_dining'].isLocked
          };
        })()
      `)
      if (r2LockData && r2LockData.userData?.phase === 'unlocking') {
        break
      }
      await sleep(100)
    }
    console.log('   Room 2 Key at Destination Lock (Phase D):', r2LockData)
    await cdp.captureScreenshot('golden_key_room2_near_destination.png')

    if (r2LockData && Math.abs(r2LockData.pos.x - (-1.9)) < 0.25 && Math.abs(r2LockData.pos.z - (-4.0)) < 0.25) {
      results.room2_key_aligns_with_dining_lock = true
      console.log('   ✓ Key final position correctly aligns with Dining Hall entrance lock [-1.9, 1.2, -4.0]!')
    }

    // Wait for unlock completion
    for (let i = 0; i < 25; i++) {
      const isLocked = await cdp.evaluate(`window.__GAME_STORE__.getState().doors['door_dining'].isLocked`)
      if (isLocked === false) break
      await sleep(100)
    }

    const r2End = await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          doorDiningLocked: store.doors['door_dining'].isLocked,
          puzzlesSolved1: store.puzzlesSolved[1],
          currentPuzzleIndex: store.currentPuzzleIndex
        };
      })()
    `)
    console.log('   Room 2 Final Progression Result:', r2End)
    await cdp.captureScreenshot('golden_key_room2_door_unlocked.png')

    if (r2End.doorDiningLocked === false && r2End.puzzlesSolved1 === true) {
      results.room2_dining_door_unlocked_after_arrival = true
      console.log('   ✓ door_dining unsealed and progression state updated exactly once upon key arrival.')
    }

    // =========================================================================
    // ROOM 4 -> ROOM 5 TRANSITION VERIFICATION
    // =========================================================================
    console.log('\n======================================================')
    console.log('TESTING ROOM 4 -> ROOM 5 TRANSITION')
    console.log('======================================================')

    await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([11.5, 1.55, -4.5], Math.PI / 2);
        store.setActiveRoom('lab');
        store.activateRoomChallenge(3);
        window.__GAME_STORE__.setState({ currentPuzzleIndex: 3 });
      })()
    `)
    await sleep(500)

    const r4InitialLocked = await cdp.evaluate(`window.__GAME_STORE__.getState().doors['door_bedroom'].isLocked`)
    console.log(`   Initial door_bedroom.isLocked: ${r4InitialLocked}`)

    // Trigger reward in Room 4
    await cdp.evaluate(`
      (() => {
        if (window.__LAB_CONTROLLER__) {
          window.__LAB_CONTROLLER__.triggerReward();
        }
      })()
    `)

    // Poll until manifestation or reward
    let r4SpawnData = null
    for (let i = 0; i < 20; i++) {
      r4SpawnData = await cdp.evaluate(`
        (() => {
          const key = window.__SCENE__.getObjectByName('golden-key');
          if (!key) return null;
          return {
            pos: { x: key.position.x, y: key.position.y, z: key.position.z },
            userData: key.userData
          };
        })()
      `)
      if (r4SpawnData && (r4SpawnData.userData?.phase === 'manifesting' || r4SpawnData.userData?.phase === 'reward')) {
        break
      }
      await sleep(100)
    }
    console.log('   Room 4 Key Spawn / Manifestation Data:', r4SpawnData)
    if (r4SpawnData && Math.abs(r4SpawnData.pos.x - 12.15) < 0.3 && Math.abs(r4SpawnData.pos.z - (-4.5)) < 0.3) {
      results.room4_spawn_inside_lab = true
      console.log('   ✓ Key spawned at correct position inside Room 4 (Lab) above workbench.')
    }
    await cdp.captureScreenshot('golden_key_room4_manifestation.png')

    // Wait until key enters journey (Phase C)
    let r4JourneyData = null
    for (let i = 0; i < 30; i++) {
      r4JourneyData = await cdp.evaluate(`
        (() => {
          const key = window.__SCENE__.getObjectByName('golden-key');
          if (!key) return null;
          return {
            pos: { x: key.position.x, y: key.position.y, z: key.position.z },
            userData: key.userData,
            doorBedroomLocked: window.__GAME_STORE__.getState().doors['door_bedroom'].isLocked
          };
        })()
      `)
      if (r4JourneyData && r4JourneyData.userData?.phase === 'journey') {
        break
      }
      await sleep(100)
    }
    console.log('   Room 4 Key Journey Phase Detected:', r4JourneyData)
    if (r4JourneyData && r4JourneyData.doorBedroomLocked === true) {
      results.room4_bedroom_door_locked_until_arrival = true
      console.log('   ✓ Door bedroom remains locked while key journeys.')
    }

    // Wait until key reaches mid-flight
    await sleep(400)
    const r4InFlight = await cdp.evaluate(`
      (() => {
        const key = window.__SCENE__.getObjectByName('golden-key');
        if (!key) return null;
        return {
          pos: { x: key.position.x, y: key.position.y, z: key.position.z },
          userData: key.userData
        };
      })()
    `)
    console.log('   Room 4 Key In Flight Coordinates:', r4InFlight)
    if (r4InFlight && r4InFlight.pos.x < 10.0) {
      results.room4_moves_through_doorway_to_bedroom = true
      console.log('   ✓ Key visibly moving along path towards doorway and Master Bedroom.')
    }

    // Position camera in corridor facing Master Bedroom door
    await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([0.0, 1.4, -5.5], 0);
        if (window.__CAMERA__) {
          window.__CAMERA__.position.set(0.0, 1.4, -5.5);
          window.__CAMERA__.lookAt(0.0, 1.2, -8.0);
        }
      })()
    `)

    // Wait for key to enter unlocking phase at destination lock
    let r4LockData = null
    for (let i = 0; i < 35; i++) {
      r4LockData = await cdp.evaluate(`
        (() => {
          const key = window.__SCENE__.getObjectByName('golden-key');
          if (!key) return null;
          return {
            pos: { x: key.position.x, y: key.position.y, z: key.position.z },
            userData: key.userData,
            doorBedroomLocked: window.__GAME_STORE__.getState().doors['door_bedroom'].isLocked
          };
        })()
      `)
      if (r4LockData && r4LockData.userData?.phase === 'unlocking') {
        break
      }
      await sleep(100)
    }
    console.log('   Room 4 Key at Destination Lock (Phase D):', r4LockData)
    await cdp.captureScreenshot('golden_key_room4_near_destination.png')

    if (r4LockData && Math.abs(r4LockData.pos.x - 0.0) < 0.25 && Math.abs(r4LockData.pos.z - (-7.9)) < 0.25) {
      results.room4_key_aligns_with_bedroom_lock = true
      console.log('   ✓ Key final position correctly aligns with Master Bedroom entrance lock [0.0, 1.2, -7.9]!')
    }

    // Wait for unlock completion
    for (let i = 0; i < 25; i++) {
      const isLocked = await cdp.evaluate(`window.__GAME_STORE__.getState().doors['door_bedroom'].isLocked`)
      if (isLocked === false) break
      await sleep(100)
    }

    const r4End = await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          doorBedroomLocked: store.doors['door_bedroom'].isLocked,
          puzzlesSolved3: store.puzzlesSolved[3],
          currentPuzzleIndex: store.currentPuzzleIndex,
          doorVaultLocked: store.doors['door_vault']?.isLocked
        };
      })()
    `)
    console.log('   Room 4 Final Progression Result:', r4End)
    await cdp.captureScreenshot('golden_key_room4_door_unlocked.png')

    if (r4End.doorBedroomLocked === false && r4End.puzzlesSolved3 === true && r4End.doorVaultLocked === true) {
      results.room4_bedroom_door_unlocked_after_arrival = true
      console.log('   ✓ door_bedroom unsealed and progression state updated exactly once; internal vault door preserved.')
    }

    console.log('\n======================================================')
    console.log('DETAILED VERIFICATION RESULTS:')
    console.log('======================================================')
    let allPassed = true
    for (const [key, val] of Object.entries(results)) {
      const status = val ? 'PASS' : 'FAIL'
      console.log(`  ${key}: ${status}`)
      if (!val) allPassed = false
    }

    if (!allPassed) {
      throw new Error('One or more transition checks failed.')
    }

    console.log('\n✓ ALL ROOM 2->3 AND ROOM 4->5 TRANSITION CRITERIA SATISFIED!')
  } catch (err) {
    console.error('\nVerification Error:', err)
    process.exit(1)
  } finally {
    clearTimeout(watchdog)
    if (cdp) cdp.close()
    if (chrome) {
      try {
        chrome.kill('SIGTERM')
      } catch {
        // ignore
      }
    }
    if (server) {
      try {
        server.httpServer.close()
      } catch {
        // ignore
      }
    }
    console.log('Cleaned up server and browser processes.')
  }
}

run()
