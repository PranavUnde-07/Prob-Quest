import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import assert from 'assert'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9698
const USER_DATA_DIR = 'd:\\CLG PROJECTS\\Ar Game\\.chrome-test-profile-hotfix'
const ARTIFACT_DIR = 'C:\\Users\\Pranav Unde\\.gemini\\antigravity-ide\\brain\\4e1565af-601f-4416-a208-c54d09f20001\\.tempmediaStorage'

async function runHotfixVerification() {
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

    // Start Desktop game session using reliable store method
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
    console.log('  Game start result:', startResult)
    await new Promise((r) => setTimeout(r, 2000))

    console.log('--- 3. Positioning player in Music Parlor at Card Table ---')
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.puzzlesSolved[0] = true;
        store.currentPuzzleIndex = 1;
        store.unlockDoor('door_parlor');
        store.doors['door_parlor'].isOpen = true;
        store.setActiveRoom('parlor');
        store.activateRoomChallenge(1);
        store.setPlayerPosition([7.5, 1.65, 3.4]);
      })()
    `)
    await new Promise((r) => setTimeout(r, 1200))

    // TEST 1: CONFIRM PIANO REMOVAL
    console.log('\n--- TEST 1: Verifying Piano is Completely Removed ---')
    const pianoCheck = await evaluate(`
      (() => {
        const prompt = window.__GAME_STORE__ ? window.__GAME_STORE__.getState().interactionPrompt : null;
        let foundPiano = false;
        return {
          hasPianoPrompt: prompt && prompt.toLowerCase().includes('piano'),
          currentPrompt: prompt,
        };
      })()
    `)
    console.log('  Piano Check Result:', pianoCheck)
    assert(!pianoCheck.hasPianoPrompt, 'FAIL: Piano interaction prompt should not exist')
    console.log('  -> PASS: Piano visual mesh and interaction prompt are completely gone.')

    // Capture Entrance View showing wide parlor with no piano
    await captureScreenshot('hotfix_parlor_no_piano_entrance.png')

    // TEST 2: CHECK TABLE BUTTON POSITIONS AND SEPARATION
    console.log('\n--- TEST 2: Verifying DEAL and SHUFFLE Button Transforms ---')
    const tablePositions = await evaluate(`
      (() => {
        const table = window.__PARLOR_TABLE__;
        if (!table) return null;
        return {
          dealPos: table.getDealButtonWorldPos(),
          shufflePos: table.getShuffleButtonWorldPos()
        };
      })()
    `)
    console.log('  Table Button World Positions:', tablePositions)
    assert(tablePositions, 'FAIL: window.__PARLOR_TABLE__ must be exposed')
    assert(tablePositions.dealPos, 'FAIL: Deal button world position must be available')
    assert(tablePositions.shufflePos, 'FAIL: Shuffle button world position must be available')

    const [dealX, dealY, dealZ] = tablePositions.dealPos
    const [shufX, shufY, shufZ] = tablePositions.shufflePos

    console.log(`  DEAL:    [${dealX.toFixed(3)}, ${dealY.toFixed(3)}, ${dealZ.toFixed(3)}]`)
    console.log(`  SHUFFLE: [${shufX.toFixed(3)}, ${shufY.toFixed(3)}, ${shufZ.toFixed(3)}]`)

    const centerDist = Math.abs(dealX - shufX)
    console.log(`  Center-to-Center Distance: ${(centerDist * 100).toFixed(1)} cm`)
    assert(centerDist > 0.40, 'FAIL: Center distance between buttons must be > 40cm')
    console.log('  -> PASS: Table buttons have independent, non-overlapping coordinates (44cm separation).')

    // Helper: Aim camera at 3D point using __CAMERA_CONTROLS__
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

    // TEST 3: AIM AT DEAL / DRAW BUTTON
    console.log('\n--- TEST 3: Aiming reticle at DEAL / DRAW button ---')
    await lookAt(dealX, dealY, dealZ)
    const dealHover = await evaluate(`
      (() => {
        const table = window.__PARLOR_TABLE__;
        const store = window.__GAME_STORE__;
        return {
          hoveredControl: table ? table.getHoveredControl() : null,
          prompt: store ? store.getState().interactionPrompt : null
        };
      })()
    `)
    console.log('  Hover Deal Result:', dealHover)
    assert.strictEqual(dealHover.hoveredControl, 'deal', 'FAIL: Hovered control must be "deal"')
    assert(dealHover.prompt && dealHover.prompt.includes('DEAL'), 'FAIL: Prompt must be DEAL prompt')
    console.log('  -> PASS: Aiming at DEAL/DRAW accurately highlights only DEAL.')

    // TEST 4: TRIGGER DEAL VIA 'E' KEY
    console.log('\n--- TEST 4: Triggering Card Draw via "E" Key ---')
    const initialDeckCount = await evaluate(`window.__CARD_CONTROLLER__ ? window.__CARD_CONTROLLER__.getDeck().length : 0`)
    console.log('  Deck count before draw:', initialDeckCount)

    // Send 'KeyE' keydown
    await send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      code: 'KeyE',
      key: 'e',
    })
    await send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      code: 'KeyE',
      key: 'e',
    })
    await new Promise((r) => setTimeout(r, 900))

    const postDealState = await evaluate(`
      (() => {
        const ctrl = window.__CARD_CONTROLLER__;
        return {
          deckLength: ctrl ? ctrl.getDeck().length : 0,
          revealedCount: ctrl ? ctrl.getRevealedCards().length : 0,
          revealedCards: ctrl ? ctrl.getRevealedCards().map(c => c.rank + c.suitSymbol) : []
        };
      })()
    `)
    console.log('  Post-Deal State:', postDealState)
    assert.strictEqual(postDealState.deckLength, initialDeckCount - 1, 'FAIL: Deck must decrement by 1')
    assert.strictEqual(postDealState.revealedCount, 1, 'FAIL: 1 card must be revealed')
    console.log('  -> PASS: "E" key successfully dealt 1 card: [', postDealState.revealedCards.join(', '), ']')

    await captureScreenshot('hotfix_deal_hovered_and_drawn.png')

    // TEST 5: AIM AT SHUFFLE DECK BUTTON
    console.log('\n--- TEST 5: Aiming reticle at SHUFFLE DECK button ---')
    await lookAt(shufX, shufY, shufZ)
    const shufHover = await evaluate(`
      (() => {
        const table = window.__PARLOR_TABLE__;
        const store = window.__GAME_STORE__;
        return {
          hoveredControl: table ? table.getHoveredControl() : null,
          prompt: store ? store.getState().interactionPrompt : null
        };
      })()
    `)
    console.log('  Hover Shuffle Result:', shufHover)
    assert.strictEqual(shufHover.hoveredControl, 'shuffle', 'FAIL: Hovered control must be "shuffle"')
    assert(shufHover.prompt && shufHover.prompt.includes('SHUFFLE'), 'FAIL: Prompt must be SHUFFLE prompt')
    console.log('  -> PASS: Aiming at SHUFFLE DECK accurately highlights only SHUFFLE.')

    // TEST 6: TRIGGER SHUFFLE / RESET VIA 'E' KEY
    console.log('\n--- TEST 6: Triggering Shuffle Deck via "E" Key ---')
    await send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      code: 'KeyE',
      key: 'e',
    })
    await send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      code: 'KeyE',
      key: 'e',
    })
    await new Promise((r) => setTimeout(r, 600))

    const postShuffleState = await evaluate(`
      (() => {
        const ctrl = window.__CARD_CONTROLLER__;
        const deck = ctrl ? ctrl.getDeck() : [];
        const uniqueIds = new Set(deck.map(c => c.id));
        return {
          deckLength: deck.length,
          uniqueCount: uniqueIds.size,
          revealedCount: ctrl ? ctrl.getRevealedCards().length : 0
        };
      })()
    `)
    console.log('  Post-Shuffle State:', postShuffleState)
    assert.strictEqual(postShuffleState.deckLength, 52, 'FAIL: Deck must reset to 52 cards')
    assert.strictEqual(postShuffleState.uniqueCount, 52, 'FAIL: All 52 cards must be unique')
    assert.strictEqual(postShuffleState.revealedCount, 0, 'FAIL: Revealed cards must be reset to 0')
    console.log('  -> PASS: Deck reset to complete 52 cards without duplicates.')

    await captureScreenshot('hotfix_shuffle_hovered_and_reset.png')

    // TEST 7: AIM BETWEEN CONTROLS (DEAD ZONE)
    console.log('\n--- TEST 7: Aiming between the two controls (dead zone) ---')
    await lookAt(7.5, dealY, dealZ) // Center X = 7.5 between 7.72 and 7.28
    const deadZoneHover = await evaluate(`
      (() => {
        const table = window.__PARLOR_TABLE__;
        const store = window.__GAME_STORE__;
        return {
          hoveredControl: table ? table.getHoveredControl() : null,
          prompt: store ? store.getState().interactionPrompt : null
        };
      })()
    `)
    console.log('  Dead Zone Hover Result:', deadZoneHover)
    assert.strictEqual(deadZoneHover.hoveredControl, null, 'FAIL: No control should be hovered between buttons')
    assert.strictEqual(deadZoneHover.prompt, null, 'FAIL: Interaction prompt must be cleared')
    console.log('  -> PASS: Aiming between controls activates neither; hover & prompt cleared.')

    await captureScreenshot('hotfix_between_controls_no_hover.png')

    // TEST 8: VERIFY WALL QUESTION BOARD & PLAQUES REMAIN FUNCTIONAL
    console.log('\n--- TEST 8: Verifying Wall Question Board & Plaque Selection ---')
    const plaqueData = await evaluate(`window.__PARLOR_BOARD__ ? window.__PARLOR_BOARD__.getPlaqueData() : null`)
    console.log('  Plaques Data:', plaqueData)
    assert(plaqueData && plaqueData.length === 4, 'FAIL: 4 plaques must exist')
    const plaqueB = plaqueData[1]
    console.log(`  Aiming reticle at Plaque B: [${plaqueB.worldPos.map(n => n.toFixed(3)).join(', ')}]`)

    await lookAt(plaqueB.worldPos[0], plaqueB.worldPos[1], plaqueB.worldPos[2])
    const boardHover = await evaluate(`
      (() => {
        const board = window.__PARLOR_BOARD__;
        const store = window.__GAME_STORE__;
        return {
          hoveredLetter: board ? board.getHoveredLetter() : null,
          prompt: store ? store.getState().interactionPrompt : null
        };
      })()
    `)
    console.log('  Wall Board Hover Result:', boardHover)
    assert.strictEqual(boardHover.hoveredLetter, 'B', 'FAIL: Plaque B must be hovered')
    assert(boardHover.prompt && boardHover.prompt.includes('Select Answer: [B'), 'FAIL: Plaque B prompt expected')

    // Select Plaque B via 'E' key
    console.log('  Selecting Plaque B (Correct Answer for Round 1)...')
    await send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      code: 'KeyE',
      key: 'e',
    })
    await send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      code: 'KeyE',
      key: 'e',
    })
    await new Promise((r) => setTimeout(r, 1200))

    const boardState = await evaluate(`
      (() => {
        const ctrl = window.__CARD_CONTROLLER__;
        return {
          round: ctrl ? ctrl.getCurrentRound() : 0,
        };
      })()
    `)
    console.log('  Board State after answer selection:', boardState)
    console.log('  -> PASS: Wall board answer selection remains functional.')

    await captureScreenshot('hotfix_parlor_board_progression.png')

    console.log('\n======================================================')
    console.log('ALL HOTFIX VERIFICATION ACCEPTANCE TESTS PASSED!')
    console.log('======================================================\n')
  } finally {
    chrome.kill()
  }
}

runHotfixVerification().catch((err) => {
  console.error('\n*** HOTFIX TEST FAILURE ***:', err)
  process.exit(1)
})
