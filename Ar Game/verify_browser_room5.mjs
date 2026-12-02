import { preview } from 'vite'
import { spawn } from 'child_process'
import http from 'http'
import https from 'https'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

console.log('=== STARTING BROWSER VERIFICATION FOR ROOM 5 ===\n')

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PREVIEW_PORT = 4173
const DEBUG_PORT = 9222
const URL = `https://127.0.0.1:${PREVIEW_PORT}/`
const USER_DATA_DIR = path.resolve(__dirname, '.chrome-test-profile-room5')

// Overall safety watchdog timer (60s maximum total run time)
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

// Resilient Chrome DevTools Protocol Client with strict per-command timeouts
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
    const id = this.id++
    return new Promise((resolve, reject) => {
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
        console.log(`Saved screenshot: ${outPath}`)
      }
    } catch (err) {
      console.warn(`[Screenshot Warning] Could not capture ${filename}: ${err.message}`)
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

  try {
    if (!fs.existsSync(USER_DATA_DIR)) {
      fs.mkdirSync(USER_DATA_DIR, { recursive: true })
    }

    // 1. Start Vite preview server programmatically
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

    // 2. Launch Headless Chrome with isolated absolute user-data-dir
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

    let chromeStderr = ''
    let chromeEarlyExit = false
    let chromeExitCode = null
    let chromeExitSignal = null

    chrome = spawn(CHROME_PATH, chromeArgs, {
      stdio: ['ignore', 'pipe', 'pipe'],
    })

    chrome.stderr.on('data', (chunk) => {
      chromeStderr += chunk.toString()
    })
    chrome.stdout.on('data', () => {
      // drain stdout
    })
    chrome.on('error', (err) => {
      console.error(`[Chrome Spawn Error]: ${err.message}`)
    })
    chrome.on('exit', (code, signal) => {
      chromeEarlyExit = true
      chromeExitCode = code
      chromeExitSignal = signal
      if (code !== null && code !== 0) {
        console.warn(`[Chrome Exited Early] code=${code}, signal=${signal}\nStderr: ${chromeStderr}`)
      }
    })

    // 3. Poll http://127.0.0.1:9222/json/version with a finite timeout
    console.log(`3. Waiting for Chrome debugging endpoint (http://127.0.0.1:${DEBUG_PORT}/json/version)...`)
    const chromeReady = await waitForChromeVersion(DEBUG_PORT, 12000)
    if (!chromeReady) {
      const exitDetail = chromeEarlyExit
        ? `Chrome process exited early with code=${chromeExitCode}, signal=${chromeExitSignal}.`
        : 'Chrome did not respond on debugging port within 12s timeout.'
      throw new Error(
        `Could not connect to Chrome debugging endpoint. ${exitDetail}\nChrome stderr: ${chromeStderr.slice(-400)}`
      )
    }

    // 4. Query /json/list to discover the actual page target
    console.log(`4. Discovering page target from http://127.0.0.1:${DEBUG_PORT}/json/list...`)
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

    if (!target?.webSocketDebuggerUrl) {
      throw new Error('No valid page target found in Chrome /json/list')
    }

    console.log(`   Selected target: [${target.type}] ${target.title} (${target.url})`)
    cdp = new SimpleCDP(target.webSocketDebuggerUrl)
    await cdp.connect()
    console.log('   CDP connected successfully.')

    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')
    await cdp.send('Security.enable')
    await cdp.send('Security.setIgnoreCertificateErrors', { ignore: true })

    // 5. Navigate to preview server
    console.log(`5. Navigating to ${URL}...`)
    await cdp.send('Page.navigate', { url: URL })

    // Wait for 3D canvas and game initialization
    console.log('6. Waiting for 3D Three.js canvas initialization...')
    await sleep(3500)

    // 7. Initialize Game and Transition to Room 5
    console.log('7. Initializing Game State into Room 5...')
    const initState = await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__;
        store.setState({
          gameStarted: true,
          gamePhase: 'PLAYING',
          isPaused: false,
          currentPuzzleIndex: 4,
          puzzlesSolved: [true, true, true, true, false],
          challengeStarted: [true, true, true, true, true],
          activeRoom: 'bedroom',
          playerPosition: [0, 1.65, -9.0],
          playerRotationY: 0,
        });
        store.getState().unlockDoor('door_bedroom');
        const s = store.getState();
        return {
          currentPuzzleIndex: s.currentPuzzleIndex,
          puzzlesSolved: s.puzzlesSolved,
          gamePhase: s.gamePhase,
          activeRoom: s.activeRoom,
          doorBedroomOpen: !s.doors['door_bedroom']?.isLocked,
        };
      })()
    `)
    console.log('   Initialized state:', JSON.stringify(initState))
    await sleep(800)

    // Position 1: Entrance View
    console.log('8. Inspecting Room 5 from Entrance Position [0, 1.65, -9.0]...')
    await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([0, 1.65, -9.0], 0);
        if (window.__CAMERA__) {
          window.__CAMERA__.position.set(0, 1.65, -9.0);
          window.__CAMERA__.lookAt(6.0, 1.70, -11.5);
        }
      })()
    `)
    await sleep(600)
    await cdp.captureScreenshot('room5_entrance_approach.png')

    // Position 2: Normal Standing Console View
    console.log('9. Inspecting Normal Standing Console Position [5.70, 1.65, -12.5]...')
    await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([5.70, 1.65, -12.5], -Math.PI / 2);
        if (window.__CAMERA__) {
          window.__CAMERA__.position.set(5.70, 1.65, -12.5);
          window.__CAMERA__.lookAt(7.30, 1.65, -11.5);
        }
      })()
    `)
    await sleep(600)
    await cdp.captureScreenshot('room5_console_normal_position.png')

    // Position 3: Side Perspective Angle
    console.log('10. Inspecting Side Perspective Angle [3.6, 1.65, -15.0]...')
    await cdp.evaluate(`
      (() => {
        if (window.__CAMERA__) {
          window.__CAMERA__.position.set(3.6, 1.65, -15.0);
          window.__CAMERA__.lookAt(7.0, 1.65, -11.2);
        }
      })()
    `)
    await sleep(600)
    await cdp.captureScreenshot('room5_side_perspective.png')

    // Position 4: Keypad Interaction Position
    console.log('11. Inspecting Actual Keypad Interaction Position [5.85, 1.55, -12.5]...')
    await cdp.evaluate(`
      (() => {
        if (window.__CAMERA__) {
          window.__CAMERA__.position.set(5.85, 1.55, -12.5);
          window.__CAMERA__.lookAt(6.55, 1.05, -12.5);
        }
      })()
    `)
    await sleep(600)
    await cdp.captureScreenshot('room5_keypad_interaction_position.png')

    // Results tracking
    const checks = {
      check1_single_press_1_produces_single_digit: 'UNVERIFIED',
      check2_second_press_1_produces_11: 'UNVERIFIED',
      check3_backspace_and_clear_work: 'UNVERIFIED',
      check4_enter_1_12_step_by_step: 'UNVERIFIED',
      check5_keyboard_single_activation: 'UNVERIFIED',
      check6_enter_9_108_buffer_exact: 'UNVERIFIED',
      check7_submit_9_10_rejected_buffer_preserved: 'UNVERIFIED',
      check8_submit_9_108_accepted_vault_unlock_victory: 'UNVERIFIED',
      check9_reset_room5_restores_initial_state: 'UNVERIFIED',
      check10_submit_1_12_accepted_victory: 'UNVERIFIED',
      check11_no_obsolete_cellar_hatch_prompt: 'UNVERIFIED',
    }

    // CHECK 8: Verify cellar hatch prompt does not appear in Room 5
    console.log('\n--- CHECK 8: Verify no obsolete cellar-hatch prompt appears ---')
    const promptCheck = await cdp.evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        const curPrompt = store.interactionPrompt || '';
        return {
          prompt: curPrompt,
          isHatchPrompt: curPrompt.includes('Cellar Vault Hatch') || curPrompt.includes('Probability Seals'),
        };
      })()
    `)
    console.log(`   Current Interaction Prompt: "${promptCheck.prompt}"`)
    if (!promptCheck.isHatchPrompt) {
      checks.check11_no_obsolete_cellar_hatch_prompt = 'PASS'
      console.log('   [PASS] No obsolete cellar-hatch prompt detected in Room 5.')
    } else {
      checks.check11_no_obsolete_cellar_hatch_prompt = 'FAIL'
      console.error('   [FAIL] Obsolete cellar-hatch prompt detected:', promptCheck.prompt)
    }

    // 12. Interactive Keypad Testing
    console.log('\n12. Testing Keypad Entry Interactions...')
    await cdp.evaluate(`
      (() => {
        if (window.__CAMERA__) {
          window.__CAMERA__.position.set(5.95, 1.55, -12.5);
          window.__CAMERA__.lookAt(6.55, 1.05, -12.5);
        }
      })()
    `)
    await sleep(300)

    // CHECK 1: Press digit '1' once -> verify buffer is strictly '1' (NOT '11')
    console.log('\n--- CHECK 1: Press digit "1" once -> verify buffer is strictly "1" (NOT "11") ---')
    const pressSingle1 = await cdp.evaluate(`
      (() => {
        const consoleObj = window.__VAULT_CONSOLE__;
        const vault = window.__FINAL_VAULT__;
        vault.pressKey('CLEAR'); // ensure clean start
        consoleObj.pressButton('1');
        return vault.getBuffer();
      })()
    `)
    console.log(`   Pressed '1' once -> Current Buffer: "${pressSingle1}"`)
    if (pressSingle1 === '1') {
      checks.check1_single_press_1_produces_single_digit = 'PASS'
      console.log('   [PASS] Single button press produced exactly one digit "1" (no duplicate event).')
    } else {
      checks.check1_single_press_1_produces_single_digit = 'FAIL'
      console.error(`   [FAIL] Expected buffer "1", got "${pressSingle1}" (DUPLICATE EVENT DETECTED)`)
    }

    // CHECK 2: Press digit '1' again as a separate activation -> verify buffer is strictly '11'
    console.log('\n--- CHECK 2: Press digit "1" again as separate activation -> verify buffer is "11" ---')
    const pressSecond1 = await cdp.evaluate(`
      (() => {
        const consoleObj = window.__VAULT_CONSOLE__;
        const vault = window.__FINAL_VAULT__;
        consoleObj.pressButton('1');
        return vault.getBuffer();
      })()
    `)
    console.log(`   Pressed '1' second time -> Current Buffer: "${pressSecond1}"`)
    if (pressSecond1 === '11') {
      checks.check2_second_press_1_produces_11 = 'PASS'
      console.log('   [PASS] Second separate button press successfully produced "11".')
    } else {
      checks.check2_second_press_1_produces_11 = 'FAIL'
      console.error(`   [FAIL] Expected buffer "11", got "${pressSecond1}"`)
    }

    // CHECK 3: Verify BACKSPACE and CLEAR work through the console controls
    console.log('\n--- CHECK 3: Verify BACKSPACE and CLEAR work through console controls ---')
    const backAndClearResult = await cdp.evaluate(`
      (() => {
        const consoleObj = window.__VAULT_CONSOLE__;
        const vault = window.__FINAL_VAULT__;
        consoleObj.pressButton('BACKSPACE');
        const afterBack = vault.getBuffer();
        consoleObj.pressButton('CLEAR');
        const afterClear = vault.getBuffer();
        return { afterBack, afterClear };
      })()
    `)
    console.log(`   Pressed BACKSPACE -> Current Buffer: "${backAndClearResult.afterBack}"`)
    console.log(`   Pressed CLEAR -> Current Buffer: "${backAndClearResult.afterClear}"`)
    if (backAndClearResult.afterBack === '1' && backAndClearResult.afterClear === '') {
      checks.check3_backspace_and_clear_work = 'PASS'
      console.log('   [PASS] BACKSPACE and CLEAR successfully manipulated buffer.')
    } else {
      checks.check3_backspace_and_clear_work = 'FAIL'
      console.error(`   [FAIL] Expected '1' then '', got '${backAndClearResult.afterBack}' and '${backAndClearResult.afterClear}'`)
    }

    // CHECK 4: Enter '1/12' one button press at a time & verify buffer
    console.log('\n--- CHECK 4: Enter "1/12" one button press at a time & verify displayed buffer ---')
    const enter1_12_seq = await cdp.evaluate(`
      (() => {
        const consoleObj = window.__VAULT_CONSOLE__;
        const vault = window.__FINAL_VAULT__;
        consoleObj.pressButton('1');
        consoleObj.pressButton('/');
        consoleObj.pressButton('1');
        consoleObj.pressButton('2');
        return vault.getBuffer();
      })()
    `)
    console.log(`   Entered '1/12' sequentially -> Current Buffer: "${enter1_12_seq}"`)
    if (enter1_12_seq === '1/12') {
      checks.check4_enter_1_12_step_by_step = 'PASS'
      console.log('   [PASS] Displayed buffer matches "1/12" exactly.')
    } else {
      checks.check4_enter_1_12_step_by_step = 'FAIL'
      console.error(`   [FAIL] Expected buffer "1/12", got "${enter1_12_seq}"`)
    }
    await sleep(300)
    await cdp.captureScreenshot('room5_keypad_entered_1_12.png')

    // CHECK 5: Verify Keyboard / E-key activation registers only once
    console.log('\n--- CHECK 5: Verify Keyboard / E-key activation registers only once ---')
    const keyboardResult = await cdp.evaluate(`
      (() => {
        const vault = window.__FINAL_VAULT__;
        vault.pressKey('CLEAR');

        // 1. Single physical key '3'
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3' }));
        const singleKey = vault.getBuffer(); // should be "3"

        // 2. Auto-repeat keydown suppressed
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3', repeat: true }));
        const repeatKey = vault.getBuffer(); // must still be "3"

        // 3. Second separate key press
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3' }));
        const secondKey = vault.getBuffer(); // should be "33"

        // 4. Backspace
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', code: 'Backspace' }));
        const backspaceKey = vault.getBuffer(); // should be "3"

        // 5. Clear with 'c'
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', code: 'KeyC' }));
        const clearKey = vault.getBuffer(); // should be ""

        return { singleKey, repeatKey, secondKey, backspaceKey, clearKey };
      })()
    `)
    console.log(`   Physical key '3': "${keyboardResult.singleKey}" (expected "3")`)
    console.log(`   Repeat key '3' ignored: "${keyboardResult.repeatKey}" (expected "3")`)
    console.log(`   Second key '3': "${keyboardResult.secondKey}" (expected "33")`)
    console.log(`   Keyboard Backspace: "${keyboardResult.backspaceKey}" (expected "3")`)
    console.log(`   Keyboard Clear 'c': "${keyboardResult.clearKey}" (expected "")`)

    if (
      keyboardResult.singleKey === '3' &&
      keyboardResult.repeatKey === '3' &&
      keyboardResult.secondKey === '33' &&
      keyboardResult.backspaceKey === '3' &&
      keyboardResult.clearKey === ''
    ) {
      checks.check5_keyboard_single_activation = 'PASS'
      console.log('   [PASS] Physical keyboard interaction and repeat suppression verified.')
    } else {
      checks.check5_keyboard_single_activation = 'FAIL'
      console.error('   [FAIL] Keyboard single activation check failed:', JSON.stringify(keyboardResult))
    }

    // CHECK 6: Enter '9/108' and verify exact buffer
    console.log('\n--- CHECK 6: Enter "9/108" and verify exact buffer ---')
    const enter9_108 = await cdp.evaluate(`
      (() => {
        const consoleObj = window.__VAULT_CONSOLE__;
        const vault = window.__FINAL_VAULT__;
        consoleObj.pressButton('CLEAR');
        consoleObj.pressButton('9');
        consoleObj.pressButton('/');
        consoleObj.pressButton('1');
        consoleObj.pressButton('0');
        consoleObj.pressButton('8');
        return vault.getBuffer();
      })()
    `)
    console.log(`   Entered '9/108' -> Current Buffer: "${enter9_108}"`)
    if (enter9_108 === '9/108') {
      checks.check6_enter_9_108_buffer_exact = 'PASS'
      console.log('   [PASS] "9/108" entered and verified exactly.')
    } else {
      checks.check6_enter_9_108_buffer_exact = 'FAIL'
      console.error(`   [FAIL] Expected "9/108", got "${enter9_108}"`)
    }

    // CHECK 7: Submit '9/10' and verify it is rejected while entered value is preserved
    console.log('\n--- CHECK 7: Submit "9/10" & verify rejected while entered value is preserved ---')
    const incorrectResult = await cdp.evaluate(`
      (() => {
        const consoleObj = window.__VAULT_CONSOLE__;
        const vault = window.__FINAL_VAULT__;
        consoleObj.pressButton('CLEAR');
        consoleObj.pressButton('9');
        consoleObj.pressButton('/');
        consoleObj.pressButton('1');
        consoleObj.pressButton('0');
        consoleObj.pressButton('SUBMIT');
        return {
          buffer: vault.getBuffer(),
          status: vault.getStatusMessage(),
          solved: vault.isSolved(),
        };
      })()
    `)
    console.log(`   Submitted: "9/10"`)
    console.log(`   Is Solved: ${incorrectResult.solved} (expected false)`)
    console.log(`   Preserved Buffer: "${incorrectResult.buffer}" (must still be "9/10")`)
    console.log(`   Status Message: "${incorrectResult.status}"`)
    if (
      !incorrectResult.solved &&
      incorrectResult.buffer === '9/10' &&
      incorrectResult.status.includes('INCORRECT')
    ) {
      checks.check7_submit_9_10_rejected_buffer_preserved = 'PASS'
      console.log('   [PASS] Answer was rejected and buffer "9/10" was preserved.')
    } else {
      checks.check7_submit_9_10_rejected_buffer_preserved = 'FAIL'
      console.error('   [FAIL] Incorrect submission check failed.')
    }
    await sleep(300)
    await cdp.captureScreenshot('room5_incorrect_feedback.png')

    // Request Hint
    console.log('\n--- Requesting Hint progression ---')
    const hintResult = await cdp.evaluate(`
      (() => {
        const v = window.__FINAL_VAULT__;
        v.requestHint();
        return v.getStatusMessage();
      })()
    `)
    console.log(`   Hint Status Message: "${hintResult}"`)

    // CHECK 8: Submit equivalent fraction '9/108', animate vault opening, VICTORY
    console.log('\n--- CHECK 8: Submit equivalent fraction "9/108", animate vault opening, VICTORY ---')
    const submitEquivResult = await cdp.evaluate(`
      (() => {
        const consoleObj = window.__VAULT_CONSOLE__;
        const vault = window.__FINAL_VAULT__;
        consoleObj.pressButton('8'); // Turns "9/10" into "9/108"
        consoleObj.pressButton('SUBMIT');
        return {
          buffer: vault.getBuffer(),
          isSolved: vault.isSolved(),
          isAnimating: vault.isAnimating(),
          status: vault.getStatusMessage(),
        };
      })()
    `)
    console.log(`   Buffer before submit: "${submitEquivResult.buffer}"`)
    console.log(`   Is Solved: ${submitEquivResult.isSolved} (expected true)`)
    console.log(`   Is Animating: ${submitEquivResult.isAnimating} (expected true)`)
    console.log(`   Status: "${submitEquivResult.status}"`)

    if (submitEquivResult.isSolved) {
      checks.check8_submit_9_108_accepted_vault_unlock_victory = 'PASS'
      console.log('   [PASS] Equivalent fraction "9/108" was accepted.')
    } else {
      checks.check8_submit_9_108_accepted_vault_unlock_victory = 'FAIL'
      console.error('   [FAIL] Equivalent fraction was not accepted.')
    }

    await cdp.evaluate(`
      (() => {
        if (window.__CAMERA__) {
          window.__CAMERA__.position.set(5.3, 1.7, -12.5);
          window.__CAMERA__.lookAt(7.88, 1.75, -12.5);
        }
      })()
    `)

    console.log('   Waiting 3.5s for cinematic unlock sequence to complete...')
    await sleep(3500)

    const finalState = await cdp.evaluate(`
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

    console.log('\n--- FINAL UNLOCK VERIFICATION RESULTS ---')
    console.log(`   Vault Solved: ${finalState.isSolved}`)
    console.log(`   Unlock Progress: ${finalState.unlockProgress.toFixed(2)} (expected 1.00)`)
    console.log(
      `   Vault Door Open Angle: ${finalState.doorOpenAngle.toFixed(2)} rad (approx ${(
        (finalState.doorOpenAngle * 180) /
        Math.PI
      ).toFixed(0)} deg)`
    )
    console.log(`   Vault Door in Store Open: ${finalState.doorVaultOpen}`)
    console.log(`   Front Door in Store Open: ${finalState.doorFrontOpen}`)
    console.log(`   Game Phase: ${finalState.gamePhase} (expected VICTORY)`)

    if (
      finalState.isSolved &&
      finalState.unlockProgress >= 0.99 &&
      finalState.doorOpenAngle > 1.0 &&
      finalState.doorVaultOpen &&
      finalState.doorFrontOpen &&
      finalState.gamePhase === 'VICTORY'
    ) {
      checks.check6_vault_animation_door_and_victory = 'PASS'
      console.log('   [PASS] Vault animation completed, doors unlocked, game transitioned to VICTORY.')
    } else {
      checks.check6_vault_animation_door_and_victory = 'FAIL'
      console.error('   [FAIL] Cinematic unlock or victory transition incomplete.')
    }

    await cdp.captureScreenshot('room5_vault_cinematic_unlocked.png')

    // CHECK 7: Verify resetting Room 5 restores its initial state without modifying Rooms 1–4
    console.log('\n--- CHECK 7: Verify resetting Room 5 restores initial state (Rooms 1-4 intact) ---')
    const resetState = await cdp.evaluate(`
      (() => {
        const v = window.__FINAL_VAULT__;
        v.resetRoom();
        const store = window.__GAME_STORE__.getState();
        return {
          isSolved: v.isSolved(),
          buffer: v.getBuffer(),
          doorOpenAngle: v.getDoorOpenAngle(),
          unlockProgress: v.getUnlockProgress(),
          puzzlesSolved: store.puzzlesSolved,
          currentPuzzleIndex: store.currentPuzzleIndex,
          gamePhase: store.gamePhase,
          doorVaultOpen: store.doors['door_vault']?.isOpen,
        };
      })()
    `)
    console.log(`   After Reset Room 5:`)
    console.log(`   isSolved: ${resetState.isSolved} (expected false)`)
    console.log(`   Buffer: "${resetState.buffer}" (expected empty)`)
    console.log(`   Door Open Angle: ${resetState.doorOpenAngle}`)
    console.log(`   Unlock Progress: ${resetState.unlockProgress}`)
    console.log(`   puzzlesSolved: [${resetState.puzzlesSolved.join(', ')}]`)
    console.log(`   currentPuzzleIndex: ${resetState.currentPuzzleIndex} (expected 4)`)
    console.log(`   Game Phase: ${resetState.gamePhase} (expected PLAYING)`)
    console.log(`   Vault Door Open: ${resetState.doorVaultOpen} (expected false)`)

    const rooms1To4Intact =
      resetState.puzzlesSolved[0] === true &&
      resetState.puzzlesSolved[1] === true &&
      resetState.puzzlesSolved[2] === true &&
      resetState.puzzlesSolved[3] === true
    const room5Reset = resetState.puzzlesSolved[4] === false

    if (
      !resetState.isSolved &&
      resetState.buffer === '' &&
      resetState.doorOpenAngle === 0 &&
      resetState.unlockProgress === 0 &&
      rooms1To4Intact &&
      room5Reset &&
      resetState.currentPuzzleIndex === 4 &&
      resetState.gamePhase === 'PLAYING' &&
      !resetState.doorVaultOpen
    ) {
      checks.check9_reset_room5_restores_initial_state = 'PASS'
      console.log('   [PASS] Room 5 reset restores initial state with Rooms 1-4 intact.')
    } else {
      checks.check9_reset_room5_restores_initial_state = 'FAIL'
      console.error('   [FAIL] Room 5 reset did not restore expected initial state.')
    }

    // CHECK 10: Enter '1/12' on reset Room 5, submit and verify answer accepted
    console.log('\n--- CHECK 10: Enter "1/12" on reset Room 5, submit & verify answer accepted ---')
    const enterAndSubmit1_12 = await cdp.evaluate(`
      (() => {
        const v = window.__FINAL_VAULT__;
        v.pressKey('1');
        v.pressKey('/');
        v.pressKey('1');
        v.pressKey('2');
        const buf = v.getBuffer();
        v.pressKey('SUBMIT');
        const store = window.__GAME_STORE__.getState();
        return {
          buffer: buf,
          isSolved: v.isSolved(),
          status: v.getStatusMessage(),
          gamePhase: store.gamePhase,
        };
      })()
    `)
    console.log(`   Buffer before submit: "${enterAndSubmit1_12.buffer}"`)
    console.log(`   Is Solved: ${enterAndSubmit1_12.isSolved} (expected true)`)
    console.log(`   Status: "${enterAndSubmit1_12.status}"`)
    console.log(`   Game Phase: ${enterAndSubmit1_12.gamePhase}`)

    if (
      enterAndSubmit1_12.buffer === '1/12' &&
      enterAndSubmit1_12.isSolved &&
      enterAndSubmit1_12.gamePhase === 'VICTORY'
    ) {
      checks.check10_submit_1_12_accepted_victory = 'PASS'
      console.log('   [PASS] Answer "1/12" was submitted and accepted!')
    } else {
      checks.check10_submit_1_12_accepted_victory = 'FAIL'
      console.error('   [FAIL] Answer "1/12" was not accepted.')
    }

    console.log('\n========================================================================')
    console.log('                 ROOM 5 BROWSER VERIFICATION SUMMARY                   ')
    console.log('========================================================================')
    console.log(`1. Press digit '1' once (buffer strictly '1', no double entry): [${checks.check1_single_press_1_produces_single_digit}]`)
    console.log(`2. Press digit '1' again as separate activation ('11'):        [${checks.check2_second_press_1_produces_11}]`)
    console.log(`3. BACKSPACE and CLEAR work through console controls:          [${checks.check3_backspace_and_clear_work}]`)
    console.log(`4. Enter '1/12' one button press at a time:                    [${checks.check4_enter_1_12_step_by_step}]`)
    console.log(`5. Keyboard / E-key activation registers only once:             [${checks.check5_keyboard_single_activation}]`)
    console.log(`6. Enter '9/108' exact buffer verified:                        [${checks.check6_enter_9_108_buffer_exact}]`)
    console.log(`7. Submit '9/10' rejected & buffer preserved:                  [${checks.check7_submit_9_10_rejected_buffer_preserved}]`)
    console.log(`8. Submit '9/108' accepted, vault animation, VICTORY:          [${checks.check8_submit_9_108_accepted_vault_unlock_victory}]`)
    console.log(`9. Reset Room 5 restores initial state (Rooms 1-4 intact):     [${checks.check9_reset_room5_restores_initial_state}]`)
    console.log(`10. Submit '1/12' on reset Room 5 accepted & VICTORY:          [${checks.check10_submit_1_12_accepted_victory}]`)
    console.log(`11. No obsolete cellar hatch prompt in Room 5:                 [${checks.check11_no_obsolete_cellar_hatch_prompt}]`)
    console.log('========================================================================\n')

    const allPassed = Object.values(checks).every((c) => c === 'PASS')
    if (!allPassed) {
      process.exitCode = 1
      throw new Error('One or more Room 5 verification checks failed.')
    }
  } catch (err) {
    console.error('Test Failed with Error:', err.message)
    process.exitCode = 1
  } finally {
    clearTimeout(watchdog)
    cdp?.close()
    if (chrome) {
      try {
        chrome.kill()
      } catch {
        // ignore
      }
    }
    if (server?.httpServer) {
      try {
        server.httpServer.close()
      } catch {
        // ignore
      }
    }
  }
}

run().catch((err) => {
  console.error('Unhandled run error:', err)
  process.exit(1)
})
