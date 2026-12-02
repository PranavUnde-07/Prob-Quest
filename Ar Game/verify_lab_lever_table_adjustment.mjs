import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import assert from 'assert'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9698
const USER_DATA_DIR = 'd:\\CLG PROJECTS\\Ar Game\\.chrome-test-profile-lab-adj'
const ARTIFACT_DIR = 'C:\\Users\\Pranav Unde\\.gemini\\antigravity\\brain\\590614a5-046e-4f41-8bf2-d4cd464d9aa5'

async function runVerification() {
  if (!fs.existsSync(USER_DATA_DIR)) {
    fs.mkdirSync(USER_DATA_DIR, { recursive: true })
  }
  if (!fs.existsSync(ARTIFACT_DIR)) {
    fs.mkdirSync(ARTIFACT_DIR, { recursive: true })
  }

  console.log('Spawning Chrome on port', PORT, '...')
  const chrome = spawn(CHROME_PATH, [
    `--remote-debugging-port=${PORT}`,
    '--headless=new',
    `--user-data-dir=${USER_DATA_DIR}`,
    '--no-sandbox',
    '--disable-extensions',
    '--ignore-certificate-errors',
    '--allow-insecure-localhost',
    '--disable-web-security',
    '--window-size=1280,720',
    'about:blank',
  ])

  await new Promise((r) => setTimeout(r, 2200))

  try {
    const json = await new Promise((resolve, reject) => {
      http.get(`http://127.0.0.1:${PORT}/json/list`, (res) => {
        let data = ''
        res.on('data', (c) => (data += c))
        res.on('end', () => resolve(JSON.parse(data)))
      }).on('error', reject)
    })

    const target =
      json.find((t) => t.type === 'page' && !t.url.startsWith('chrome-extension')) ||
      json.find((t) => t.type === 'page') ||
      json[0]
    console.log('Connecting to Chrome DevTools WebSocket:', target.title, target.url)
    const ws = new globalThis.WebSocket(target.webSocketDebuggerUrl)
    let id = 1
    const pending = new Map()

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      if (data.id && pending.has(data.id)) {
        pending.get(data.id)(data.result)
        pending.delete(data.id)
      }
    }

    await new Promise((r) => { ws.onopen = r })

    function send(method, params = {}) {
      return new Promise((resolve) => {
        const msgId = id++
        pending.set(msgId, resolve)
        ws.send(JSON.stringify({ id: msgId, method, params }))
      })
    }

    async function evaluate(expr) {
      const res = await send('Runtime.evaluate', {
        expression: expr,
        returnByValue: true,
        awaitPromise: true,
      })
      if (res.exceptionDetails) {
        throw new Error(JSON.stringify(res.exceptionDetails))
      }
      return res.result.value
    }

    async function captureScreenshot(filename) {
      const filepath = `${ARTIFACT_DIR}\\${filename}`
      const res = await send('Page.captureScreenshot', { format: 'png' })
      fs.writeFileSync(filepath, Buffer.from(res.data, 'base64'))
      console.log('  [Screenshot saved]', filepath)
      return filepath
    }

    await send('Page.enable')
    await send('Runtime.enable')
    await send('Security.enable')
    await send('Security.setIgnoreCertificateErrors', { ignore: true })

    console.log('\n--- 1. Navigating to https://localhost:5173/ ---')
    await send('Page.navigate', { url: 'https://localhost:5173/' })
    await new Promise((r) => setTimeout(r, 3500))

    // Start Desktop game session
    console.log('--- 2. Starting Desktop game session ---')
    const startResult = await evaluate(`
      new Promise((resolve) => {
        const t0 = Date.now();
        const tick = () => {
          const btn = document.querySelector('#play-desktop-btn');
          if (btn) {
            btn.click();
            resolve({ clicked: true });
            return;
          }
          if (Date.now() - t0 > 10000) {
            resolve({ timeout: true });
            return;
          }
          setTimeout(tick, 100);
        };
        tick();
      })
    `)
    console.log('  Game start result:', startResult)
    await new Promise((r) => setTimeout(r, 2500))

    // Teleport player into Room 4 (The Alchemist Laboratory)
    console.log('\n--- 3. Teleporting player into Room 4 (The Alchemist Laboratory) ---')
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.puzzlesSolved[0] = true;
        store.puzzlesSolved[1] = true;
        store.puzzlesSolved[2] = true;
        store.currentPuzzleIndex = 3;
        store.unlockDoor('door_lab');
        store.doors['door_lab'].isOpen = true;
        store.setActiveRoom('lab');
        store.activateRoomChallenge(3);
        // Normal player standing position in Room 4: looking directly East towards the Question Board
        store.setPlayerPosition([9.8, 1.70, -4.50], -Math.PI / 2);
      })()
    `)
    await new Promise((r) => setTimeout(r, 1000))

    await evaluate(`
      (() => {
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(12.72, 1.70, -4.50);
        }
      })()
    `)
    await new Promise((r) => setTimeout(r, 500))

    // 4. Capture screenshot from normal Room 4 player viewpoint
    console.log('\n--- 4. Capturing Screenshot from Normal Room 4 Player Viewpoint ---')
    await captureScreenshot('room4_lever_table_adjusted_viewpoint.png')

    // 5. Verify Question Board & All 4 Plaques Geometry & Line-of-Sight
    console.log('\n--- 5. Verifying Question Board and All 4 Answer Plaques ---')
    const boardCheck = await evaluate(`
      (() => {
        const board = window.__LAB_BOARD__;
        if (!board) return null;
        return {
          plaques: board.getPlaqueData()
        };
      })()
    `)
    console.log('  Plaques Detected:', boardCheck?.plaques)
    assert(boardCheck && boardCheck.plaques.length === 4, 'FAIL: Must detect 4 answer plaques')

    for (const p of boardCheck.plaques) {
      console.log(`  Plaque ${p.letter} (${p.value}): pos=[${p.worldPos.map(n => n.toFixed(3)).join(', ')}]`)
      assert(p.worldPos[0] > 12.0, `Plaque ${p.letter} must be mounted against East wall`)
      assert(p.worldPos[1] >= 1.22, `Plaque ${p.letter} must be at comfortable reading height`)
    }

    // 6. Verify Table and Machine Positions & Clearances
    console.log('\n--- 6. Verifying Lever Table & Machine Positions & Clearances ---')
    const layoutCheck = await evaluate(`
      (() => {
        const machine = window.__LAB_MACHINE__;
        const leverPos = machine?.getLeverWorldPos();
        return {
          leverPos,
        };
      })()
    `)
    console.log('  Machine Lever World Pos:', layoutCheck.leverPos)
    assert(layoutCheck.leverPos !== null, 'FAIL: Lever position must exist')
    // Lever should be at Z ≈ -2.10 (shifted South of board)
    assert(Math.abs(layoutCheck.leverPos[2] - (-2.10)) < 0.25, `Lever Z=${layoutCheck.leverPos[2]} should be near -2.10`)
    console.log('  -> PASS: Lever table is cleanly shifted to Z ≈ -2.10, completely clearing the Question Board (Z = -5.825 to -3.175).')

    // 7. Verify Visibility and Line-of-Sight: Aim directly at each Plaque and confirm hover detection
    console.log('\n--- 7. Verifying Unobstructed Line of Sight to Plaques A, B, C, and D ---')
    for (const plaque of boardCheck.plaques) {
      await evaluate(`
        (() => {
          if (window.__CAMERA_CONTROLS__) {
            window.__CAMERA_CONTROLS__.lookAt(${plaque.worldPos[0]}, ${plaque.worldPos[1]}, ${plaque.worldPos[2]});
          }
        })()
      `)
      await new Promise((r) => setTimeout(r, 400))
      const hovered = await evaluate(`window.__LAB_BOARD__ ? window.__LAB_BOARD__.getHoveredLetter() : null`)
      console.log(`  Aim at Plaque ${plaque.letter}: Hovered = ${hovered}`)
      assert.strictEqual(hovered, plaque.letter, `FAIL: Plaque ${plaque.letter} must be directly hoverable with zero obstruction!`)
    }
    console.log('  -> PASS: All four plaques (including bottom row C and D) are 100% unobstructed and hoverable!')

    // 8. Verify Lever Reachability and Functional Interaction
    console.log('\n--- 8. Testing Lever Reachability and Functional Interaction ---')
    const leverPos = layoutCheck.leverPos
    await evaluate(`
      (() => {
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(${leverPos[0]}, ${leverPos[1]}, ${leverPos[2]});
        }
      })()
    `)
    await new Promise((r) => setTimeout(r, 500))

    const leverHover = await evaluate(`
      (() => {
        const machine = window.__LAB_MACHINE__;
        const store = window.__GAME_STORE__.getState();
        return {
          isHovered: machine?.isHoveredLever(),
          prompt: store.interactionPrompt,
        };
      })()
    `)
    console.log('  Lever Hover Result:', leverHover)
    assert(leverHover.isHovered === true, 'FAIL: Lever must be hovered when aimed at')
    assert(leverHover.prompt?.includes('PULL LEVER'), 'FAIL: Interaction prompt must show PULL LEVER')

    console.log('  Pressing "E" key to pull lever...')
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })

    // Wait for wheel animations to complete
    await new Promise((r) => setTimeout(r, 2500))

    const postSpinCheck = await evaluate(`
      (() => {
        const ctrl = window.__LAB_CONTROLLER__;
        return {
          coinResult: ctrl.getCoinResult(),
          dieResult: ctrl.getDieResult(),
          isSpinning: ctrl.isSpinning(),
        };
      })()
    `)
    console.log('  Post-Spin State:', postSpinCheck)
    assert(postSpinCheck.coinResult === 'HEADS' || postSpinCheck.coinResult === 'TAILS', 'Coin result must be valid')
    assert(postSpinCheck.dieResult >= 1 && postSpinCheck.dieResult <= 6, 'Die result must be between 1 and 6')
    assert.strictEqual(postSpinCheck.isSpinning, false, 'Spinning must settle cleanly')
    console.log(`  -> PASS: Lever pulled successfully! Wheels spun and settled: [${postSpinCheck.coinResult}] & [DIE ${postSpinCheck.dieResult}]`)

    // 9. Solve All 4 Progressive Stages
    console.log('\n--- 9. Solving All 4 Progressive Stages ---')
    // Stage 1 -> Plaque C (1/4)
    console.log('  [Stage 1] Selecting Plaque C (1/4)...')
    const plaqueC1 = boardCheck.plaques.find((p) => p.letter === 'C')
    await evaluate(`
      (() => {
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(${plaqueC1.worldPos[0]}, ${plaqueC1.worldPos[1]}, ${plaqueC1.worldPos[2]});
        }
      })()
    `)
    await new Promise((r) => setTimeout(r, 400))
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 3600))

    // Stage 2 -> Plaque A (1/4)
    console.log('  [Stage 2] Selecting Plaque A (1/4)...')
    const plaqueA2 = boardCheck.plaques.find((p) => p.letter === 'A')
    await evaluate(`
      (() => {
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(${plaqueA2.worldPos[0]}, ${plaqueA2.worldPos[1]}, ${plaqueA2.worldPos[2]});
        }
      })()
    `)
    await new Promise((r) => setTimeout(r, 400))
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 3600))

    // Stage 3 -> Plaque D (3/4)
    console.log('  [Stage 3] Selecting Plaque D (3/4)...')
    const plaqueD3 = boardCheck.plaques.find((p) => p.letter === 'D')
    await evaluate(`
      (() => {
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(${plaqueD3.worldPos[0]}, ${plaqueD3.worldPos[1]}, ${plaqueD3.worldPos[2]});
        }
      })()
    `)
    await new Promise((r) => setTimeout(r, 400))
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 3600))

    // Stage 4 -> Calibrate Machine -> Plaque C (1/4)
    console.log('  [Stage 4] Calibrating Machine via Plaque C (1/4)...')
    const plaqueC4 = boardCheck.plaques.find((p) => p.letter === 'C')
    await evaluate(`
      (() => {
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(${plaqueC4.worldPos[0]}, ${plaqueC4.worldPos[1]}, ${plaqueC4.worldPos[2]});
        }
      })()
    `)
    await new Promise((r) => setTimeout(r, 400))
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 1800))

    const isCalibrated = await evaluate(`window.__LAB_CONTROLLER__ ? window.__LAB_CONTROLLER__.isCalibrated() : false`)
    console.log('  Machine Calibration Accepted:', isCalibrated)
    assert.strictEqual(isCalibrated, true, 'Machine must be calibrated after correct probability selection')

    // Final Calibrated Lever Pull to Complete Room 4
    console.log('  Executing calibrated lever pull...')
    await evaluate(`
      (() => {
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(${leverPos[0]}, ${leverPos[1]}, ${leverPos[2]});
        }
      })()
    `)
    await new Promise((r) => setTimeout(r, 400))
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })

    // Poll until chamber is cleared and door is unlocked (wheel spin + GoldenKeyReward flight animation)
    console.log('  Waiting for spin and Golden Key unlock flight...')
    let finalState = null
    for (let i = 0; i < 40; i++) {
      finalState = await evaluate(`
        (() => {
          const store = window.__GAME_STORE__.getState();
          const ctrl = window.__LAB_CONTROLLER__;
          return {
            doorBedroomLocked: store.doors['door_bedroom'].isLocked,
            puzzlesSolved: store.puzzlesSolved,
            currentPuzzleIndex: store.currentPuzzleIndex,
            isChamberCleared: ctrl?.isChamberCleared(),
          };
        })()
      `)
      if (finalState && finalState.isChamberCleared) {
        break
      }
      await new Promise((r) => setTimeout(r, 200))
    }

    console.log('  Final Chamber State:', finalState)
    assert.strictEqual(finalState.doorBedroomLocked, false, 'Master bedroom door must be unlocked')
    assert.strictEqual(finalState.puzzlesSolved[3], true, 'Room 4 puzzle must be solved')
    assert.strictEqual(finalState.currentPuzzleIndex, 4, 'Current puzzle index must advance to 4')
    assert.strictEqual(finalState.isChamberCleared, true, 'Room 4 chamber must be cleared')
    console.log('  -> PASS: Room 4 completed successfully with lever at adjusted position!')

    await captureScreenshot('room4_chamber_cleared_after_adjustment.png')

    console.log('\n======================================================')
    console.log('ALL ROOM 4 LEVER TABLE ADJUSTMENT TESTS PASSED!')
    console.log('======================================================\n')
  } catch (err) {
    console.error('Test Failed with Error:', err)
    process.exit(1)
  } finally {
    chrome.kill()
  }
}

runVerification()
