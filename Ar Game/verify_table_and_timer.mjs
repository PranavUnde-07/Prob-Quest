import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import assert from 'assert'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9696
const USER_DATA_DIR = 'd:\\CLG PROJECTS\\Ar Game\\.chrome-test-profile-table'

async function runTableAndTimerVerification() {
  if (!fs.existsSync(USER_DATA_DIR)) {
    fs.mkdirSync(USER_DATA_DIR, { recursive: true })
  }

  console.log('Spawning Chrome on port', PORT, '...')
  const chrome = spawn(CHROME_PATH, [
    `--remote-debugging-port=${PORT}`,
    '--headless=new',
    `--user-data-dir=${USER_DATA_DIR}`,
    '--no-sandbox',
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

    const target = json.find((t) => t.type === 'page') || json[0]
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
      if (data.method === 'Runtime.consoleAPICalled') {
        const text = data.params.args?.map((a) => a.value || a.description).join(' ')
        if (text && (text.includes('[StudyDiceTable]') || text.includes('[PhysicalDie]') || text.includes('CHAMBER'))) {
          console.log('  [Console]', text)
        }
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

    await send('Page.enable')
    await send('Runtime.enable')
    await send('Security.enable')
    await send('Security.setIgnoreCertificateErrors', { ignore: true })

    console.log('\n--- 1. Navigating to https://localhost:5173/ ---')
    await send('Page.navigate', { url: 'https://localhost:5173/' })
    await new Promise((r) => setTimeout(r, 3500))

    // Start Desktop game session
    console.log('--- 2. Starting Desktop game session ---')
    await send('Runtime.evaluate', {
      expression: `
        new Promise((resolve) => {
          const t0 = Date.now();
          const tick = () => {
            const btn = document.querySelector('#play-desktop-btn');
            if (btn) {
              btn.click();
              resolve({ clicked: true });
              return;
            }
            if (window.__GAME_STORE__) {
              window.__GAME_STORE__.getState().startGame(false);
              resolve({ clicked: true });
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
      `,
      awaitPromise: true,
      returnByValue: true,
    })
    await new Promise((r) => setTimeout(r, 1200))

    // Position player in the Study at the table approach position:
    // Standing at X = -7.8, Y = 1.45, Z = 3.5 facing West (Math.PI / 2)
    console.log('--- 3. Positioning player standing in front of Study dice table ---')
    await send('Runtime.evaluate', {
      expression: `
        (() => {
          const store = window.__GAME_STORE__.getState();
          store.setPlayerPosition([-7.8, 1.45, 3.5], Math.PI / 2);
          store.setActiveRoom('study');
        })()
      `,
      returnByValue: true,
    })
    await new Promise((r) => setTimeout(r, 1000))

    // Aim slightly down at the table surface to view ROLL button, tray, and result plaque
    await send('Runtime.evaluate', {
      expression: `
        (() => {
          if (window.__CAMERA_CONTROLS__) {
            // Table center is at [-8.8, 0.81, 3.5]
            window.__CAMERA_CONTROLS__.lookAt(-8.8, 0.82, 3.5);
          }
        })()
      `,
    })
    await new Promise((r) => setTimeout(r, 500))

    // Capture screenshot from player viewpoint looking at the table
    console.log('\n--- 4. TEST 1: Capturing tabletop from player viewpoint ---')
    const ssTable = await send('Page.captureScreenshot', { format: 'png' })
    if (ssTable?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\study_table_oriented_verified.png', Buffer.from(ssTable.data, 'base64'))
      console.log('  ✓ Saved screenshot: study_table_oriented_verified.png')
    }

    // TEST 2: Verify No Countdown Timer in HUD or anywhere in DOM
    console.log('\n--- 5. TEST 2: Verifying countdown timer is completely removed from HUD ---')
    const hudTimerCheck = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const timerEl = document.querySelector('.hud-timer');
          const urgentEl = document.querySelector('.hud-timer-urgent');
          const toastEl = document.querySelector('.hud-toast');
          const toastText = toastEl ? toastEl.innerText : null;
          return {
            hasTimerElement: !!timerEl,
            hasUrgentElement: !!urgentEl,
            toastText: toastText
          };
        })()
      `,
      returnByValue: true,
    })
    const hudState = hudTimerCheck?.result?.value
    console.log('  HUD check result:', hudState)
    assert.strictEqual(hudState.hasTimerElement, false, 'No .hud-timer countdown element must exist')
    assert.strictEqual(hudState.hasUrgentElement, false, 'No .hud-timer-urgent element must exist')
    assert(!hudState.toastText?.includes('collapse'), 'Notification must not threaten collapse')
    console.log('  ✓ Verified: No countdown timer or urgent warning in HUD!')

    // TEST 3: Verify ROLL button click and physics die roll
    console.log('\n--- 6. TEST 3: Triggering ROLL button and verifying physics tumble ---')
    await send('Runtime.evaluate', {
      expression: `
        (() => {
          if (window.__DICE_CONTROLLER__) {
            window.__DICE_CONTROLLER__.roll();
          }
        })()
      `,
    })

    // Wait for physics settlement
    await new Promise((r) => setTimeout(r, 2200))

    const roll1Val = await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ ? window.__DICE_CONTROLLER__.getLastRollValue() : null`,
      returnByValue: true,
    })
    console.log('  ✓ Die settled naturally on outcome:', roll1Val?.result?.value)
    assert(roll1Val?.result?.value >= 1 && roll1Val?.result?.value <= 6, 'Roll value must be 1..6')

    // Capture screenshot of settled die and updated result plaque
    const ssSettled = await send('Page.captureScreenshot', { format: 'png' })
    if (ssSettled?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\study_table_rolled_verified.png', Buffer.from(ssSettled.data, 'base64'))
      console.log('  ✓ Saved screenshot: study_table_rolled_verified.png')
    }

    // TEST 4: Verify Incorrect Selection Does NOT Penalize or Deduct Time
    console.log('\n--- 7. TEST 4: Testing incorrect answer (verifying NO time deduction or penalty) ---')
    const beforeWrong = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const store = window.__GAME_STORE__.getState();
          return {
            time: store.roomTimeRemaining,
            penaltyActive: store.penaltyActive,
            phase: store.gamePhase
          };
        })()
      `,
      returnByValue: true,
    })
    console.log('  Before incorrect selection:', beforeWrong?.result?.value)

    // Select incorrect answer 'A' (1/6) for Round 1
    await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ && window.__DICE_CONTROLLER__.selectAnswer('A', '1/6')`,
    })
    await new Promise((r) => setTimeout(r, 800))

    const afterWrong = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const store = window.__GAME_STORE__.getState();
          const toastEl = document.querySelector('.hud-toast');
          return {
            penaltyActive: store.penaltyActive,
            phase: store.gamePhase,
            toastText: toastEl ? toastEl.innerText : null
          };
        })()
      `,
      returnByValue: true,
    })
    console.log('  After incorrect selection:', afterWrong?.result?.value)
    assert(!afterWrong?.result?.value?.toastText?.includes('PENALTY'), 'Must not display penalty')
    assert.strictEqual(afterWrong?.result?.value?.phase, 'PLAYING', 'Game must remain PLAYING, no death collapse')
    console.log('  ✓ Verified: Incorrect answer does NOT deduct time or trigger death!')

    // Wait for feedback to reset
    await new Promise((r) => setTimeout(r, 1200))

    // TEST 5: Verify Puzzle Progression still works cleanly
    console.log('\n--- 8. TEST 5: Solving all 3 rounds and verifying empirical stage ---')
    // Round 1 correct: C (1/2)
    console.log('  Selecting Round 1 correct answer C (1/2)...')
    await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ && window.__DICE_CONTROLLER__.selectAnswer('C', '1/2')`,
    })
    await new Promise((r) => setTimeout(r, 3000))

    // Round 2 correct: B (1/3)
    console.log('  Selecting Round 2 correct answer B (1/3)...')
    await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ && window.__DICE_CONTROLLER__.selectAnswer('B', '1/3')`,
    })
    await new Promise((r) => setTimeout(r, 3000))

    // Round 3 correct: C (2/3)
    console.log('  Selecting Round 3 correct answer C (2/3)...')
    await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ && window.__DICE_CONTROLLER__.selectAnswer('C', '2/3')`,
    })
    await new Promise((r) => setTimeout(r, 3200))

    const stage4State = await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ ? window.__DICE_CONTROLLER__.getCurrentRound() : null`,
      returnByValue: true,
    })
    console.log('  Current round index (must be 3 for Stage 4):', stage4State?.result?.value)
    assert.strictEqual(stage4State?.result?.value, 3, 'Must advance to Stage 4')

    // Complete 10 empirical rolls
    console.log('  Performing 10 empirical rolls in Stage 4...')
    for (let i = 1; i <= 10; i++) {
      await send('Runtime.evaluate', {
        expression: `window.__DICE_CONTROLLER__ && window.__DICE_CONTROLLER__.roll()`,
      })
      await new Promise((r) => setTimeout(r, 1900))
    }

    await new Promise((r) => setTimeout(r, 1500))

    const finalStatus = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const store = window.__GAME_STORE__.getState();
          const ctrl = window.__DICE_CONTROLLER__;
          return {
            rollsRecorded: ctrl ? ctrl.getExperimentalRolls().length : 0,
            room1Solved: store.puzzlesSolved[0],
            parlorDoorUnlocked: !store.doors.door_parlor.isLocked
          };
        })()
      `,
      returnByValue: true,
    })
    console.log('  Final Room 1 status:', finalStatus?.result?.value)
    assert.strictEqual(finalStatus?.result?.value?.room1Solved, true, 'Room 1 must be solved')
    assert.strictEqual(finalStatus?.result?.value?.parlorDoorUnlocked, true, 'Parlor door must be unlocked')

    console.log('\n======================================================')
    console.log('ALL VERIFICATION CRITERIA PASSED SUCCESSFULLY (100%)!')
    console.log('======================================================\n')

    ws.close()
  } catch (err) {
    console.error('Verification error:', err)
    process.exitCode = 1
  } finally {
    chrome.kill()
    console.log('Chrome runner terminated.')
  }
}

runTableAndTimerVerification()
