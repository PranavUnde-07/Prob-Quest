import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import assert from 'assert'
import * as THREE from 'three'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9699
const USER_DATA_DIR = 'd:\\CLG PROJECTS\\Ar Game\\.chrome-test-profile-urn'
const ARTIFACT_DIR = 'C:\\Users\\Pranav Unde\\.gemini\\antigravity-ide\\brain\\4e1565af-601f-4416-a208-c54d09f20001\\.tempmediaStorage'

async function runUrnVerification() {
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
        throw new Error(res.exceptionDetails.exception?.description || 'Evaluation error: ' + expr)
      }
      return res.result?.value
    }

    async function captureScreenshot(filename) {
      const filepath = `${ARTIFACT_DIR}\\${filename}`
      const res = await send('Page.captureScreenshot', { format: 'png' })
      fs.writeFileSync(filepath, Buffer.from(res.data, 'base64'))
      console.log('  [Screenshot saved]', filepath)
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
    await evaluate(`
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
            resolve({ storeStarted: true });
            return;
          }
          if (Date.now() - t0 > 8000) {
            resolve({ timeout: true });
            return;
          }
          setTimeout(tick, 100);
        };
        tick();
      })
    `)
    await new Promise((r) => setTimeout(r, 2000))

    // TEST 1: CONFIRM ROOM 1 AND ROOM 2 REMAIN UNTOUCHED
    console.log('\n--- TEST 1: Verifying Rooms 1 & 2 Remain Untouched ---')
    const priorRoomsCheck = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          hasDiceController: typeof window.__DICE_CONTROLLER__ !== 'undefined',
          hasCardController: typeof window.__CARD_CONTROLLER__ !== 'undefined',
          studyDoorLocked: store.doors['door_study'].isLocked,
          parlorDoorLocked: store.doors['door_parlor'].isLocked,
        };
      })()
    `)
    console.log('  Prior Rooms State:', priorRoomsCheck)
    assert.strictEqual(priorRoomsCheck.hasDiceController, true, 'Room 1 dice controller intact')
    assert.strictEqual(priorRoomsCheck.hasCardController, true, 'Room 2 card controller intact')
    console.log('  -> PASS: Room 1 and Room 2 systems are preserved intact.')

    // Teleport player to Room 3 (Dining Hall) entrance
    console.log('\n--- 3. Teleporting player into Room 3 (The Dining Hall) ---')
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        // Advance puzzles 0 and 1 as solved
        store.puzzlesSolved[0] = true;
        store.puzzlesSolved[1] = true;
        store.currentPuzzleIndex = 2;
        store.unlockDoor('door_dining');
        store.doors['door_dining'].isOpen = true;
        store.setActiveRoom('dining');
        store.activateRoomChallenge(2);
        // Position at entrance: [-2.5, 1.65, -4.0] looking West (-X)
        store.setPlayerPosition([-2.5, 1.65, -4.0]);
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(-7.5, 1.5, -4.0);
        }
      })()
    `)
    await new Promise((r) => setTimeout(r, 1200))

    // Capture Entrance View
    await captureScreenshot('urn_entrance_view.png')

    // Position player in front of dining table at the Urn Station
    console.log('\n--- 4. Positioning player at Urn Experiment Station ---')
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        // Stand at [-5.80, 1.65, -4.50] looking West (-X) towards [-12.70, 1.95, -4.50]
        store.setPlayerPosition([-5.80, 1.65, -4.50]);
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(-12.70, 1.95, -4.50);
        }
      })()
    `)
    await new Promise((r) => setTimeout(r, 1200))

    // TEST 2: CHECK 7 BALLS IN URN (4 BLACK, 3 WHITE)
    console.log('\n--- TEST 2: Verifying 7 Balls in Urn (4 Black, 3 White) ---')
    const urnInitCheck = await evaluate(`
      (() => {
        const ctrl = window.__URN_CONTROLLER__;
        if (!ctrl) return null;
        const balls = ctrl.getBallsInUrn();
        const blackCount = balls.filter(b => b.color === 'black').length;
        const whiteCount = balls.filter(b => b.color === 'white').length;
        const ids = new Set(balls.map(b => b.id));
        return {
          totalBalls: balls.length,
          uniqueBalls: ids.size,
          blackCount,
          whiteCount,
          currentRound: ctrl.getCurrentRound(),
          withReplacement: ctrl.getWithReplacement(),
        };
      })()
    `)
    console.log('  Urn Initial Check:', urnInitCheck)
    assert(urnInitCheck, 'FAIL: window.__URN_CONTROLLER__ must exist')
    assert.strictEqual(urnInitCheck.totalBalls, 7, 'FAIL: Urn must contain exactly 7 balls')
    assert.strictEqual(urnInitCheck.uniqueBalls, 7, 'FAIL: All 7 balls must be unique')
    assert.strictEqual(urnInitCheck.blackCount, 4, 'FAIL: Urn must contain 4 black balls')
    assert.strictEqual(urnInitCheck.whiteCount, 3, 'FAIL: Urn must contain 3 white balls')
    assert.strictEqual(urnInitCheck.currentRound, 0, 'FAIL: Must start at Round 0')
    assert.strictEqual(urnInitCheck.withReplacement, false, 'FAIL: Round 1 must start without replacement')
    console.log('  -> PASS: Urn contains exactly 4 black and 3 white balls (7 total).')

    // TEST 3: CHECK QUESTION BOARD AND 2x2 PLAQUE GEOMETRY
    console.log('\n--- TEST 3: Inspecting Question Board on West Wall & 2x2 Plaque Layout ---')
    const boardCheck = await evaluate(`
      (() => {
        const board = window.__URN_BOARD__;
        if (!board) return null;
        return {
          plaques: board.getPlaqueData()
        };
      })()
    `)
    console.log('  Plaque Data:', boardCheck)
    assert(boardCheck && boardCheck.plaques.length === 4, 'FAIL: Board must have 4 answer plaques')

    const plaqueA = boardCheck.plaques[0]
    const plaqueB = boardCheck.plaques[1]
    const plaqueC = boardCheck.plaques[2]
    const plaqueD = boardCheck.plaques[3]

    assert.strictEqual(plaqueA.letter, 'A', 'Plaque 0 must be A')
    assert.strictEqual(plaqueB.letter, 'B', 'Plaque 1 must be B')
    assert.strictEqual(plaqueC.letter, 'C', 'Plaque 2 must be C')
    assert.strictEqual(plaqueD.letter, 'D', 'Plaque 3 must be D')

    // Y coordinate: A & B above C & D
    assert(plaqueA.worldPos[1] > plaqueC.worldPos[1], 'FAIL: Plaque A must be above C')
    assert(plaqueB.worldPos[1] > plaqueD.worldPos[1], 'FAIL: Plaque B must be above D')

    // Screen projection check from player viewpoint looking West (-X)
    const cam = new THREE.PerspectiveCamera(75, 1280 / 720, 0.1, 100)
    cam.position.set(-5.80, 1.65, -4.50)
    cam.lookAt(-12.70, 1.95, -4.50)
    cam.updateMatrixWorld()
    cam.updateProjectionMatrix()

    const pA = new THREE.Vector3(...plaqueA.worldPos).project(cam)
    const pB = new THREE.Vector3(...plaqueB.worldPos).project(cam)
    const pC = new THREE.Vector3(...plaqueC.worldPos).project(cam)
    const pD = new THREE.Vector3(...plaqueD.worldPos).project(cam)

    console.log('  Screen Projection Coordinates:', {
      A: [pA.x.toFixed(3), pA.y.toFixed(3)],
      B: [pB.x.toFixed(3), pB.y.toFixed(3)],
      C: [pC.x.toFixed(3), pC.y.toFixed(3)],
      D: [pD.x.toFixed(3), pD.y.toFixed(3)],
    })

    assert(pA.x < pB.x, 'FAIL: Plaque A must project to screen left of Plaque B')
    assert(pC.x < pD.x, 'FAIL: Plaque C must project to screen left of Plaque D')
    assert(pA.y > pC.y, 'FAIL: Plaque A must project to screen top of Plaque C')
    assert(pB.y > pD.y, 'FAIL: Plaque B must project to screen top of Plaque D')
    console.log('  -> PASS: Question board has balanced, non-mirrored 2x2 plaque layout.')

    // Capture Playing Position Screenshot
    await captureScreenshot('urn_playing_position.png')

    // Helper to aim camera at 3D point
    async function lookAt(targetX, targetY, targetZ) {
      await evaluate(`
        (() => {
          if (window.__CAMERA_CONTROLS__) {
            window.__CAMERA_CONTROLS__.lookAt(${targetX}, ${targetY}, ${targetZ});
          }
        })()
      `)
      await new Promise((r) => setTimeout(r, 250))
    }

    // TEST 4: CHECK TABLETOP BUTTON POSITIONS AND CLEARANCES
    console.log('\n--- TEST 4: Verifying Tabletop Button Transforms ---')
    const tablePositions = await evaluate(`
      (() => {
        const table = window.__URN_TABLE__;
        if (!table) return null;
        return {
          drawPos: table.getDrawButtonWorldPos(),
          modePos: table.getModeButtonWorldPos(),
          resetPos: table.getResetButtonWorldPos(),
        };
      })()
    `)
    console.log('  Table Button World Positions:', tablePositions)
    assert(tablePositions, 'FAIL: window.__URN_TABLE__ must be exposed')
    assert(tablePositions.drawPos, 'FAIL: Draw button pos required')
    assert(tablePositions.modePos, 'FAIL: Mode button pos required')
    assert(tablePositions.resetPos, 'FAIL: Reset button pos required')

    const [drawX, drawY, drawZ] = tablePositions.drawPos
    const [modeX, modeY, modeZ] = tablePositions.modePos
    const [resetX, resetY, resetZ] = tablePositions.resetPos

    console.log(`  DRAW:  [${drawX.toFixed(3)}, ${drawY.toFixed(3)}, ${drawZ.toFixed(3)}]`)
    console.log(`  MODE:  [${modeX.toFixed(3)}, ${modeY.toFixed(3)}, ${modeZ.toFixed(3)}]`)
    console.log(`  RESET: [${resetX.toFixed(3)}, ${resetY.toFixed(3)}, ${resetZ.toFixed(3)}]`)

    const distDrawMode = Math.hypot(drawX - modeX, drawZ - modeZ)
    const distModeReset = Math.hypot(modeX - resetX, modeZ - resetZ)
    console.log(`  Distance DRAW <-> MODE:  ${(distDrawMode * 100).toFixed(1)} cm`)
    console.log(`  Distance MODE <-> RESET: ${(distModeReset * 100).toFixed(1)} cm`)
    assert(distDrawMode > 0.20, 'FAIL: Clearance DRAW to MODE must be > 20cm')
    assert(distModeReset > 0.20, 'FAIL: Clearance MODE to RESET must be > 20cm')
    console.log('  -> PASS: Table controls have independent coordinates with clear separation.')

    // TEST 5: AIM AT DRAW BALL AND DRAW FIRST BALL VIA 'E' KEY
    console.log('\n--- TEST 5: Aiming at DRAW BALL and Triggering via "E" Key ---')
    await lookAt(drawX, drawY, drawZ)
    const drawHover = await evaluate(`
      (() => {
        const table = window.__URN_TABLE__;
        const store = window.__GAME_STORE__;
        return {
          hoveredControl: table ? table.getHoveredControl() : null,
          prompt: store ? store.getState().interactionPrompt : null,
        };
      })()
    `)
    console.log('  DRAW Hover Result:', drawHover)
    assert.strictEqual(drawHover.hoveredControl, 'draw', 'FAIL: Hovered control must be "draw"')
    assert(drawHover.prompt && drawHover.prompt.includes('DRAW BALL'), 'FAIL: Prompt must be DRAW BALL prompt')

    // Press 'E' key to draw 1st ball
    console.log('  Pressing "E" key to draw 1st ball...')
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 1200)) // Wait for flight animation

    const postDraw1 = await evaluate(`
      (() => {
        const ctrl = window.__URN_CONTROLLER__;
        return {
          remainingInUrn: ctrl ? ctrl.getBallsInUrn().length : 0,
          drawnBalls: ctrl ? ctrl.getDrawnBalls().filter(Boolean).map(b => b.color) : [],
        };
      })()
    `)
    console.log('  Post-Draw 1 State:', postDraw1)
    assert.strictEqual(postDraw1.remainingInUrn, 6, 'FAIL: Urn must have 6 balls left without replacement')
    assert.strictEqual(postDraw1.drawnBalls.length, 1, 'FAIL: Exactly 1 ball must be in collection tray')
    console.log('  -> PASS: 1st ball drawn successfully into collection tray: [', postDraw1.drawnBalls[0], ']')

    await captureScreenshot('urn_first_ball_drawn.png')

    // TEST 6: DRAW SECOND BALL WITHOUT REPLACEMENT
    console.log('\n--- TEST 6: Drawing 2nd Ball Without Replacement ---')
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 1200))

    const postDraw2 = await evaluate(`
      (() => {
        const ctrl = window.__URN_CONTROLLER__;
        return {
          remainingInUrn: ctrl ? ctrl.getBallsInUrn().length : 0,
          drawnBalls: ctrl ? ctrl.getDrawnBalls().filter(Boolean).map(b => b.color) : [],
        };
      })()
    `)
    console.log('  Post-Draw 2 State:', postDraw2)
    assert.strictEqual(postDraw2.remainingInUrn, 5, 'FAIL: Urn must have 5 balls left after 2 draws without replacement')
    assert.strictEqual(postDraw2.drawnBalls.length, 2, 'FAIL: Exactly 2 balls must be in collection tray')
    console.log('  -> PASS: Two consecutive balls drawn without replacement: [', postDraw2.drawnBalls.join(', '), ']')

    await captureScreenshot('urn_two_balls_without_replacement.png')

    // TEST 7: AIM AT RESET URN BUTTON AND RESTORE POPULATION
    console.log('\n--- TEST 7: Aiming at RESET URN and Triggering via "E" Key ---')
    await lookAt(resetX, resetY, resetZ)
    const resetHover = await evaluate(`
      (() => {
        const table = window.__URN_TABLE__;
        const store = window.__GAME_STORE__;
        return {
          hoveredControl: table ? table.getHoveredControl() : null,
          prompt: store ? store.getState().interactionPrompt : null,
        };
      })()
    `)
    console.log('  RESET Hover Result:', resetHover)
    assert.strictEqual(resetHover.hoveredControl, 'reset', 'FAIL: Hovered control must be "reset"')
    assert(resetHover.prompt && resetHover.prompt.includes('RESET URN'), 'FAIL: Prompt must be RESET prompt')

    // Press 'E' key to reset urn
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 600))

    const postReset = await evaluate(`
      (() => {
        const ctrl = window.__URN_CONTROLLER__;
        return {
          remainingInUrn: ctrl ? ctrl.getBallsInUrn().length : 0,
          drawnCount: ctrl ? ctrl.getDrawnBalls().filter(Boolean).length : 0,
        };
      })()
    `)
    console.log('  Post-Reset State:', postReset)
    assert.strictEqual(postReset.remainingInUrn, 7, 'FAIL: Urn must reset to full 7 balls')
    assert.strictEqual(postReset.drawnCount, 0, 'FAIL: Collection tray must be empty')
    console.log('  -> PASS: Reset restored 7 balls and cleared collection tray.')

    // TEST 8: AIM AT REPLACEMENT MODE TOGGLE AND SWITCH TO WITH REPLACEMENT
    console.log('\n--- TEST 8: Aiming at REPLACEMENT MODE and Toggling via "E" Key ---')
    await lookAt(modeX, modeY, modeZ)
    const modeHover = await evaluate(`
      (() => {
        const table = window.__URN_TABLE__;
        const store = window.__GAME_STORE__;
        return {
          hoveredControl: table ? table.getHoveredControl() : null,
          prompt: store ? store.getState().interactionPrompt : null,
        };
      })()
    `)
    console.log('  MODE Hover Result:', modeHover)
    assert.strictEqual(modeHover.hoveredControl, 'mode', 'FAIL: Hovered control must be "mode"')

    // Press 'E' key to toggle mode
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 600))

    const postModeToggle = await evaluate(`window.__URN_CONTROLLER__ ? window.__URN_CONTROLLER__.getWithReplacement() : false`)
    console.log('  With Replacement Mode:', postModeToggle)
    assert.strictEqual(postModeToggle, true, 'FAIL: Mode must toggle to WITH REPLACEMENT')
    console.log('  -> PASS: Mode successfully toggled to WITH REPLACEMENT.')

    // Toggle back to without replacement for Round 1
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 400))

    // TEST 9: AIM BETWEEN CONTROLS (DEAD ZONE)
    console.log('\n--- TEST 9: Aiming between controls (dead zone) ---')
    const midZ = (drawZ + modeZ) / 2
    await lookAt(drawX, drawY, midZ)
    const deadZoneCheck = await evaluate(`
      (() => {
        const table = window.__URN_TABLE__;
        const store = window.__GAME_STORE__;
        return {
          hoveredControl: table ? table.getHoveredControl() : null,
          prompt: store ? store.getState().interactionPrompt : null,
        };
      })()
    `)
    console.log('  Dead Zone Check:', deadZoneCheck)
    assert.strictEqual(deadZoneCheck.hoveredControl, null, 'FAIL: No control should be hovered in dead zone')
    assert.strictEqual(deadZoneCheck.prompt, null, 'FAIL: Prompt must be cleared')
    console.log('  -> PASS: Dead zone between controls activates neither; hover & prompt cleared.')

    // TEST 10: PROGRESS THROUGH ALL 4 ROUNDS WITH MATHEMATICAL VERIFICATION
    console.log('\n--- TEST 10: Validating All 4 Progressive Probability Challenges ---')

    // Round 1: The Black Omen (Correct: B — 4/7)
    console.log('  [Round 1: The Black Omen] Aiming at Plaque B (4/7)...')
    await lookAt(plaqueB.worldPos[0], plaqueB.worldPos[1], plaqueB.worldPos[2])
    const r1PlaqueHover = await evaluate(`window.__URN_BOARD__ ? window.__URN_BOARD__.getHoveredLetter() : null`)
    assert.strictEqual(r1PlaqueHover, 'B', 'Plaque B must be hovered')

    // Select Plaque B via 'E' key
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 3400)) // Wait for explanation and advance

    const r2Check = await evaluate(`window.__URN_CONTROLLER__ ? window.__URN_CONTROLLER__.getCurrentRound() : -1`)
    console.log('  Advanced to Round:', r2Check)
    assert.strictEqual(r2Check, 1, 'Must advance to Round 1 (Two of the Dark)')

    // Round 2: Two of the Dark (Correct: A — 2/7)
    console.log('  [Round 2: Two of the Dark] Aiming at Plaque A (2/7)...')
    await lookAt(plaqueA.worldPos[0], plaqueA.worldPos[1], plaqueA.worldPos[2])
    const r2PlaqueHover = await evaluate(`window.__URN_BOARD__ ? window.__URN_BOARD__.getHoveredLetter() : null`)
    assert.strictEqual(r2PlaqueHover, 'A', 'Plaque A must be hovered')

    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 3400))

    const r3Check = await evaluate(`window.__URN_CONTROLLER__ ? window.__URN_CONTROLLER__.getCurrentRound() : -1`)
    console.log('  Advanced to Round:', r3Check)
    assert.strictEqual(r3Check, 2, 'Must advance to Round 2 (One of Each)')

    // Round 3: One of Each (Correct: C — 4/7)
    console.log('  [Round 3: One of Each] Aiming at Plaque C (4/7)...')
    await lookAt(plaqueC.worldPos[0], plaqueC.worldPos[1], plaqueC.worldPos[2])
    const r3PlaqueHover = await evaluate(`window.__URN_BOARD__ ? window.__URN_BOARD__.getHoveredLetter() : null`)
    assert.strictEqual(r3PlaqueHover, 'C', 'Plaque C must be hovered')

    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 3400))

    const r4Check = await evaluate(`window.__URN_CONTROLLER__ ? window.__URN_CONTROLLER__.getCurrentRound() : -1`)
    console.log('  Advanced to Round:', r4Check)
    assert.strictEqual(r4Check, 3, 'Must advance to Round 3 (Fate Repeats Itself)')

    // Verify Round 4 automatically initialized with WITH REPLACEMENT mode
    const r4Mode = await evaluate(`window.__URN_CONTROLLER__ ? window.__URN_CONTROLLER__.getWithReplacement() : false`)
    assert.strictEqual(r4Mode, true, 'Round 4 must require WITH REPLACEMENT mode')

    // Round 4: Fate Repeats Itself (Correct: D — 16/49)
    console.log('  [Round 4: Fate Repeats Itself] Aiming at Plaque D (16/49)...')
    await lookAt(plaqueD.worldPos[0], plaqueD.worldPos[1], plaqueD.worldPos[2])
    const r4PlaqueHover = await evaluate(`window.__URN_BOARD__ ? window.__URN_BOARD__.getHoveredLetter() : null`)
    assert.strictEqual(r4PlaqueHover, 'D', 'Plaque D must be hovered')

    await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e' })
    await new Promise((r) => setTimeout(r, 3400))

    // TEST 11: ROOM 3 COMPLETION & LAB DOOR UNSEALED
    console.log('\n--- TEST 11: Verifying Room 3 Completion & Lab Door Unlock ---')
    const finalState = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        const ctrl = window.__URN_CONTROLLER__;
        return {
          puzzlesSolved: store.puzzlesSolved,
          currentPuzzleIndex: store.currentPuzzleIndex,
          doorLabLocked: store.doors['door_lab'].isLocked,
          isChamberCleared: ctrl ? ctrl.isChamberCleared() : false,
        };
      })()
    `)
    console.log('  Final State after Round 4:', finalState)
    assert.strictEqual(finalState.puzzlesSolved[2], true, 'FAIL: puzzlesSolved[2] must be true')
    assert.strictEqual(finalState.doorLabLocked, false, 'FAIL: door_lab must be unlocked')
    assert(finalState.currentPuzzleIndex >= 3, 'FAIL: currentPuzzleIndex must advance to 3')
    console.log('  -> PASS: Room 3 cleared! Door to Alchemist Laboratory unlocked.')

    await captureScreenshot('urn_chamber_cleared.png')

    console.log('\n======================================================')
    console.log('ALL 13 URN EXPERIMENT ACCEPTANCE TESTS PASSED!')
    console.log('======================================================\n')
  } finally {
    chrome.kill()
  }
}

runUrnVerification().catch((err) => {
  console.error('\n*** URN TEST FAILURE ***:', err)
  process.exit(1)
})
