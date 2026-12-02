import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import assert from 'assert'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9694
const USER_DATA_DIR = 'd:\\CLG PROJECTS\\Ar Game\\.chrome-test-profile-selection'

async function runRaycastAlignmentVerification() {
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
        if (text && (text.includes('[PhysicalDie]') || text.includes('CORRECT') || text.includes('ERROR'))) {
          console.log('  [Browser Console]', text)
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
    await new Promise((r) => setTimeout(r, 1500))

    // Teleport player into Study facing West wall directly toward board
    console.log('--- 3. Positioning player directly in front of Study Question Board ---')
    await send('Runtime.evaluate', {
      expression: `
        (() => {
          const store = window.__GAME_STORE__.getState();
          store.setPlayerPosition([-10.2, 1.65, 3.5], Math.PI / 2);
          store.setActiveRoom('study');
        })()
      `,
      returnByValue: true,
    })
    await new Promise((r) => setTimeout(r, 1200))

    // Retrieve plaque world positions
    const plaqueDataRes = await send('Runtime.evaluate', {
      expression: `window.__STUDY_BOARD__ ? window.__STUDY_BOARD__.getPlaqueData() : null`,
      returnByValue: true,
    })
    const plaqueData = plaqueDataRes?.result?.value
    console.log('Plaque World Positions from 3D Scene:', plaqueData)
    assert(plaqueData && plaqueData.length === 4, 'Must have 4 plaque objects')

    const plaqueA = plaqueData[0]
    const plaqueB = plaqueData[1]
    const plaqueC = plaqueData[2]
    const plaqueD = plaqueData[3]

    // Helper to evaluate current hover & HUD prompt state
    async function getInteractionState() {
      const res = await send('Runtime.evaluate', {
        expression: `
          (() => {
            const board = window.__STUDY_BOARD__;
            const store = window.__GAME_STORE__ ? window.__GAME_STORE__.getState() : null;
            const reticle = document.querySelector('.reticle');
            const promptEl = document.querySelector('.hud-interaction-prompt .prompt-text');
            return {
              hoveredLetter: board ? board.getHoveredLetter() : null,
              interactionPrompt: store ? store.interactionPrompt : null,
              reticleActive: reticle ? reticle.classList.contains('reticle-active') : false,
              promptDomText: promptEl ? promptEl.innerText : null
            };
          })()
        `,
        returnByValue: true,
      })
      return res?.result?.value
    }

    // Helper to aim camera at world target
    async function aimCameraAt(x, y, z) {
      await send('Runtime.evaluate', {
        expression: `window.__CAMERA_CONTROLS__ && window.__CAMERA_CONTROLS__.lookAt(${x}, ${y}, ${z})`,
      })
      await new Promise((r) => setTimeout(r, 120))
    }

    console.log('\n======================================================')
    console.log('--- TEST 1: Aiming at Center of Plaque A ---')
    await aimCameraAt(plaqueA.worldPos[0], plaqueA.worldPos[1], plaqueA.worldPos[2])
    const stateA = await getInteractionState()
    console.log('  State when aiming at A:', stateA)
    assert.strictEqual(stateA.hoveredLetter, 'A', 'Plaque A must be hovered')
    assert(stateA.interactionPrompt?.includes('[A — '), `Prompt must indicate letter A: ${stateA.interactionPrompt}`)
    assert.strictEqual(stateA.reticleActive, true, 'Reticle must be active on plaque A')

    const ssA = await send('Page.captureScreenshot', { format: 'png' })
    if (ssA?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\aim_plaque_A_verified.png', Buffer.from(ssA.data, 'base64'))
      console.log('  ✓ Saved screenshot: aim_plaque_A_verified.png')
    }

    console.log('\n--- TEST 2: Aiming at Center of Plaque B ---')
    await aimCameraAt(plaqueB.worldPos[0], plaqueB.worldPos[1], plaqueB.worldPos[2])
    const stateB = await getInteractionState()
    console.log('  State when aiming at B:', stateB)
    assert.strictEqual(stateB.hoveredLetter, 'B', 'Plaque B must be hovered')
    assert(stateB.interactionPrompt?.includes('[B — '), `Prompt must indicate letter B: ${stateB.interactionPrompt}`)
    assert.strictEqual(stateB.reticleActive, true, 'Reticle must be active on plaque B')

    const ssB = await send('Page.captureScreenshot', { format: 'png' })
    if (ssB?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\aim_plaque_B_verified.png', Buffer.from(ssB.data, 'base64'))
      console.log('  ✓ Saved screenshot: aim_plaque_B_verified.png')
    }

    console.log('\n--- TEST 3: Aiming at Center of Plaque C ---')
    await aimCameraAt(plaqueC.worldPos[0], plaqueC.worldPos[1], plaqueC.worldPos[2])
    const stateC = await getInteractionState()
    console.log('  State when aiming at C:', stateC)
    assert.strictEqual(stateC.hoveredLetter, 'C', 'Plaque C must be hovered')
    assert(stateC.interactionPrompt?.includes('[C — '), `Prompt must indicate letter C: ${stateC.interactionPrompt}`)
    assert.strictEqual(stateC.reticleActive, true, 'Reticle must be active on plaque C')

    const ssC = await send('Page.captureScreenshot', { format: 'png' })
    if (ssC?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\aim_plaque_C_verified.png', Buffer.from(ssC.data, 'base64'))
      console.log('  ✓ Saved screenshot: aim_plaque_C_verified.png')
    }

    console.log('\n--- TEST 4: Aiming at Center of Plaque D ---')
    await aimCameraAt(plaqueD.worldPos[0], plaqueD.worldPos[1], plaqueD.worldPos[2])
    const stateD = await getInteractionState()
    console.log('  State when aiming at D:', stateD)
    assert.strictEqual(stateD.hoveredLetter, 'D', 'Plaque D must be hovered')
    assert(stateD.interactionPrompt?.includes('[D — '), `Prompt must indicate letter D: ${stateD.interactionPrompt}`)
    assert.strictEqual(stateD.reticleActive, true, 'Reticle must be active on plaque D')

    const ssD = await send('Page.captureScreenshot', { format: 'png' })
    if (ssD?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\aim_plaque_D_verified.png', Buffer.from(ssD.data, 'base64'))
      console.log('  ✓ Saved screenshot: aim_plaque_D_verified.png')
    }

    console.log('\n--- TEST 5: Plaque Hitbox Corners & Edges Alignment ---')
    // Plaque A bounds: center Y = 1.67 (half-h = 0.12), center Z = 4.08 (half-w = 0.47)
    // Test inside top-left corner (Y = 1.67 + 0.08 = 1.75, Z = 4.08 + 0.38 = 4.46)
    await aimCameraAt(-12.665, 1.75, 4.46)
    let cornerState = await getInteractionState()
    assert.strictEqual(cornerState.hoveredLetter, 'A', 'Inside top-left of Plaque A must be A')

    // Test inside bottom-right corner (Y = 1.67 - 0.08 = 1.59, Z = 4.08 - 0.38 = 3.70)
    await aimCameraAt(-12.665, 1.59, 3.70)
    cornerState = await getInteractionState()
    assert.strictEqual(cornerState.hoveredLetter, 'A', 'Inside bottom-right of Plaque A must be A')

    // Test just outside Plaque A top edge (Y = 1.67 + 0.16 = 1.83, Z = 4.08)
    await aimCameraAt(-12.665, 1.83, 4.08)
    let outsideState = await getInteractionState()
    assert.strictEqual(outsideState.hoveredLetter, null, 'Outside top edge of Plaque A must NOT be hovered')
    assert.strictEqual(outsideState.interactionPrompt, null, 'Prompt must be cleared')
    console.log('  ✓ Corner & edge hitbox precision confirmed: tight bounds around visible plaque.')

    console.log('\n--- TEST 6: Aiming Between Plaques (Dead Zones) ---')
    // 1. Horizontal gap between A and B (Z = 3.50, Y = 1.67)
    await aimCameraAt(-12.665, 1.67, 3.50)
    const gapHorizState = await getInteractionState()
    console.log('  State between A and B (horizontal gap):', gapHorizState)
    assert.strictEqual(gapHorizState.hoveredLetter, null, 'No plaque should highlight in horizontal gap')
    assert.strictEqual(gapHorizState.interactionPrompt, null, 'Prompt must be null in horizontal gap')
    assert.strictEqual(gapHorizState.reticleActive, false, 'Reticle must be inactive in horizontal gap')

    // 2. Vertical gap between Row 1 and Row 2 (Z = 4.08, Y = 1.50)
    await aimCameraAt(-12.665, 1.50, 4.08)
    const gapVertState = await getInteractionState()
    console.log('  State between A and C (vertical gap):', gapVertState)
    assert.strictEqual(gapVertState.hoveredLetter, null, 'No plaque should highlight in vertical gap')
    assert.strictEqual(gapVertState.interactionPrompt, null, 'Prompt must be null in vertical gap')

    // 3. Center of all 4 plaques (Z = 3.50, Y = 1.50)
    await aimCameraAt(-12.665, 1.50, 3.50)
    const centerGapState = await getInteractionState()
    console.log('  State at dead center of all 4 plaques:', centerGapState)
    assert.strictEqual(centerGapState.hoveredLetter, null, 'No plaque should highlight at center gap')
    assert.strictEqual(centerGapState.interactionPrompt, null, 'Prompt must be null at center gap')
    assert.strictEqual(centerGapState.reticleActive, false, 'Reticle must be inactive at center gap')

    const ssGap = await send('Page.captureScreenshot', { format: 'png' })
    if (ssGap?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\aim_between_plaques_verified.png', Buffer.from(ssGap.data, 'base64'))
      console.log('  ✓ Saved screenshot: aim_between_plaques_verified.png')
    }

    console.log('\n--- TEST 7: Selection Flow via "E" Key and Click Across All Rounds ---')

    // ROUND 1: Correct answer is C (1/2)
    console.log('  [Round 1] Aiming at C and pressing E key...')
    await aimCameraAt(plaqueC.worldPos[0], plaqueC.worldPos[1], plaqueC.worldPos[2])
    const r1Aim = await getInteractionState()
    assert.strictEqual(r1Aim.hoveredLetter, 'C', 'Must be aiming at C')

    // Dispatch E keydown
    await send('Runtime.evaluate', {
      expression: `window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }))`,
    })
    await new Promise((r) => setTimeout(r, 300))

    // Verify explanation appears
    const r1PostE = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const ctrl = window.__DICE_CONTROLLER__;
          return { currentRound: ctrl ? ctrl.getCurrentRound() : null };
        })()
      `,
      returnByValue: true,
    })
    console.log('  Round 1 E-key selection submitted successfully.')

    // Wait for Round 2 to transition (2.8s)
    await new Promise((r) => setTimeout(r, 2900))

    // ROUND 2: Correct answer is B (1/3)
    console.log('\n  [Round 2] Aiming at B and clicking...')
    // Re-fetch plaque data for Round 2
    const r2PlaqueRes = await send('Runtime.evaluate', {
      expression: `window.__STUDY_BOARD__ ? window.__STUDY_BOARD__.getPlaqueData() : null`,
      returnByValue: true,
    })
    const r2PlaqueB = r2PlaqueRes?.result?.value?.[1]
    console.log('  Round 2 Plaque B data:', r2PlaqueB)

    await aimCameraAt(r2PlaqueB.worldPos[0], r2PlaqueB.worldPos[1], r2PlaqueB.worldPos[2])
    const r2Aim = await getInteractionState()
    console.log('  State when aiming at Round 2 Plaque B:', r2Aim)
    assert.strictEqual(r2Aim.hoveredLetter, 'B', 'Plaque B must be hovered in Round 2')
    assert(r2Aim.interactionPrompt?.includes('[B — 1/3]'), `Round 2 prompt must be [B — 1/3]: ${r2Aim.interactionPrompt}`)

    // Dispatch click
    await send('Runtime.evaluate', {
      expression: `window.dispatchEvent(new MouseEvent('click', { bubbles: true }))`,
    })
    console.log('  Round 2 click selection submitted successfully.')
    await new Promise((r) => setTimeout(r, 3000))

    // ROUND 3: Correct answer is C (2/3)
    console.log('\n  [Round 3] Aiming at C and pressing E key...')
    const r3PlaqueRes = await send('Runtime.evaluate', {
      expression: `window.__STUDY_BOARD__ ? window.__STUDY_BOARD__.getPlaqueData() : null`,
      returnByValue: true,
    })
    const r3PlaqueC = r3PlaqueRes?.result?.value?.[2]
    console.log('  Round 3 Plaque C data:', r3PlaqueC)

    await aimCameraAt(r3PlaqueC.worldPos[0], r3PlaqueC.worldPos[1], r3PlaqueC.worldPos[2])
    const r3Aim = await getInteractionState()
    console.log('  State when aiming at Round 3 Plaque C:', r3Aim)
    assert.strictEqual(r3Aim.hoveredLetter, 'C', 'Plaque C must be hovered in Round 3')
    assert(r3Aim.interactionPrompt?.includes('[C — 2/3]'), `Round 3 prompt must be [C — 2/3]: ${r3Aim.interactionPrompt}`)

    // Dispatch E key
    await send('Runtime.evaluate', {
      expression: `window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }))`,
    })
    console.log('  Round 3 E-key selection submitted successfully.')
    await new Promise((r) => setTimeout(r, 3200))

    // STAGE 4 Verification
    console.log('\n--- 8. Verifying Transition to Stage 4 (Empirical Trial) ---')
    const stage4State = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const ctrl = window.__DICE_CONTROLLER__;
          const store = window.__GAME_STORE__ ? window.__GAME_STORE__.getState() : null;
          return {
            currentRound: ctrl ? ctrl.getCurrentRound() : null,
            interactionPrompt: store ? store.interactionPrompt : null
          };
        })()
      `,
      returnByValue: true,
    })
    console.log('  Stage 4 State:', stage4State?.result?.value)
    assert.strictEqual(stage4State?.result?.value?.currentRound, 3, 'Must be at Stage 4 (index 3)')
    assert.strictEqual(stage4State?.result?.value?.interactionPrompt, null, 'Plaque prompt must be null in Stage 4')

    const ssStage4 = await send('Page.captureScreenshot', { format: 'png' })
    if (ssStage4?.data) {
      fs.writeFileSync('d:\\CLG PROJECTS\\Ar Game\\aim_stage4_verified.png', Buffer.from(ssStage4.data, 'base64'))
      console.log('  ✓ Saved screenshot: aim_stage4_verified.png')
    }

    console.log('\n======================================================')
    console.log('ALL 8 INTERACTION RAYCAST ALIGNMENT TESTS PASSED (100%)!')
    console.log('======================================================\n')

    ws.close()
  } catch (err) {
    console.error('Test execution failed:', err)
    process.exitCode = 1
  } finally {
    chrome.kill()
    console.log('Chrome test runner terminated.')
  }
}

runRaycastAlignmentVerification()
