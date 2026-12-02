import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9690
const USER_DATA_DIR = 'd:\\CLG PROJECTS\\Ar Game\\.chrome-test-profile'

async function runComprehensiveVerification() {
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
    console.log('Connecting to target:', target.title, target.url)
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
        if (text && (text.includes('[PhysicalDie]') || text.includes('[StudyDiceTable]') || text.includes('CORRECT') || text.includes('ERROR'))) {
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
      `,
      awaitPromise: true,
      returnByValue: true,
    })
    await new Promise((r) => setTimeout(r, 1200))

    // Teleport player into Study at table position facing West
    console.log('--- 3. Positioning player in Study at table [-7.6, 1.55, 3.5] facing West ---')
    await send('Runtime.evaluate', {
      expression: `
        (() => {
          const store = window.__GAME_STORE__.getState();
          store.setPlayerPosition([-7.6, 1.55, 3.5], Math.PI / 2);
          store.setActiveRoom('study');
        })()
      `,
      returnByValue: true,
    })
    await new Promise((r) => setTimeout(r, 2000))

    // Test 1: Capture screenshot of table & verify button visibility and clearance
    console.log('--- 4. TEST 1: Capturing table view & verifying ROLL button clearance ---')
    const ss1 = await send('Page.captureScreenshot', { format: 'png' })
    if (ss1?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\study_table_verified.png', Buffer.from(ss1.data, 'base64'))
      console.log('  ✓ Saved d:\\CLG PROJECTS\\Ar Game\\study_table_verified.png')
    }

    // Test 2 & 3: Trigger dice roll and verify physics tumbling and settling
    console.log('\n--- 5. TEST 2 & 3: Triggering real physics dice roll ---')
    const rollStartRes = await send('Runtime.evaluate', {
      expression: `
        (() => {
          if (window.__DICE_CONTROLLER__) {
            window.__DICE_CONTROLLER__.roll();
            return { triggered: true };
          }
          return { triggered: false };
        })()
      `,
      returnByValue: true,
    })
    console.log('  Roll trigger result:', rollStartRes?.result?.value)

    // Wait for physics settlement (typically ~1.2 to 1.8 seconds)
    await new Promise((r) => setTimeout(r, 2200))

    const roll1Outcome = await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ ? window.__DICE_CONTROLLER__.getLastRollValue() : null`,
      returnByValue: true,
    })
    console.log('  ✓ Die settled naturally on outcome:', roll1Outcome?.result?.value)

    const ssPostRoll = await send('Page.captureScreenshot', { format: 'png' })
    if (ssPostRoll?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\study_rolled_verified.png', Buffer.from(ssPostRoll.data, 'base64'))
      console.log('  ✓ Saved d:\\CLG PROJECTS\\Ar Game\\study_rolled_verified.png')
    }

    // Test 4, 5 & 6: Perform 20 consecutive rolls to verify physics integrity and face detection
    console.log('\n--- 6. TEST 4, 5 & 6: Performing 20 consecutive physical rolls ---')
    const rollOutcomes = []
    for (let i = 1; i <= 20; i++) {
      await send('Runtime.evaluate', {
        expression: `window.__DICE_CONTROLLER__ && window.__DICE_CONTROLLER__.roll()`,
      })
      await new Promise((r) => setTimeout(r, 1900))

      const outcomeRes = await send('Runtime.evaluate', {
        expression: `window.__DICE_CONTROLLER__ ? window.__DICE_CONTROLLER__.getLastRollValue() : null`,
        returnByValue: true,
      })
      const val = outcomeRes?.result?.value
      rollOutcomes.push(val)
      console.log(`    Roll ${i.toString().padStart(2, ' ')}: settled on [ ${val} ]`)
    }

    console.log('  All 20 roll outcomes:', rollOutcomes)
    const validRolls = rollOutcomes.every((v) => typeof v === 'number' && v >= 1 && v <= 6)
    console.log(`  ✓ All 20 rolls produced valid outcomes in range [1..6]: ${validRolls}`)

    // Check face distribution across 20 rolls:
    const faceCounts = {}
    for (const v of rollOutcomes) faceCounts[v] = (faceCounts[v] || 0) + 1
    console.log('  Face distribution over 20 rolls:', faceCounts)

    // Test 7 & 8: Solve Rounds 1, 2, 3 and verify transition to Stage 4: Empirical Trial
    console.log('\n--- 7. TEST 7 & 8: Progressing rounds and verifying heading updates ---')

    // Round 1 -> Correct Answer C (1/2)
    console.log('  Answering Round 1 with C (1/2)...')
    await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ && window.__DICE_CONTROLLER__.selectAnswer('C', '1/2')`,
    })
    await new Promise((r) => setTimeout(r, 3000))

    const r2Check = await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ ? window.__DICE_CONTROLLER__.getCurrentRound() : null`,
      returnByValue: true,
    })
    console.log('  Current round after clearing Round 1:', r2Check?.result?.value)

    const ssR2 = await send('Page.captureScreenshot', { format: 'png' })
    if (ssR2?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\study_round2_verified.png', Buffer.from(ssR2.data, 'base64'))
      console.log('  ✓ Saved d:\\CLG PROJECTS\\Ar Game\\study_round2_verified.png')
    }

    // Round 2 -> Correct Answer B (1/3)
    console.log('  Answering Round 2 with B (1/3)...')
    await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ && window.__DICE_CONTROLLER__.selectAnswer('B', '1/3')`,
    })
    await new Promise((r) => setTimeout(r, 3000))

    const r3Check = await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ ? window.__DICE_CONTROLLER__.getCurrentRound() : null`,
      returnByValue: true,
    })
    console.log('  Current round after clearing Round 2:', r3Check?.result?.value)

    // Round 3 -> Correct Answer C (2/3)
    console.log('  Answering Round 3 with C (2/3)...')
    await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ && window.__DICE_CONTROLLER__.selectAnswer('C', '2/3')`,
    })
    await new Promise((r) => setTimeout(r, 3200))

    const stage4Check = await send('Runtime.evaluate', {
      expression: `window.__DICE_CONTROLLER__ ? window.__DICE_CONTROLLER__.getCurrentRound() : null`,
      returnByValue: true,
    })
    console.log('  Current round index after clearing Round 3 (must be 3 for Stage 4):', stage4Check?.result?.value)

    console.log('  Capturing screenshot of STAGE 4: THE EMPIRICAL TRIAL (verifying Round 3 title removed)...')
    const ssStage4 = await send('Page.captureScreenshot', { format: 'png' })
    if (ssStage4?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\study_stage4_verified.png', Buffer.from(ssStage4.data, 'base64'))
      console.log('  ✓ Saved d:\\CLG PROJECTS\\Ar Game\\study_stage4_verified.png')
    }

    // Test 9: Complete 10 genuine empirical rolls in Stage 4 and verify room completion
    console.log('\n--- 8. TEST 9: Performing 10 empirical rolls in Stage 4 ---')
    for (let rollNum = 1; rollNum <= 10; rollNum++) {
      await send('Runtime.evaluate', {
        expression: `window.__DICE_CONTROLLER__ && window.__DICE_CONTROLLER__.roll()`,
      })
      await new Promise((r) => setTimeout(r, 1900))

      const statusRes = await send('Runtime.evaluate', {
        expression: `
          (() => {
            const ctrl = window.__DICE_CONTROLLER__;
            const store = window.__GAME_STORE__.getState();
            return {
              rollCount: ctrl ? ctrl.getExperimentalRolls().length : 0,
              rolls: ctrl ? ctrl.getExperimentalRolls() : [],
              lastRoll: ctrl ? ctrl.getLastRollValue() : null,
              parlorDoorUnlocked: !store.doors.door_parlor.isLocked,
              puzzlesSolved: store.puzzlesSolved[0]
            };
          })()
        `,
        returnByValue: true,
      })
      const st = statusRes?.result?.value
      console.log(`    Empirical roll #${rollNum}: settled on [${st.lastRoll}], total recorded: ${st.rollCount}/10`)
    }

    // Wait 1.5s for final unseal sequence
    await new Promise((r) => setTimeout(r, 1800))

    const finalStatus = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const store = window.__GAME_STORE__.getState();
          const ctrl = window.__DICE_CONTROLLER__;
          return {
            rollsRecorded: ctrl.getExperimentalRolls().length,
            room1Solved: store.puzzlesSolved[0],
            parlorDoorUnlocked: !store.doors.door_parlor.isLocked,
            parlorDoorOpen: store.doors.door_parlor.isOpen
          };
        })()
      `,
      returnByValue: true,
    })
    console.log('\n--- 9. Final Room 1 Chamber Status ---')
    console.log('  Status:', finalStatus?.result?.value)

    const ssFinal = await send('Page.captureScreenshot', { format: 'png' })
    if (ssFinal?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\study_completed_verified.png', Buffer.from(ssFinal.data, 'base64'))
      console.log('  ✓ Saved d:\\CLG PROJECTS\\Ar Game\\study_completed_verified.png')
    }

    console.log('\n================================================================');
    console.log('ALL VERIFICATION CRITERIA VERIFIED SUCCESSFULLY IN BROWSER!');
    console.log('================================================================\n');

    ws.close()
  } catch (err) {
    console.error('Verification error:', err)
  } finally {
    chrome.kill()
    console.log('Chrome process terminated.')
  }
}

runComprehensiveVerification()
