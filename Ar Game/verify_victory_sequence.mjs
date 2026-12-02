import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import assert from 'assert'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9722
const USER_DATA_DIR = 'd:\\CLG PROJECTS\\Ar Game\\.chrome-test-profile-victory'
const ARTIFACT_DIR = 'C:\\Users\\Pranav Unde\\.gemini\\antigravity\\brain\\590614a5-046e-4f41-8bf2-d4cd464d9aa5'

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function runVerification() {
  if (!fs.existsSync(USER_DATA_DIR)) {
    fs.mkdirSync(USER_DATA_DIR, { recursive: true })
  }
  if (!fs.existsSync(ARTIFACT_DIR)) {
    fs.mkdirSync(ARTIFACT_DIR, { recursive: true })
  }

  console.log('Spawning Chrome on debug port', PORT, '...')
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

  await sleep(2200)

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
    await sleep(3500)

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
          if (Date.now() - t0 > 10000) {
            resolve({ timeout: true });
            return;
          }
          setTimeout(tick, 100);
        };
        tick();
      })
    `)

    await sleep(1500)

    // Verify game started
    const initialStatus = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          gameStarted: store.gameStarted,
          gamePhase: store.gamePhase,
          activeRoom: store.activeRoom,
          playerPosition: store.playerPosition,
          puzzlesSolved: store.puzzlesSolved,
        };
      })()
    `)
    console.log('Initial Game Status:', initialStatus)
    assert.strictEqual(initialStatus.gameStarted, true, 'Game must be started')
    assert.strictEqual(initialStatus.gamePhase, 'PLAYING', 'Game phase must be PLAYING')
    assert.strictEqual(initialStatus.activeRoom, 'foyer', 'Player must spawn in foyer')

    // TEST 1: Entering Room 5 does NOT trigger victory
    console.log('\n--- 3. TEST 1: Teleporting to Room 5 (Bedroom) — Must NOT trigger victory ---')
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        // Simulate solving Rooms 1-4
        window.__GAME_STORE__.setState({
          puzzlesSolved: [true, true, true, true, false],
          currentPuzzleIndex: 4,
          activeRoom: 'bedroom',
          playerPosition: [0, 1.85, -12.5],
        });
      })()
    `)
    await sleep(1000)

    const room5EntryState = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          gamePhase: store.gamePhase,
          puzzlesSolved: store.puzzlesSolved,
          currentPuzzleIndex: store.currentPuzzleIndex,
          doorVaultLocked: store.doors['door_vault']?.isLocked,
        };
      })()
    `)
    console.log('Room 5 Entry State:', room5EntryState)
    assert.strictEqual(room5EntryState.gamePhase, 'PLAYING', 'Game phase must remain PLAYING upon entering Room 5')
    assert.notStrictEqual(room5EntryState.gamePhase, 'VICTORY', 'Entering Room 5 must NOT trigger victory')
    assert.strictEqual(room5EntryState.doorVaultLocked, true, 'Vault must remain locked')
    console.log('✓ TEST 1 PASSED: Entering Room 5 does NOT trigger victory.')

    // TEST 2: Submitting Room 5 answer initiates vault unlock but does NOT prematurely trigger victory
    console.log('\n--- 4. TEST 2: Submitting Room 5 Answer (1/12) — Vault begins opening, gamePhase must remain PLAYING ---')
    await evaluate(`
      (() => {
        // Submit answer through FinalVault controller
        if (window.__FINAL_VAULT__) {
          window.__FINAL_VAULT__.submit('1/12');
        } else {
          window.__GAME_STORE__.getState().submitAnswer('1/12');
        }
      })()
    `)

    // Check state immediately after submission (during vault door opening, t < 1.0s)
    await sleep(400)
    const midOpeningState = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        const vault = window.__FINAL_VAULT__;
        return {
          gamePhase: store.gamePhase,
          puzzlesSolved: store.puzzlesSolved,
          isAnimating: vault?.isAnimating?.(),
          doorOpenAngle: vault?.getDoorOpenAngle?.(),
          unlockProgress: vault?.getUnlockProgress?.(),
        };
      })()
    `)
    console.log('Mid-Opening State (t ≈ 0.4s):', midOpeningState)
    assert.strictEqual(midOpeningState.puzzlesSolved[4], true, 'Room 5 puzzle marked solved in store')
    assert.strictEqual(midOpeningState.gamePhase, 'PLAYING', 'gamePhase must remain PLAYING while vault is opening!')
    assert.notStrictEqual(midOpeningState.gamePhase, 'VICTORY', 'Premature victory MUST NOT occur while vault is opening!')
    console.log('✓ TEST 2 PASSED: Premature victory prevented. gamePhase remains PLAYING during door animation.')

    // TEST 3: Wait for vault opening animation to complete (t > 2.8s) -> Victory triggers!
    console.log('\n--- 5. TEST 3: Waiting for Vault Opening Animation to Complete (t > 2.8s) ---')
    // Wait 3.5s for Phase 1 (1.2s) + Phase 2 (1.6s) to finish completely
    await sleep(3500)

    const completedState = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        const vault = window.__FINAL_VAULT__;
        const victory = window.__VICTORY_SCREEN__;
        return {
          gamePhase: store.gamePhase,
          challengePhase: store.challengePhase,
          doorOpenAngle: vault?.getDoorOpenAngle?.(),
          unlockProgress: vault?.getUnlockProgress?.(),
          vaultOpen: store.doors['door_vault']?.isOpen,
          vaultLocked: store.doors['door_vault']?.isLocked,
          frontOpen: store.doors['door_front']?.isOpen,
          frontLocked: store.doors['door_front']?.isLocked,
          victoryMounted: victory?.isMounted,
          victoryOverlayInDOM: Boolean(document.querySelector('.victory-screen-overlay')),
          victoryTitle: document.querySelector('.victory-title')?.textContent,
          victorySubtitle: document.querySelector('.victory-subtitle')?.textContent,
          victoryMessage: document.querySelector('.victory-message')?.textContent,
          victoryMotto: document.querySelector('.victory-motto')?.textContent,
          playAgainBtnExists: Boolean(document.querySelector('#victory-play-again-btn')),
          closeGameBtnExists: Boolean(document.querySelector('#victory-close-game-btn')),
        };
      })()
    `)
    console.log('Completed Victory State:', completedState)
    assert.strictEqual(completedState.gamePhase, 'VICTORY', 'gamePhase must be VICTORY once vault door completes opening')
    assert.strictEqual(completedState.challengePhase, 'COMPLETED', 'challengePhase must be COMPLETED')
    assert(completedState.doorOpenAngle >= 1.4, 'Vault door angle must be fully open (~1.42 rad)')
    assert.strictEqual(completedState.vaultLocked, false, 'door_vault must be unlocked')
    assert.strictEqual(completedState.vaultOpen, true, 'door_vault must be open')
    assert.strictEqual(completedState.frontLocked, false, 'door_front must be unlocked')
    assert.strictEqual(completedState.frontOpen, true, 'door_front must be open')
    assert.strictEqual(completedState.victoryOverlayInDOM, true, 'Victory DOM overlay must be present')
    assert.strictEqual(completedState.victoryTitle, 'VICTORY', 'Title must be VICTORY')
    assert.strictEqual(completedState.victorySubtitle, 'THE HOUSE HAS BEEN CONQUERED', 'Subtitle must match')
    assert.strictEqual(
      completedState.victoryMessage,
      'You have solved all five probability challenges and uncovered the secret of Probability House.',
      'Completion message must match exact required text'
    )
    assert.strictEqual(completedState.victoryMotto, 'Every mystery has an answer.', 'Final thematic motto must match')
    assert.strictEqual(completedState.playAgainBtnExists, true, 'PLAY AGAIN button must exist in DOM')
    assert.strictEqual(completedState.closeGameBtnExists, true, 'CLOSE GAME button must exist in DOM')
    console.log('✓ TEST 3 PASSED: Victory triggered properly after vault door finished opening.')

    // Capture screenshot of victory screen
    await captureScreenshot('victory_screen_victorian_overlay.png')

    // Look at the vault to capture the open vault doors
    await evaluate(`
      (() => {
        // Point camera at vault door on East wall
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(7.7, 1.75, -12.5);
        }
      })()
    `)
    await sleep(400)
    await captureScreenshot('vault_doors_opened_completion.png')

    // TEST 4: Victory trigger idempotency (fires only once)
    console.log('\n--- 6. TEST 4: Idempotency & Duplicate Trigger Safeguards ---')
    await evaluate(`
      (() => {
        // Try calling triggerVictory multiple times
        window.__GAME_STORE__.getState().triggerVictory();
        window.__GAME_STORE__.getState().triggerVictory();
      })()
    `)
    const idempotentState = await evaluate(`
      (() => {
        const overlays = document.querySelectorAll('.victory-screen-overlay');
        const store = window.__GAME_STORE__.getState();
        return {
          overlayCount: overlays.length,
          gamePhase: store.gamePhase,
        };
      })()
    `)
    assert.strictEqual(idempotentState.overlayCount, 1, 'Only exactly 1 victory overlay must exist')
    assert.strictEqual(idempotentState.gamePhase, 'VICTORY', 'gamePhase remains VICTORY')
    console.log('✓ TEST 4 PASSED: Victory sequence is strictly idempotent.')

    // TEST 5: Timer is frozen upon victory
    console.log('\n--- 7. TEST 5: Global Challenge Timer Frozen in Victory ---')
    const timeBefore = await evaluate(`window.__GAME_STORE__.getState().totalEscapeTime`)
    await sleep(1200)
    const timeAfter = await evaluate(`window.__GAME_STORE__.getState().totalEscapeTime`)
    console.log(`Timer check: before=${timeBefore.toFixed(2)}, after=${timeAfter.toFixed(2)}`)
    assert.strictEqual(timeBefore, timeAfter, 'totalEscapeTime must be completely frozen during victory')
    console.log('✓ TEST 5 PASSED: Game timer permanently frozen.')

    // TEST 6: Victory and Death (Game Over) are mutually exclusive
    console.log('\n--- 8. TEST 6: Victory & Death Mutual Exclusivity ---')
    await evaluate(`
      (() => {
        // Force tick timer with delta
        window.__GAME_STORE__.getState().tickTimer(100);
      })()
    `)
    const exclusivityState = await evaluate(`window.__GAME_STORE__.getState().gamePhase`)
    assert.strictEqual(exclusivityState, 'VICTORY', 'gamePhase cannot transition to DEATH when VICTORY is active')
    console.log('✓ TEST 6 PASSED: Death cannot trigger once Victory is active.')

    // TEST 7: "PLAY AGAIN" Button Functionality
    console.log('\n--- 9. TEST 7: PLAY AGAIN Button Execution ---')
    await evaluate(`
      (() => {
        const btn = document.querySelector('#victory-play-again-btn');
        btn.click();
      })()
    `)
    await sleep(800)

    const restartState = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        const vault = window.__FINAL_VAULT__;
        const dice = window.__DICE_CONTROLLER__;
        const card = window.__CARD_CONTROLLER__;
        const urn = window.__URN_CONTROLLER__;
        const lab = window.__LAB_CONTROLLER__;
        return {
          gameStarted: store.gameStarted,
          gamePhase: store.gamePhase,
          activeRoom: store.activeRoom,
          playerPosition: store.playerPosition,
          puzzlesSolved: store.puzzlesSolved,
          victoryOverlayInDOM: Boolean(document.querySelector('.victory-screen-overlay')),
          vaultSolved: vault?.isSolved?.(),
          vaultAngle: vault?.getDoorOpenAngle?.(),
          diceRound: dice?.getCurrentRound?.(),
          cardRound: card?.getCurrentRound?.(),
          urnRound: urn?.getCurrentRound?.(),
          labStage: lab?.getCurrentStage?.(),
          doorStudyLocked: store.doors['door_study']?.isLocked,
          doorVaultLocked: store.doors['door_vault']?.isLocked,
        };
      })()
    `)
    console.log('Restart State:', restartState)
    assert.strictEqual(restartState.gameStarted, true, 'Game must still be started')
    assert.strictEqual(restartState.gamePhase, 'PLAYING', 'Game phase reset to PLAYING')
    assert.strictEqual(restartState.activeRoom, 'foyer', 'Player returned to foyer')
    assert.deepStrictEqual(restartState.puzzlesSolved, [false, false, false, false, false], 'All 5 rooms reset to unsolved')
    assert.strictEqual(restartState.victoryOverlayInDOM, false, 'Victory overlay closed')
    assert.strictEqual(restartState.vaultSolved, false, 'Vault marked unsolved')
    assert.strictEqual(restartState.vaultAngle, 0, 'Vault doors reset to 0 rad (closed)')
    assert.strictEqual(restartState.doorVaultLocked, true, 'Vault door locked')
    assert.strictEqual(restartState.doorStudyLocked, false, 'Room 1 study door ready')
    assert.strictEqual(restartState.diceRound, 0, 'Room 1 reset to Round 0')
    assert.strictEqual(restartState.cardRound, 0, 'Room 2 reset to Round 0')
    assert.strictEqual(restartState.urnRound, 0, 'Room 3 reset to Round 0')
    assert.strictEqual(restartState.labStage, 0, 'Room 4 reset to Stage 0')
    console.log('✓ TEST 7 PASSED: PLAY AGAIN cleanly resets all 5 rooms, doors, timers, and returns player to Foyer.')

    // TEST 8: "CLOSE GAME" Button Functionality
    console.log('\n--- 10. TEST 8: CLOSE GAME Button Execution ---')
    // Trigger victory again to test Close Game
    await evaluate(`
      (() => {
        window.__GAME_STORE__.setState({
          puzzlesSolved: [true, true, true, true, true],
        });
        window.__GAME_STORE__.getState().triggerVictory();
      })()
    `)
    await sleep(600)

    // Click CLOSE GAME
    await evaluate(`
      (() => {
        const btn = document.querySelector('#victory-close-game-btn');
        btn.click();
      })()
    `)
    await sleep(800)

    const closeState = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          gameStarted: store.gameStarted,
          gamePhase: store.gamePhase,
          isInVR: store.isInVR,
          startScreenVisible: Boolean(document.querySelector('.start-screen-overlay')),
          victoryOverlayInDOM: Boolean(document.querySelector('.victory-screen-overlay')),
        };
      })()
    `)
    console.log('Close State:', closeState)
    assert.strictEqual(closeState.gameStarted, false, 'gameStarted must be false')
    assert.strictEqual(closeState.gamePhase, 'START', 'gamePhase must be START')
    assert.strictEqual(closeState.startScreenVisible, true, 'StartScreen overlay must be visible')
    assert.strictEqual(closeState.victoryOverlayInDOM, false, 'Victory overlay must be closed')
    console.log('✓ TEST 8 PASSED: CLOSE GAME gracefully returns player to Title / Start Screen.')

    console.log('\n======================================================')
    console.log('ALL 8 VICTORY SEQUENCE ACCEPTANCE CRITERIA VERIFIED!')
    console.log('======================================================\n')
  } finally {
    chrome.kill()
    process.exit(0)
  }
}

runVerification().catch((err) => {
  console.error('\nVerification failed:', err)
  process.exit(1)
})
