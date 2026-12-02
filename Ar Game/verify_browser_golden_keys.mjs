import { preview } from 'vite'
import { spawn } from 'child_process'
import http from 'http'
import https from 'https'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

console.log('=== STARTING BROWSER VERIFICATION FOR ALL 5 GOLDEN KEY ROOM REWARDS ===\n')

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PREVIEW_PORT = 4173
const DEBUG_PORT = 9224
const URL = `https://127.0.0.1:${PREVIEW_PORT}/`
const USER_DATA_DIR = path.resolve(__dirname, '.chrome-test-profile-keys')

const watchdog = setTimeout(() => {
  console.error('\n[WATCHDOG TIMEOUT] Verification script exceeded 60s total time limit. Force exiting.')
  process.exit(1)
}, 60000)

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

async function waitForUnlock(cdp, doorId, maxWaitMs = 4500) {
  const t0 = Date.now()
  while (Date.now() - t0 < maxWaitMs) {
    const isLocked = await cdp.evaluate(`window.__GAME_STORE__.getState().doors['${doorId}'].isLocked`)
    if (isLocked === false) return true
    await sleep(200)
  }
  return false
}

async function waitForVictory(cdp, maxWaitMs = 5000) {
  const t0 = Date.now()
  while (Date.now() - t0 < maxWaitMs) {
    const res = await cdp.evaluate(`(() => {
      const v = window.__FINAL_VAULT__;
      const store = window.__GAME_STORE__.getState();
      return {
        doorOpenAngle: v ? v.getDoorOpenAngle() : 0,
        doorVaultOpen: store.doors['door_vault']?.isOpen,
        gamePhase: store.gamePhase,
      };
    })()`)
    if (res.doorVaultOpen && res.doorOpenAngle > 1.0 && res.gamePhase === 'VICTORY') return true
    await sleep(250)
  }
  return false
}

