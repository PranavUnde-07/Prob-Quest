import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import assert from 'assert'
import * as THREE from 'three'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9696
const USER_DATA_DIR = 'd:\\CLG PROJECTS\\Ar Game\\.chrome-test-profile-parlor'

async function runParlorVerification() {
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
        if (text && (text.includes('CHAMBER') || text.includes('CORRECT') || text.includes('PARLOR'))) {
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

    async function captureScreenshot(filepath) {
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
    `)

    await new Promise((r) => setTimeout(r, 2000))

    // 3. Verify Room 1 remains untouched and intact
    console.log('\n--- 3. Verifying Room 1 (The Study & Library) remains untouched ---')
    const room1Check = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        const studyDoor = store.doors['door_study'];
        const parlorDoor = store.doors['door_parlor'];
        return {
          currentPuzzleIndex: store.currentPuzzleIndex,
          studyDoorLocked: studyDoor.isLocked,
          parlorDoorLocked: parlorDoor.isLocked,
          hasDiceController: typeof window.__DICE_CONTROLLER__ !== 'undefined',
          hasStudyBoard: typeof window.__STUDY_BOARD__ !== 'undefined',
        };
      })()
    `)
    console.log('  Room 1 State:', room1Check)
    assert.strictEqual(room1Check.studyDoorLocked, false, 'Room 1 study door must be unlocked')
    assert.strictEqual(room1Check.parlorDoorLocked, true, 'Parlor door must start locked until Study solved')
    assert.strictEqual(room1Check.hasDiceController, true, 'Room 1 dice controller must exist')
    assert.strictEqual(room1Check.hasStudyBoard, true, 'Room 1 study board must exist')

    // 4. Enter Music Parlor (Room 2)
    console.log('\n--- 4. Teleporting player into Room 2 (The Music Parlor) ---')
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        // Solve Room 1 and advance to Room 2
        store.puzzlesSolved[0] = true;
        store.currentPuzzleIndex = 1;
        store.unlockDoor('door_parlor');
        store.doors['door_parlor'].isOpen = true;
        store.setActiveRoom('parlor');
        store.activateRoomChallenge(1);
        // Position player at entrance looking into the parlor: [2.5, 1.65, 3.5]
        store.setPlayerPosition([2.5, 1.65, 3.5], -Math.PI / 2);
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(7.5, 1.5, 4.5);
        }
      })()
    `)

    await new Promise((r) => setTimeout(r, 1500))

    // Capture Entrance Screenshot
    await captureScreenshot('C:\\Users\\Pranav Unde\\.gemini\\antigravity-ide\\brain\\4e1565af-601f-4416-a208-c54d09f20001\\.tempmediaStorage\\parlor_entrance_view.png')

    // 5. Position player at the Card Table interaction position
    console.log('\n--- 5. Positioning player in front of the Victorian Card Table ---')
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        // Stand at [7.5, 1.65, 3.4] facing North (+Z) towards the question board at Z=5.96 and table at Z=4.5
        store.setPlayerPosition([7.5, 1.65, 3.4], Math.PI);
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(7.5, 1.65, 5.70);
        }
      })()
    `)

    await new Promise((r) => setTimeout(r, 1200))

    // 6. Inspect Card Controller & 52-Card Deck Integrity
    console.log('\n--- 6. Verifying 52-Card Deck and Controller Integrity ---')
    const deckCheck = await evaluate(`
      (() => {
        const ctrl = window.__CARD_CONTROLLER__;
        if (!ctrl) return { error: 'CardController missing' };
        const deck = ctrl.getDeck();
        const ids = new Set(deck.map(c => c.id));
        const suits = {};
        const ranks = {};
        let acesCount = 0;
        let heartsCount = 0;
        let faceCardsCount = 0;

        for (const c of deck) {
          suits[c.suit] = (suits[c.suit] || 0) + 1;
          ranks[c.rank] = (ranks[c.rank] || 0) + 1;
          if (c.isAce) acesCount++;
          if (c.isHeart) heartsCount++;
          if (c.isFaceCard) faceCardsCount++;
        }

        return {
          totalCards: deck.length,
          uniqueCards: ids.size,
          suits,
          ranksCount: Object.keys(ranks).length,
          acesCount,
          heartsCount,
          faceCardsCount,
          currentRound: ctrl.getCurrentRound(),
          revealedCardsCount: ctrl.getRevealedCards().length,
          drawnCardsCount: ctrl.getDrawnCards().length,
        };
      })()
    `)
    console.log('  52-Card Deck Verification:', deckCheck)
    assert.strictEqual(deckCheck.totalCards, 52, 'Deck must contain exactly 52 cards')
    assert.strictEqual(deckCheck.uniqueCards, 52, 'All 52 cards must be unique (no duplicates)')
    assert.strictEqual(deckCheck.acesCount, 4, 'Must have exactly 4 Aces')
    assert.strictEqual(deckCheck.heartsCount, 13, 'Must have exactly 13 Hearts')
    assert.strictEqual(deckCheck.faceCardsCount, 12, 'Must have exactly 12 Face Cards (J, Q, K across 4 suits)')
    assert.strictEqual(deckCheck.currentRound, 0, 'Must start at Round 0 (The Ace of Fate)')

    // 7. Inspect Parlor Question Board & Plaque Geometry
    console.log('\n--- 7. Inspecting Question Board and 2x2 Plaque Layout ---')
    const boardCheck = await evaluate(`
      (() => {
        const board = window.__PARLOR_BOARD__;
        if (!board) return { error: 'ParlorBoard missing' };
        const plaqueData = board.getPlaqueData();
        return {
          plaques: plaqueData,
        };
      })()
    `)
    console.log('  Plaque Data:', boardCheck)
    assert.strictEqual(boardCheck.plaques.length, 4, 'Question board must contain 4 answer plaques')

    // Check 2x2 layout: A & B are on top, C & D are on bottom
    const plaqueA = boardCheck.plaques[0]
    const plaqueB = boardCheck.plaques[1]
    const plaqueC = boardCheck.plaques[2]
    const plaqueD = boardCheck.plaques[3]

    assert.strictEqual(plaqueA.letter, 'A', 'Plaque 0 must be A')
    assert.strictEqual(plaqueB.letter, 'B', 'Plaque 1 must be B')
    assert.strictEqual(plaqueC.letter, 'C', 'Plaque 2 must be C')
    assert.strictEqual(plaqueD.letter, 'D', 'Plaque 3 must be D')

    // Y coordinate: A and B higher than C and D
    assert(plaqueA.worldPos[1] > plaqueC.worldPos[1], 'A must be above C')
    assert(plaqueB.worldPos[1] > plaqueD.worldPos[1], 'B must be above D')

    // Screen projection check: Plaque A must project to screen left of Plaque B
    const cam = new THREE.PerspectiveCamera(75, 1280 / 720, 0.1, 100)
    cam.position.set(7.5, 1.65, 3.4)
    cam.lookAt(7.5, 1.85, 5.70)
    cam.updateMatrixWorld()
    cam.updateProjectionMatrix()

    const pA = new THREE.Vector3(...plaqueA.worldPos).project(cam)
    const pB = new THREE.Vector3(...plaqueB.worldPos).project(cam)
    const pC = new THREE.Vector3(...plaqueC.worldPos).project(cam)
    const pD = new THREE.Vector3(...plaqueD.worldPos).project(cam)

    console.log('  Screen Projection Check:', {
      pA_x: pA.x.toFixed(3),
      pB_x: pB.x.toFixed(3),
      pC_x: pC.x.toFixed(3),
      pD_x: pD.x.toFixed(3),
      pA_y: pA.y.toFixed(3),
      pC_y: pC.y.toFixed(3),
    })

    assert(pA.x < pB.x, 'Plaque A must be on screen left of Plaque B')
    assert(pC.x < pD.x, 'Plaque C must be on screen left of Plaque D')
    assert(pA.y > pC.y, 'Plaque A must be on screen top of Plaque C')
    assert(pB.y > pD.y, 'Plaque B must be on screen top of Plaque D')

    // 8. Capture Table Playing Position Screenshot
    await captureScreenshot('C:\\Users\\Pranav Unde\\.gemini\\antigravity-ide\\brain\\4e1565af-601f-4416-a208-c54d09f20001\\.tempmediaStorage\\parlor_table_playing_view.png')

    // 9. Test Dealing and Revealing a Card
    console.log('\n--- 9. Testing Card Dealing & Flipping Interaction ---')
    await evaluate(`window.__CARD_CONTROLLER__.dealCard()`)
    await new Promise((r) => setTimeout(r, 700))

    const dealResult = await evaluate(`
      (() => {
        const ctrl = window.__CARD_CONTROLLER__;
        const revealed = ctrl.getRevealedCards();
        const deck = ctrl.getDeck();
        const drawn = ctrl.getDrawnCards();
        return {
          revealedCount: revealed.length,
          revealedCard: revealed[0],
          remainingDeckCount: deck.length,
          drawnCount: drawn.length,
        };
      })()
    `)
    console.log('  Deal Result:', dealResult)
    assert.strictEqual(dealResult.revealedCount, 1, 'Exactly 1 card must be revealed in Round 1')
    assert.strictEqual(dealResult.remainingDeckCount, 51, 'Deck count must be 51 after 1 draw')
    assert.strictEqual(dealResult.drawnCount, 1, 'Drawn count must be 1')
    assert(dealResult.revealedCard.rank, 'Revealed card must have valid rank')

    // Capture screenshot of revealed card on felt
    await evaluate(`window.__CAMERA_CONTROLS__ && window.__CAMERA_CONTROLS__.lookAt(7.5, 0.82, 4.5)`)
    await new Promise((r) => setTimeout(r, 200))
    await captureScreenshot('C:\\Users\\Pranav Unde\\.gemini\\antigravity-ide\\brain\\4e1565af-601f-4416-a208-c54d09f20001\\.tempmediaStorage\\parlor_card_revealed.png')

    // 10. Test Round 1: Wrong Answer Evaluation & Correct Answer
    console.log('\n--- 10. Testing Round 1 Answer Validation ---')
    // Try wrong answer 'A' ('1/52')
    await evaluate(`window.__CARD_CONTROLLER__.selectAnswer('A', '1/52')`)
    await new Promise((r) => setTimeout(r, 500))
    const wrongState = await evaluate(`window.__CARD_CONTROLLER__.getCurrentRound()`)
    assert.strictEqual(wrongState, 0, 'Must remain on Round 0 after incorrect answer')

    // Wait for incorrect feedback cooldown
    await new Promise((r) => setTimeout(r, 1200))

    // Select correct answer 'B' ('1/13')
    console.log('  Selecting correct answer B (1/13)...')
    await evaluate(`window.__CARD_CONTROLLER__.selectAnswer('B', '1/13')`)
    await new Promise((r) => setTimeout(r, 3200)) // Wait for explanation display and round advancement

    const r2State = await evaluate(`window.__CARD_CONTROLLER__.getCurrentRound()`)
    console.log('  Advanced to Round:', r2State)
    assert.strictEqual(r2State, 1, 'Must advance to Round 1 (The Blood-Red Heart)')

    // 11. Test Round 2: The Blood-Red Heart (Correct: C — 1/4)
    console.log('\n--- 11. Testing Round 2: The Blood-Red Heart ---')
    // Draw a card to demonstrate
    await evaluate(`window.__CARD_CONTROLLER__.dealCard()`)
    await new Promise((r) => setTimeout(r, 700))

    // Select correct answer 'C' ('1/4')
    console.log('  Selecting correct answer C (1/4)...')
    await evaluate(`window.__CARD_CONTROLLER__.selectAnswer('C', '1/4')`)
    await new Promise((r) => setTimeout(r, 3200))

    const r3State = await evaluate(`window.__CARD_CONTROLLER__.getCurrentRound()`)
    console.log('  Advanced to Round:', r3State)
    assert.strictEqual(r3State, 2, 'Must advance to Round 2 (The Face Behind the Mask)')

    // 12. Test Round 3: The Face Behind the Mask (Correct: B — 3/13)
    console.log('\n--- 12. Testing Round 3: The Face Behind the Mask ---')
    await evaluate(`window.__CARD_CONTROLLER__.dealCard()`)
    await new Promise((r) => setTimeout(r, 700))

    console.log('  Selecting correct answer B (3/13)...')
    await evaluate(`window.__CARD_CONTROLLER__.selectAnswer('B', '3/13')`)
    await new Promise((r) => setTimeout(r, 3200))

    const r4State = await evaluate(`window.__CARD_CONTROLLER__.getCurrentRound()`)
    console.log('  Advanced to Round:', r4State)
    assert.strictEqual(r4State, 3, 'Must advance to Round 3 (Final Challenge: Two Aces, One Fate)')

    // 13. Test Final Challenge: Two Aces, One Fate
    console.log('\n--- 13. Testing Final Challenge (Two-Card Draw Without Replacement) ---')
    // Trigger deal in Round 4 -> should draw 2 cards without replacement
    await evaluate(`window.__CARD_CONTROLLER__.dealCard()`)
    await new Promise((r) => setTimeout(r, 800))

    const twoCardDeal = await evaluate(`
      (() => {
        const ctrl = window.__CARD_CONTROLLER__;
        const revealed = ctrl.getRevealedCards();
        const deck = ctrl.getDeck();
        return {
          revealedCount: revealed.length,
          card1: revealed[0],
          card2: revealed[1],
          remainingDeckCount: deck.length,
        };
      })()
    `)
    console.log('  Two-Card Consecutive Draw:', twoCardDeal)
    assert.strictEqual(twoCardDeal.revealedCount, 2, 'Must reveal 2 cards in Round 4')
    assert.notStrictEqual(twoCardDeal.card1.id, twoCardDeal.card2.id, 'The 2 cards drawn without replacement must be distinct')
    assert.strictEqual(twoCardDeal.remainingDeckCount, 50, '50 cards must remain after drawing 2 without replacement')

    // Capture screenshot of the two revealed cards on table
    await evaluate(`window.__CAMERA_CONTROLS__ && window.__CAMERA_CONTROLS__.lookAt(7.5, 0.82, 4.5)`)
    await new Promise((r) => setTimeout(r, 200))
    await captureScreenshot('C:\\Users\\Pranav Unde\\.gemini\\antigravity-ide\\brain\\4e1565af-601f-4416-a208-c54d09f20001\\.tempmediaStorage\\parlor_two_cards_revealed.png')

    // 14. Answer Final Challenge (Correct: C — 1/221)
    console.log('\n--- 14. Selecting Final Challenge Answer C (1/221) ---')
    await evaluate(`window.__CARD_CONTROLLER__.selectAnswer('C', '1/221')`)
    await new Promise((r) => setTimeout(r, 3200))

    // 15. Verify Room 2 Completion & Door Unlock
    console.log('\n--- 15. Verifying Room 2 Completion and Dining Hall Door Unlock ---')
    const completionCheck = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        const diningDoor = store.doors['door_dining'];
        const isParlorCleared = store.puzzlesSolved[1];
        return {
          parlorSolved: isParlorCleared,
          diningDoorLocked: diningDoor.isLocked,
          currentPuzzleIndex: store.currentPuzzleIndex,
          gamePhase: store.gamePhase,
        };
      })()
    `)
    console.log('  Chamber Completion State:', completionCheck)
    assert.strictEqual(completionCheck.parlorSolved, true, 'Room 2 puzzle must be solved')
    assert.strictEqual(completionCheck.diningDoorLocked, false, 'Dining Hall door must be unlocked')
    assert.strictEqual(completionCheck.currentPuzzleIndex, 2, 'Current puzzle index must advance to 2 (Room 3)')

    // Capture Final Cleared Board Screenshot
    await evaluate(`window.__CAMERA_CONTROLS__ && window.__CAMERA_CONTROLS__.lookAt(7.5, 1.85, 5.70)`)
    await new Promise((r) => setTimeout(r, 200))
    await captureScreenshot('C:\\Users\\Pranav Unde\\.gemini\\antigravity-ide\\brain\\4e1565af-601f-4416-a208-c54d09f20001\\.tempmediaStorage\\parlor_chamber_cleared.png')

    // 16. Verify Untimed Status
    console.log('\n--- 16. Verifying Untimed Status ---')
    const untimedCheck = await evaluate(`
      (() => {
        const hudTimer = document.querySelector('#hud-timer');
        const store = window.__GAME_STORE__.getState();
        return {
          hasHudTimer: hudTimer !== null,
          totalEscapeTime: store.totalEscapeTime,
          penaltyActive: store.penaltyActive,
        };
      })()
    `)
    console.log('  Untimed Check:', untimedCheck)
    assert.strictEqual(untimedCheck.hasHudTimer, false, 'HUD timer must remain absent')
    assert.strictEqual(untimedCheck.penaltyActive, false, 'No penalties should be active')

    console.log('\n========================================')
    console.log('✓ ALL 13 ACCEPTANCE TESTS PASSED!')
    console.log('========================================')
  } finally {
    try {
      chrome.kill()
    } catch {}
  }
}

runParlorVerification().catch((err) => {
  console.error('\n❌ Verification Failed:', err)
  process.exit(1)
})
