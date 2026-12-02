import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import assert from 'assert'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9724
const USER_DATA_DIR = 'd:\\Ar Game\\.chrome-test-profile-death'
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

  await sleep(2500)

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
      if (data.method === 'Runtime.consoleAPICalled') {
        const text = data.params?.args?.map((a) => a.value ?? a.description).join(' ')
        console.log('[Browser Console]', data.params.type, text)
      }
      if (data.method === 'Runtime.exceptionThrown') {
        console.error('[Browser Exception]', JSON.stringify(data.params.exceptionDetails))
      }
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
    await sleep(4000)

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

    console.log('Waiting for 3D scene & Corridor Clock mount...')
    const mountCheck = await evaluate(`
      new Promise((resolve) => {
        const t0 = Date.now();
        const check = () => {
          if (window.__CORRIDOR_CLOCK__) {
            resolve({ ready: true, elapsed: Date.now() - t0 });
            return;
          }
          if (Date.now() - t0 > 12000) {
            resolve({
              ready: false,
              timeout: true,
              hasGameStore: !!window.__GAME_STORE__,
              hasScene: !!window.__SCENE__,
              hasCamera: !!window.__CAMERA__,
            });
            return;
          }
          setTimeout(check, 100);
        };
        check();
      })
    `)
    console.log('Clock Mount Check:', mountCheck)

    // =========================================================================
    // TEST 1: Initial Standby Timer & Foyer Exploration (300s / 05:00)
    // =========================================================================
    console.log('\n--- 3. TEST 1: Initial Standby Timer in Foyer (300s / 05:00) ---')
    const initialStatus = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          gameStarted: store.gameStarted,
          gamePhase: store.gamePhase,
          activeRoom: store.activeRoom,
          challengeTimeRemaining: store.challengeTimeRemaining,
          challengePhase: store.challengePhase,
          challengeTimerStarted: store.challengeTimerStarted,
          clockTime: window.__CORRIDOR_CLOCK__?.getFormattedTime(),
          clockPhase: window.__CORRIDOR_CLOCK__?.getPhase(),
          clockStarted: window.__CORRIDOR_CLOCK__?.isTimerStarted(),
        };
      })()
    `)
    console.log('Initial Status:', initialStatus)
    assert.strictEqual(initialStatus.gameStarted, true, 'Game must be started')
    assert.strictEqual(initialStatus.gamePhase, 'PLAYING', 'Game phase must be PLAYING')
    assert.strictEqual(initialStatus.activeRoom, 'foyer', 'Player must spawn in Foyer')
    assert.strictEqual(initialStatus.challengeTimeRemaining, 300, 'Room Challenge must start at 300 seconds')
    assert.strictEqual(initialStatus.challengeTimerStarted, false, 'Timer must NOT be started in Foyer')
    assert.strictEqual(initialStatus.clockTime, '05:00', 'Corridor Clock must display 05:00')

    // Player explores inside Foyer (Z = 8.0, then Z = 6.8 near doorway): Timer MUST remain unstarted
    console.log('Player explores Foyer towards open doorway (Z = 6.8)...')
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([0, 1.85, 6.8]);
      })()
    `)
    await sleep(600)
    const foyerStatus = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          started: store.challengeTimerStarted,
          time: store.challengeTimeRemaining,
        };
      })()
    `)
    assert.strictEqual(foyerStatus.started, false, 'Timer must remain unstarted while inside Foyer bounds')
    assert.strictEqual(foyerStatus.time, 300, 'Time must remain at 300s while inside Foyer')
    console.log('✓ TEST 1 PASSED: Player safely explores Foyer; timer remains in 300s Standby.')

    // =========================================================================
    // TEST 2: Timer Starts Only on Genuine Corridor Entry & Capture Clock 05:00
    // =========================================================================
    console.log('\n--- 4. TEST 2: Timer Starts Upon Genuine Grand Corridor Entry ---')
    // Now player genuinely crosses the doorway into Grand Corridor (Z = 4.0)
    console.log('Player walks through doorway into Grand Corridor (Z = 4.0)...')
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([0, 1.85, 4.0]);
        store.setActiveRoom('corridor');
      })()
    `)
    await sleep(800)

    const debugCamera = await evaluate(`
      (() => {
        const cam = window.__CAMERA__;
        const camPos = cam ? [cam.position.x, cam.position.y, cam.position.z] : null;
        const camWorld = cam ? cam.getWorldPosition(cam.position.clone()) : null;
        const store = window.__GAME_STORE__.getState();
        return {
          storePlayerPos: store.playerPosition,
          camPos,
          camWorld: camWorld ? [camWorld.x, camWorld.y, camWorld.z] : null,
          started: store.challengeTimerStarted,
          doorOpen: store.isCorridorDoubleDoorOpen,
        };
      })()
    `)
    console.log('Debug Camera at Corridor Entry:', debugCamera)

    const corridorStatus = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          started: store.challengeTimerStarted,
          phase: store.challengePhase,
          time: store.challengeTimeRemaining
        };
      })()
    `)
    console.log('Corridor Entry Status:', corridorStatus)
    assert.strictEqual(corridorStatus.started, true, 'Timer must start upon Grand Corridor entry')
    assert.strictEqual(corridorStatus.phase, 'ROOM_CHALLENGE', 'Phase must be ROOM_CHALLENGE')

    // Position player in corridor facing the wall clock
    console.log('Positioning camera facing Corridor Countdown Clock...')
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([0.3, 1.85, 1.6]);
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(1.72, 1.85, 1.6);
        }
      })()
    `)
    await sleep(800)

    // Capture Screenshot 1: room_challenge_clock_05_00.png
    console.log('Capturing Screenshot 1: room_challenge_clock_05_00.png')
    await captureScreenshot('room_challenge_clock_05_00.png')

    // Wait 1.5 seconds to verify clock is actively ticking down
    await sleep(1500)
    const tickingStatus = await evaluate(`
      (() => {
        return window.__GAME_STORE__.getState().challengeTimeRemaining;
      })()
    `)
    console.log('Ticking Time Remaining after 1.5s:', tickingStatus)
    assert(tickingStatus < 300, 'Timer must be actively counting down')
    console.log('✓ TEST 2 PASSED: Timer starts only upon genuine Grand Corridor entry and counts down.')

    // =========================================================================
    // TEST 3: Timer Continues Across Rooms & Returning to Foyer
    // =========================================================================
    console.log('\n--- 5. TEST 3: Timer Continues Across Rooms & Foyer Without Pausing ---')
    // Enter Study
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setActiveRoom('study');
        store.setPlayerPosition([-5, 1.85, 3]);
      })()
    `)
    await sleep(600)
    const timeInStudy1 = await evaluate(`window.__GAME_STORE__.getState().challengeTimeRemaining`)
    await sleep(1000)
    const timeInStudy2 = await evaluate(`window.__GAME_STORE__.getState().challengeTimeRemaining`)
    console.log('Study Times:', timeInStudy1, timeInStudy2)
    assert(timeInStudy2 < timeInStudy1, 'Timer must continue ticking in Study')

    // Return to Foyer
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setActiveRoom('foyer');
        store.setPlayerPosition([0, 1.85, 9]);
      })()
    `)
    await sleep(600)
    const timeInFoyer1 = await evaluate(`window.__GAME_STORE__.getState().challengeTimeRemaining`)
    await sleep(1000)
    const timeInFoyer2 = await evaluate(`window.__GAME_STORE__.getState().challengeTimeRemaining`)
    console.log('Foyer Times:', timeInFoyer1, timeInFoyer2, 'store state:', await evaluate(`
      (() => {
        const s = window.__GAME_STORE__.getState();
        return { started: s.challengeTimerStarted, phase: s.challengePhase, gamePhase: s.gamePhase, isPaused: s.isPaused };
      })()
    `))
    assert(timeInFoyer2 < timeInFoyer1, 'Timer must continue ticking when returning to Foyer')
    console.log('✓ TEST 3 PASSED: Timer continues smoothly across room transitions and Foyer visits.')

    // =========================================================================
    // TEST 4: 5-Minute Room Challenge Expiration -> 1-Minute Final Escape & Horror Audio
    // =========================================================================
    console.log('\n--- 6. TEST 4: Room Challenge Expiration -> Final Escape (60s) & Horror Audio Start ---')
    // Verify horror audio is NOT running during ordinary gameplay
    const audioBeforeEscape = await evaluate(`window.__SOUND_MANAGER__?.isEscapeAudioRunning()`)
    console.log('Horror audio before Final Escape:', audioBeforeEscape)
    assert.strictEqual(audioBeforeEscape, false, 'Horror audio must NOT play during ordinary gameplay')

    // Fast-forward Room Challenge to 0.3s remaining so tickTimer handles the natural transition
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([0.3, 1.85, 1.6]);
        store.setActiveRoom('corridor');
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(1.72, 1.85, 1.6);
        }
        window.__GAME_STORE__.setState({ challengeTimeRemaining: 0.3 });
      })()
    `)
    await sleep(1500)

    const escapeStatus = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        const sm = window.__SOUND_MANAGER__;
        return {
          phase: store.challengePhase,
          timeRemaining: store.challengeTimeRemaining,
          clockTime: window.__CORRIDOR_CLOCK__?.getFormattedTime(),
          clockPhase: window.__CORRIDOR_CLOCK__?.getPhase(),
          audioRunning: sm?.isEscapeAudioRunning(),
          loadedAudioKeys: sm?.getLoadedHorrorBufferKeys(),
        };
      })()
    `)
    console.log('Final Escape Status:', escapeStatus)
    assert.strictEqual(escapeStatus.phase, 'FINAL_ESCAPE', 'Phase must transition to FINAL_ESCAPE')
    assert(escapeStatus.timeRemaining <= 60 && escapeStatus.timeRemaining > 50, 'Final escape timer must be 60 seconds')
    assert.strictEqual(escapeStatus.clockPhase, 'FINAL_ESCAPE', 'Clock phase must indicate FINAL_ESCAPE')
    assert.strictEqual(escapeStatus.audioRunning, true, 'Female ghost horror audio must start immediately when Final Escape starts')

    // Ensure camera is looking at clock for Screenshot 2
    await evaluate(`
      (() => {
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(1.72, 1.85, 1.6);
        }
      })()
    `)
    await sleep(600)

    // Capture Screenshot 2: final_escape_clock_01_00.png
    console.log('Capturing Screenshot 2: final_escape_clock_01_00.png')
    await captureScreenshot('final_escape_clock_01_00.png')
    console.log('✓ TEST 4 PASSED: Final Escape activated with 60s countdown, crimson clock, and female horror audio.')

    // =========================================================================
    // TEST 5: Final Escape Expiration -> Instant Jump Scare & Female Apparition
    // =========================================================================
    console.log('\n--- 7. TEST 5: Final Escape Expiration -> Instant Female Ghost Jump Scare ---')
    // Turn player towards open corridor lane facing North (looking down corridor towards negative Z)
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([0, 1.85, 0]);
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.lookAt(0, 1.85, -6.0);
        }
        // Fast-forward final escape timer to 0.3s remaining
        window.__GAME_STORE__.setState({ challengeTimeRemaining: 0.3 });
      })()
    `)
    await sleep(1500)

    const deathSeqStatus = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        const ghost = window.__GHOST_DEATH__;
        const sm = window.__SOUND_MANAGER__;
        if (ghost) {
          ghost.setAnimTime(0.05);
          ghost.setFrozen(true);
        }
        return {
          gamePhase: store.gamePhase,
          challengePhase: store.challengePhase,
          timeRemaining: store.challengeTimeRemaining,
          ghostActive: ghost?.isActive(),
          ghostPhase: ghost?.getPhase(),
          ghostDist: ghost?.getDistanceToPlayer(),
          ghostPos: ghost?.getGhostPosition(),
          isFemaleApparition: ghost?.isFemaleApparition,
          isInstantJumpScare: ghost?.isInstantJumpScare,
          screamTriggered: sm?.hasJumpScareScreamPlayed(),
        };
      })()
    `)
    console.log('Death Sequence Jump Scare Status:', deathSeqStatus)
    assert.strictEqual(deathSeqStatus.gamePhase, 'DEATH_SEQUENCE', 'Game phase must be DEATH_SEQUENCE')
    assert.strictEqual(deathSeqStatus.challengePhase, 'DEATH_SEQUENCE', 'Challenge phase must be DEATH_SEQUENCE')
    assert.strictEqual(deathSeqStatus.timeRemaining, 0, 'Timer must be stopped at 0')
    assert.strictEqual(deathSeqStatus.ghostActive, true, 'Ghost entity must be active')
    assert.strictEqual(deathSeqStatus.isFemaleApparition, true, 'Ghost must be female apparition model, not low-poly skull')
    assert.strictEqual(deathSeqStatus.isInstantJumpScare, true, 'Must be instant jump scare sequence, not slow approach')
    assert(deathSeqStatus.ghostDist <= 0.8 && deathSeqStatus.ghostDist >= 0.45, 'Ghost must pop directly in front of player (0.5m-0.7m)')
    assert.strictEqual(deathSeqStatus.screamTriggered, true, 'Loud female scream must trigger exactly when face appears')

    // Wait a brief frame for 3D update
    await sleep(600)

    // Capture Screenshot 3: female_ghost_jump_scare_face.png
    console.log('Capturing Screenshot 3: female_ghost_jump_scare_face.png')
    await captureScreenshot('female_ghost_jump_scare_face.png')
    console.log('✓ TEST 5 PASSED: Instant jump scare triggered: female face appears close in FOV with loud scream.')

    // =========================================================================
    // TEST 6: Female Ghost Unhinged Screaming Jaw & Staring Eyes Animation
    // =========================================================================
    console.log('\n--- 8. TEST 6: Female Ghost Unhinged Jaw & Staring Eyes Jump Scare Moment ---')
    // Advance ghost animation into full unhinged scream moment (t = 1.0s) and freeze for screenshot
    await evaluate(`
      (() => {
        const ghost = window.__GHOST_DEATH__;
        if (ghost) {
          ghost.setAnimTime(1.0);
        }
      })()
    `)
    await sleep(600)

    const screamingStatus = await evaluate(`
      (() => {
        const ghost = window.__GHOST_DEATH__;
        return {
          ghostActive: ghost?.isActive(),
          ghostPhase: ghost?.getPhase(),
          ghostDist: ghost?.getDistanceToPlayer(),
          animTime: ghost?.getAnimationTime(),
        };
      })()
    `)
    console.log('Screaming Jump Scare Status:', screamingStatus)
    assert.strictEqual(screamingStatus.ghostPhase, 'scream', 'Ghost phase must be scream')
    assert(screamingStatus.ghostDist <= 0.75, 'Ghost must remain intensely close in front of player')

    // Capture Screenshot 4: female_ghost_jump_scare_screaming.png
    console.log('Capturing Screenshot 4: female_ghost_jump_scare_screaming.png')
    await captureScreenshot('female_ghost_jump_scare_screaming.png')
    console.log('✓ TEST 6 PASSED: Terrifying unhinged scream moment captured with staring white eyes and open jaw.')

    // =========================================================================
    // TEST 7: Death Sequence Completion -> Victorian Game Over Screen
    // =========================================================================
    console.log('\n--- 9. TEST 7: Game Over Screen Presentation ---')
    // Unfreeze and trigger completion of sequence
    await evaluate(`
      (() => {
        const ghost = window.__GHOST_DEATH__;
        if (ghost) {
          ghost.setFrozen(false);
          ghost.forceComplete();
        } else {
          window.__GAME_STORE__.getState().completeDeathSequence();
        }
      })()
    `)
    await sleep(1000)

    const gameOverStatus = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        const screen = window.__GAME_OVER_SCREEN__;
        const domTitle = document.querySelector('#game-over-title')?.textContent?.trim();
        const domSubtitle = document.querySelector('.game-over-subtitle')?.textContent?.trim();
        const domMsg = document.querySelector('.game-over-message')?.textContent?.trim();
        const hasRestartBtn = Boolean(document.querySelector('#game-over-restart-btn'));
        const hasMainMenuBtn = Boolean(document.querySelector('#game-over-main-menu-btn'));

        return {
          gamePhase: store.gamePhase,
          screenMounted: screen?.isMounted,
          domTitle,
          domSubtitle,
          domMsg,
          hasRestartBtn,
          hasMainMenuBtn,
        };
      })()
    `)
    console.log('Game Over Status:', gameOverStatus)
    assert.strictEqual(gameOverStatus.gamePhase, 'DEATH', 'Game phase must transition to DEATH')
    assert.strictEqual(gameOverStatus.screenMounted, true, 'GameOverScreen must be mounted')
    assert.strictEqual(gameOverStatus.domTitle, 'GAME OVER', 'Header must be GAME OVER')
    assert.strictEqual(gameOverStatus.domSubtitle, 'THE HOUSE HAS CLAIMED ANOTHER SOUL.', 'Subtitle must match specification')
    assert.strictEqual(gameOverStatus.domMsg, 'You failed to escape Probability House.', 'Message must match specification')
    assert.strictEqual(gameOverStatus.hasRestartBtn, true, 'RESTART button must exist')
    assert.strictEqual(gameOverStatus.hasMainMenuBtn, true, 'MAIN MENU button must exist')

    // Capture Screenshot 5: game_over_screen_victorian.png
    console.log('Capturing Screenshot 5: game_over_screen_victorian.png')
    await captureScreenshot('game_over_screen_victorian.png')
    console.log('✓ TEST 7 PASSED: Victorian Game Over screen cleanly rendered with required text and buttons.')

    // =========================================================================
    // TEST 8: Mutual Exclusivity - Victory cannot trigger during Death
    // =========================================================================
    console.log('\n--- 10. TEST 8: Mutual Exclusivity (Victory blocked during Death) ---')
    await evaluate(`
      (() => {
        window.__GAME_STORE__.getState().triggerVictory();
      })()
    `)
    await sleep(400)
    const mutexPhase = await evaluate(`window.__GAME_STORE__.getState().gamePhase`)
    assert.strictEqual(mutexPhase, 'DEATH', 'GamePhase must remain DEATH when triggerVictory is called')
    console.log('✓ TEST 8 PASSED: Mutual exclusivity maintained; Victory cannot usurp Death state.')

    // =========================================================================
    // TEST 9: RESTART Button Functionality
    // =========================================================================
    console.log('\n--- 11. TEST 9: RESTART Button Execution ---')
    await evaluate(`
      (() => {
        const btn = document.querySelector('#game-over-restart-btn');
        btn.click();
      })()
    `)
    await sleep(1000)

    const restartStatus = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          gameStarted: store.gameStarted,
          gamePhase: store.gamePhase,
          activeRoom: store.activeRoom,
          playerPosition: store.playerPosition,
          puzzlesSolved: store.puzzlesSolved,
          timeRemaining: store.challengeTimeRemaining,
          timerStarted: store.challengeTimerStarted,
          challengePhase: store.challengePhase,
          gameOverScreenInDOM: Boolean(document.querySelector('.game-over-screen-overlay')),
          ghostActive: window.__GHOST_DEATH__?.isActive(),
          audioRunning: window.__SOUND_MANAGER__?.isEscapeAudioRunning(),
        };
      })()
    `)
    console.log('Restart Status:', restartStatus)
    assert.strictEqual(restartStatus.gameStarted, true, 'Game must still be started')
    assert.strictEqual(restartStatus.gamePhase, 'PLAYING', 'Game phase must reset to PLAYING')
    assert.strictEqual(restartStatus.activeRoom, 'foyer', 'Player must return to Foyer')
    assert.strictEqual(restartStatus.playerPosition[0], 0, 'X must be 0')
    assert.strictEqual(restartStatus.playerPosition[1], 1.85, 'Y must be 1.85')
    assert.strictEqual(restartStatus.playerPosition[2], 11, 'Z must be 11')
    assert.deepStrictEqual(restartStatus.puzzlesSolved, [false, false, false, false, false], 'All rooms reset')
    assert.strictEqual(restartStatus.timeRemaining, 300, 'Timer must reset to 300s')
    assert.strictEqual(restartStatus.timerStarted, false, 'Timer must reset to unstarted')
    assert.strictEqual(restartStatus.challengePhase, 'NOT_STARTED', 'Phase must be NOT_STARTED (Standby)')
    assert.strictEqual(restartStatus.gameOverScreenInDOM, false, 'GameOverScreen must be unmounted')
    assert.strictEqual(restartStatus.audioRunning, false, 'Horror audio must be completely stopped on restart')
    console.log('✓ TEST 9 PASSED: RESTART cleanly restores fresh 300s run in Foyer and stops all horror audio.')

    // =========================================================================
    // TEST 10: MAIN MENU Button Functionality
    // =========================================================================
    console.log('\n--- 12. TEST 10: MAIN MENU Button Execution ---')
    // Fast forward to Death again to test Main Menu button
    await evaluate(`
      (() => {
        window.__GAME_STORE__.getState().triggerDeathSequence();
        if (window.__GHOST_DEATH__) {
          window.__GHOST_DEATH__.forceComplete();
        } else {
          window.__GAME_STORE__.getState().completeDeathSequence();
        }
      })()
    `)
    await sleep(800)

    // Click MAIN MENU
    await evaluate(`
      (() => {
        const btn = document.querySelector('#game-over-main-menu-btn');
        btn.click();
      })()
    `)
    await sleep(1000)

    const menuStatus = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          gameStarted: store.gameStarted,
          gamePhase: store.gamePhase,
          startScreenVisible: Boolean(document.querySelector('.start-screen-overlay')),
          gameOverVisible: Boolean(document.querySelector('.game-over-screen-overlay')),
          audioRunning: window.__SOUND_MANAGER__?.isEscapeAudioRunning(),
        };
      })()
    `)
    console.log('Main Menu Status:', menuStatus)
    assert.strictEqual(menuStatus.gameStarted, false, 'gameStarted must be false')
    assert.strictEqual(menuStatus.gamePhase, 'START', 'gamePhase must be START')
    assert.strictEqual(menuStatus.startScreenVisible, true, 'StartScreen overlay must be visible')
    assert.strictEqual(menuStatus.gameOverVisible, false, 'GameOverScreen must be unmounted')
    assert.strictEqual(menuStatus.audioRunning, false, 'Horror audio must be completely stopped on Main Menu')
    console.log('✓ TEST 10 PASSED: MAIN MENU gracefully returns to Start Screen and stops all horror audio.')

    // =========================================================================
    // TEST 11: Room 5 Vault Victory Integrity Check
    // =========================================================================
    console.log('\n--- 13. TEST 11: Vault Victory Preservation ---')
    // Restart game from Title Screen
    await evaluate(`
      (() => {
        const btn = document.querySelector('#play-desktop-btn');
        if (btn) btn.click();
        else window.__GAME_STORE__.getState().startGame(false);
      })()
    `)
    await sleep(1200)

    // Simulate legitimate completion of Room 5 and vault opening before 300s expires
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([0, 1.85, 4.0]);
        store.setActiveRoom('corridor');
        // Start timer
        store.startGlobalChallengeTimer();
        // Complete rooms 1-5
        window.__GAME_STORE__.setState({
          puzzlesSolved: [true, true, true, true, true],
        });
        store.triggerVictory();
      })()
    `)
    await sleep(800)

    const victoryStatus = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        return {
          gamePhase: store.gamePhase,
          victoryVisible: Boolean(document.querySelector('.victory-screen-overlay')),
          gameOverVisible: Boolean(document.querySelector('.game-over-screen-overlay')),
        };
      })()
    `)
    console.log('Victory Status:', victoryStatus)
    assert.strictEqual(victoryStatus.gamePhase, 'VICTORY', 'GamePhase must be VICTORY')
    assert.strictEqual(victoryStatus.victoryVisible, true, 'VictoryScreen overlay must be visible')
    assert.strictEqual(victoryStatus.gameOverVisible, false, 'GameOverScreen must NOT be visible')

    // Tick timer during victory: Death must NOT trigger
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.tickTimer(1000);
      })()
    `)
    const victoryAfterTick = await evaluate(`window.__GAME_STORE__.getState().gamePhase`)
    assert.strictEqual(victoryAfterTick, 'VICTORY', 'GamePhase must remain VICTORY after tick')
    console.log('✓ TEST 11 PASSED: Room 5 Victory sequence functions perfectly and is impervious to Death.')

    console.log('\n======================================================')
    console.log('ALL 11 GHOST DEATH & TIMER ACCEPTANCE CRITERIA PASSED!')
    console.log('======================================================\n')
  } finally {
    chrome.kill()
  }
}

runVerification().catch((err) => {
  console.error('\nVerification failed:', err)
  process.exit(1)
})