async function run() {
  let server = null
  let chrome = null
  let cdp = null

  const checks = {
    check1_room1_key_animation_and_unlock_parlor: 'UNVERIFIED',
    check2_room2_key_animation_and_unlock_dining: 'UNVERIFIED',
    check3_room3_key_animation_and_unlock_lab: 'UNVERIFIED',
    check4_room4_key_animation_and_unlock_bedroom: 'UNVERIFIED',
    check5_room5_key_animation_and_vault_cinematic_victory: 'UNVERIFIED',
    check6_room5_reset_cleans_up_key_and_preserves_progression: 'UNVERIFIED',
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
    // ROOM 1: STUDY & LIBRARY GOLDEN KEY
    // =========================================================================
    console.log('\n--- 8. TEST ROOM 1: Study & Library Golden Key Animation ---')
    await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([-7.6, 1.55, 3.5], Math.PI / 2);
        store.setActiveRoom('study');
      })()
    `)
    await sleep(600)

    // Trigger key reward in Room 1
    const r1Start = await cdp.evaluate(`
      (() => {
        if (window.__DICE_CONTROLLER__) {
          window.__DICE_CONTROLLER__.triggerReward();
          return {
            triggered: true,
            parlorLockedBefore: window.__GAME_STORE__.getState().doors['door_parlor'].isLocked,
          };
        }
        return { triggered: false };
      })()
    `)
    console.log('   Room 1 Key Reward Triggered:', r1Start)

    // Phase B moment: Capture floating key in view
    await sleep(800)
    await cdp.captureScreenshot('golden_key_room1_manifest.png')

    // Wait for Phase C (journey) and Phase D (door unlock)
    const r1Unlocked = await waitForUnlock(cdp, 'door_parlor', 4500)
    const r1End = await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          parlorLockedAfter: store.doors['door_parlor'].isLocked,
          puzzlesSolved0: store.puzzlesSolved[0],
          currentPuzzleIndex: store.currentPuzzleIndex,
        };
      })()
    `)
    console.log('   Room 1 Progression Result:', { r1Unlocked, ...r1End })

    if (r1Start.parlorLockedBefore === true && r1Unlocked && r1End.puzzlesSolved0 === true) {
      checks.check1_room1_key_animation_and_unlock_parlor = 'PASS'
      console.log('   [PASS] Room 1 Golden Key completed journey and unlocked parlor door.')
    } else {
      checks.check1_room1_key_animation_and_unlock_parlor = 'FAIL'
      console.error('   [FAIL] Room 1 Golden Key failed to unlock parlor door.')
    }

    // =========================================================================
    // ROOM 2: MUSIC PARLOR GOLDEN KEY
    // =========================================================================
    console.log('\n--- 9. TEST ROOM 2: Music Parlor Golden Key Animation ---')
    await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([7.5, 1.55, 3.5], 0);
        store.setActiveRoom('parlor');
      })()
    `)
    await sleep(600)

    const r2Start = await cdp.evaluate(`
      (() => {
        if (window.__CARD_CONTROLLER__) {
          window.__CARD_CONTROLLER__.triggerReward();
          return {
            triggered: true,
            diningLockedBefore: window.__GAME_STORE__.getState().doors['door_dining'].isLocked,
          };
        }
        return { triggered: false };
      })()
    `)
    console.log('   Room 2 Key Reward Triggered:', r2Start)

    await sleep(800)
    await cdp.captureScreenshot('golden_key_room2_manifest.png')

    const r2Unlocked = await waitForUnlock(cdp, 'door_dining', 4500)
    const r2End = await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          diningLockedAfter: store.doors['door_dining'].isLocked,
          puzzlesSolved1: store.puzzlesSolved[1],
          currentPuzzleIndex: store.currentPuzzleIndex,
        };
      })()
    `)
    console.log('   Room 2 Progression Result:', { r2Unlocked, ...r2End })

    if (r2Start.diningLockedBefore === true && r2Unlocked && r2End.puzzlesSolved1 === true) {
      checks.check2_room2_key_animation_and_unlock_dining = 'PASS'
      console.log('   [PASS] Room 2 Golden Key completed journey and unlocked dining door.')
    } else {
      checks.check2_room2_key_animation_and_unlock_dining = 'FAIL'
      console.error('   [FAIL] Room 2 Golden Key failed to unlock dining door.')
    }

    // =========================================================================
    // ROOM 3: DINING HALL GOLDEN KEY
    // =========================================================================
    console.log('\n--- 10. TEST ROOM 3: Dining Hall Golden Key Animation ---')
    await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([-7.5, 1.55, -4.5], -Math.PI / 2);
        store.setActiveRoom('dining');
      })()
    `)
    await sleep(600)

    const r3Start = await cdp.evaluate(`
      (() => {
        if (window.__URN_CONTROLLER__) {
          window.__URN_CONTROLLER__.triggerReward();
          return {
            triggered: true,
            labLockedBefore: window.__GAME_STORE__.getState().doors['door_lab'].isLocked,
          };
        }
        return { triggered: false };
      })()
    `)
    console.log('   Room 3 Key Reward Triggered:', r3Start)

    await sleep(800)
    await cdp.captureScreenshot('golden_key_room3_manifest.png')

    const r3Unlocked = await waitForUnlock(cdp, 'door_lab', 4500)
    const r3End = await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          labLockedAfter: store.doors['door_lab'].isLocked,
          puzzlesSolved2: store.puzzlesSolved[2],
          currentPuzzleIndex: store.currentPuzzleIndex,
        };
      })()
    `)
    console.log('   Room 3 Progression Result:', { r3Unlocked, ...r3End })

    if (r3Start.labLockedBefore === true && r3Unlocked && r3End.puzzlesSolved2 === true) {
      checks.check3_room3_key_animation_and_unlock_lab = 'PASS'
      console.log('   [PASS] Room 3 Golden Key completed journey and unlocked lab door.')
    } else {
      checks.check3_room3_key_animation_and_unlock_lab = 'FAIL'
      console.error('   [FAIL] Room 3 Golden Key failed to unlock lab door.')
    }

    // =========================================================================
    // ROOM 4: ALCHEMIST LABORATORY GOLDEN KEY
    // =========================================================================
    console.log('\n--- 11. TEST ROOM 4: Alchemist Laboratory Golden Key Animation ---')
    await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([11.5, 1.55, -4.5], Math.PI / 2);
        store.setActiveRoom('lab');
      })()
    `)
    await sleep(600)

    const r4Start = await cdp.evaluate(`
      (() => {
        if (window.__LAB_CONTROLLER__) {
          window.__LAB_CONTROLLER__.triggerReward();
          return {
            triggered: true,
            bedroomLockedBefore: window.__GAME_STORE__.getState().doors['door_bedroom'].isLocked,
          };
        }
        return { triggered: false };
      })()
    `)
    console.log('   Room 4 Key Reward Triggered:', r4Start)

    await sleep(800)
    await cdp.captureScreenshot('golden_key_room4_manifest.png')

    const r4Unlocked = await waitForUnlock(cdp, 'door_bedroom', 4500)
    const r4End = await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          bedroomLockedAfter: store.doors['door_bedroom'].isLocked,
          puzzlesSolved3: store.puzzlesSolved[3],
          currentPuzzleIndex: store.currentPuzzleIndex,
        };
      })()
    `)
    console.log('   Room 4 Progression Result:', { r4Unlocked, ...r4End })

    if (r4Start.bedroomLockedBefore === true && r4Unlocked && r4End.puzzlesSolved3 === true) {
      checks.check4_room4_key_animation_and_unlock_bedroom = 'PASS'
      console.log('   [PASS] Room 4 Golden Key completed journey and unlocked bedroom door.')
    } else {
      checks.check4_room4_key_animation_and_unlock_bedroom = 'FAIL'
      console.error('   [FAIL] Room 4 Golden Key failed to unlock bedroom door.')
    }

    // =========================================================================
    // ROOM 5: BEDROOM & VAULT GOLDEN KEY & VICTORY CINEMATIC
    // =========================================================================
    console.log('\n--- 12. TEST ROOM 5: Bayesian Vault Key Animation & Cinematic Victory ---')
    await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([5.85, 1.55, -12.5], -Math.PI / 2);
        store.setActiveRoom('bedroom');
        if (window.__CAMERA__) {
          window.__CAMERA__.position.set(5.85, 1.55, -12.5);
          window.__CAMERA__.lookAt(6.55, 1.05, -12.5);
        }
      })()
    `)
    await sleep(600)

    // Submit correct answer 1/12 on keypad
    const r5Start = await cdp.evaluate(`
      (() => {
        const v = window.__FINAL_VAULT__;
        const c = window.__VAULT_CONSOLE__;
        v.pressKey('CLEAR');
        c.pressButton('1');
        c.pressButton('/');
        c.pressButton('1');
        c.pressButton('2');
        c.pressButton('SUBMIT');
        return {
          buffer: v.getBuffer(),
          isSolved: v.isSolved(),
          isRewardActive: v.isRewardActive(),
          isAnimating: v.isAnimating(),
        };
      })()
    `)
    console.log('   Room 5 Submission Result:', r5Start)

    await sleep(600)
    await cdp.captureScreenshot('golden_key_room5_manifest.png')

    // Wait for vault victory
    const r5Victory = await waitForVictory(cdp, 4500)
    await cdp.captureScreenshot('golden_key_room5_unlocked.png')

    const r5End = await cdp.evaluate(`
      (() => {
        const v = window.__FINAL_VAULT__;
        const store = window.__GAME_STORE__.getState();
        return {
          isSolved: v.isSolved(),
          doorOpenAngle: v.getDoorOpenAngle(),
          unlockProgress: v.getUnlockProgress(),
          doorVaultOpen: store.doors['door_vault']?.isOpen,
          doorFrontOpen: store.doors['door_front']?.isOpen,
          gamePhase: store.gamePhase,
        };
      })()
    `)
    console.log('   Room 5 Cinematic Result:', { r5Victory, ...r5End })

    if (
      r5Start.isSolved === true &&
      r5Victory &&
      r5End.doorOpenAngle > 1.0 &&
      r5End.doorVaultOpen === true &&
      r5End.doorFrontOpen === true &&
      r5End.gamePhase === 'VICTORY'
    ) {
      checks.check5_room5_key_animation_and_vault_cinematic_victory = 'PASS'
      console.log('   [PASS] Room 5 Golden Key and Vault cinematic completed with VICTORY.')
    } else {
      checks.check5_room5_key_animation_and_vault_cinematic_victory = 'FAIL'
      console.error('   [FAIL] Room 5 Key and Vault cinematic incomplete.')
    }

    // =========================================================================
    // ROOM 5 RESET IDEMPOTENCY CHECK
    // =========================================================================
    console.log('\n--- 13. TEST ROOM 5: Reset Idempotency & Progression Preservation ---')
    const resetResult = await cdp.evaluate(`
      (() => {
        const v = window.__FINAL_VAULT__;
        v.resetRoom();
        const store = window.__GAME_STORE__.getState();
        return {
          isRewardActive: v.isRewardActive(),
          isSolved: v.isSolved(),
          doorOpenAngle: v.getDoorOpenAngle(),
          doorVaultLocked: store.doors['door_vault']?.isLocked,
          puzzlesSolved: store.puzzlesSolved,
        };
      })()
    `)
    console.log('   Reset Result:', resetResult)

    if (
      resetResult.isRewardActive === false &&
      resetResult.isSolved === false &&
      resetResult.doorVaultLocked === true &&
      resetResult.puzzlesSolved[0] === true &&
      resetResult.puzzlesSolved[1] === true &&
      resetResult.puzzlesSolved[2] === true &&
      resetResult.puzzlesSolved[3] === true &&
      resetResult.puzzlesSolved[4] === false
    ) {
      checks.check6_room5_reset_cleans_up_key_and_preserves_progression = 'PASS'
      console.log('   [PASS] Reset cleanly removed key, locked vault, and preserved Rooms 1-4.')
    } else {
      checks.check6_room5_reset_cleans_up_key_and_preserves_progression = 'FAIL'
      console.error('   [FAIL] Reset failed idempotency / progression preservation.')
    }

  } catch (err) {
    console.error('\nVerification Run Error:', err.message)
  } finally {
    clearTimeout(watchdog)
    if (cdp) cdp.close()
    if (chrome) {
      try {
        chrome.kill()
      } catch {
        // ignore
      }
    }
    if (server) {
      try {
        await server.close()
      } catch {
        // ignore
      }
    }

    console.log('\n======================================================')
    console.log('BROWSER VERIFICATION SUMMARY:')
    for (const [key, val] of Object.entries(checks)) {
      console.log(`  ${key}: ${val}`)
    }
    console.log('======================================================\n')

    const allPassed = Object.values(checks).every((v) => v === 'PASS')
    process.exit(allPassed ? 0 : 1)
  }
}

run()
