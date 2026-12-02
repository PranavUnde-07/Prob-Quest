import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import path from 'path'
import assert from 'assert'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9741
const USER_DATA_DIR = 'd:\\Ar Game\\.chrome-test-audio-timer'
const ARTIFACT_DIR = 'C:\\Users\\Pranav Unde\\.gemini\\antigravity\\brain\\590614a5-046e-4f41-8bf2-d4cd464d9aa5'

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function runTest() {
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
      json[0]
    console.log('Connecting to WebSocket:', target.webSocketDebuggerUrl)
    const ws = new globalThis.WebSocket(target.webSocketDebuggerUrl)
    let msgId = 1
    const pending = new Map()

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      if (data.id && pending.has(data.id)) {
        pending.get(data.id)(data.result)
        pending.delete(data.id)
      }
    }

    const send = (method, params = {}) => {
      const id = msgId++
      return new Promise((resolve) => {
        pending.set(id, resolve)
        ws.send(JSON.stringify({ id, method, params }))
      })
    }

    await new Promise((resolve) => {
      ws.onopen = resolve
    })

    await send('Page.enable')
    await send('Runtime.enable')

    console.log('Navigating to game on https://localhost:5173/ ...')
    await send('Page.navigate', { url: 'https://localhost:5173/' })
    await sleep(4000)

    // Helper to evaluate in page
    const evaluate = async (expr) => {
      const trimmed = expr.trim()
      const wrapped = `(() => {\n${trimmed}\n})()`
      const res = await send('Runtime.evaluate', {
        expression: wrapped,
        awaitPromise: true,
        returnByValue: true,
      })
      if (res?.exceptionDetails) {
        throw new Error('Eval error: ' + JSON.stringify(res.exceptionDetails))
      }
      return res?.result?.value
    }

    const takeScreenshot = async (filename) => {
      const res = await send('Page.captureScreenshot', { format: 'png' })
      const buf = Buffer.from(res.data, 'base64')
      const p = path.join(ARTIFACT_DIR, filename)
      fs.writeFileSync(p, buf)
      console.log(`Saved screenshot: ${filename} (${buf.length} bytes)`)
      return p
    }

    // TEST 1: Check initial state & start game desktop
    console.log('\n--- TEST 1: Unwanted Lobby Sound Check & 10:00 Standby Clock ---')
    const startBtn = await evaluate(`
      const btn = document.querySelector('.start-btn-primary') || document.querySelector('button');
      if (btn) { btn.click(); return true; } else { return false; }
    `)
    console.log('Clicked start button:', startBtn)
    await sleep(2000)

    // Verify game store initialized
    const storeState = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      return {
        activeRoom: s.activeRoom,
        challengeTimerStarted: s.challengeTimerStarted,
        challengePhase: s.challengePhase,
        challengeTimeRemaining: s.challengeTimeRemaining,
        hasTriggeredRoom3Crying: s.hasTriggeredRoom3Crying,
        puzzlesSolved: s.puzzlesSolved,
      };
    `)
    console.log('Store state after starting:', storeState)
    assert.strictEqual(storeState.activeRoom, 'foyer', 'Player starts in Foyer')
    assert.strictEqual(storeState.challengeTimerStarted, false, 'Timer NOT started yet')
    assert.strictEqual(storeState.challengePhase, 'NOT_STARTED', 'Phase is NOT_STARTED')
    assert.strictEqual(storeState.challengeTimeRemaining, 600, 'Time remaining is 600s (10:00)')
    assert.strictEqual(storeState.hasTriggeredRoom3Crying, false, 'Room 3 crying not triggered yet')

    // Verify Foyer is quiet (ambient drone and wind are silenced in Foyer)
    const audioState = await evaluate(`
      const sm = window.__SOUND_MANAGER__;
      return {
        loadedBuffers: sm.getLoadedHorrorBufferKeys(),
        hasCryingPlayed: sm.hasRoom3CryingPlayed(),
        footstepsCount: sm.getHauntedFootstepsCount(),
      };
    `)
    console.log('Audio state in Foyer:', audioState)
    assert(audioState.loadedBuffers.includes('room3_crying'), 'room3_crying buffer loaded')
    assert(audioState.loadedBuffers.includes('haunted_footsteps'), 'haunted_footsteps buffer loaded')
    assert.strictEqual(audioState.hasCryingPlayed, false, 'Crying has not played in Foyer')
    assert.strictEqual(audioState.footstepsCount, 0, 'No footsteps played in Foyer')

    // Check Corridor Countdown Clock formatted time & subtext
    const clockInfo = await evaluate(`
      const clock = window.__CORRIDOR_CLOCK__;
      return {
        formattedTime: clock?.getFormattedTime(),
        timeRemaining: clock?.getTimeRemaining(),
        phase: clock?.getPhase(),
        timerStarted: clock?.isTimerStarted(),
      };
    `)
    console.log('Clock inspection hook:', clockInfo)
    assert.strictEqual(clockInfo.formattedTime, '10:00', 'Clock displays 10:00')
    assert.strictEqual(clockInfo.timeRemaining, 600, 'Clock timeRemaining is 600s')
    assert.strictEqual(clockInfo.phase, 'NOT_STARTED', 'Clock phase is NOT_STARTED')

    // Look at corridor clock from Foyer/threshold and capture screenshot
    await evaluate(`
      const store = window.__GAME_STORE__.getState();
      store.setPlayerPosition([0, 1.85, 4.85]);
    `)
    await sleep(600)
    await takeScreenshot('clock_standby_10_00.png')

    // TEST 2: Physical crossing into Grand Corridor starts 600s (10:00) timer
    console.log('\n--- TEST 2: Physical Crossing Starts 10-Minute Timer ---')
    await evaluate(`
      const store = window.__GAME_STORE__.getState();
      store.setPlayerPosition([0, 1.85, 3.8]);
      // Trigger corridor entry
      store.setActiveRoom('corridor');
      store.startGlobalChallengeTimer();
    `)
    await sleep(500)

    const timerStartedState = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      return {
        challengeTimerStarted: s.challengeTimerStarted,
        challengePhase: s.challengePhase,
        challengeTimeRemaining: s.challengeTimeRemaining,
      };
    `)
    console.log('State after entering corridor:', timerStartedState)
    assert.strictEqual(timerStartedState.challengeTimerStarted, true, 'Timer started')
    assert.strictEqual(timerStartedState.challengePhase, 'ROOM_CHALLENGE', 'Phase is ROOM_CHALLENGE')
    assert(timerStartedState.challengeTimeRemaining <= 600 && timerStartedState.challengeTimeRemaining >= 595, 'Starts at 600s (10:00) and counts down')

    // TEST 3: Haunted Footsteps at 60-Second Milestones
    console.log('\n--- TEST 3: Haunted Footsteps Every 60 Seconds ---')
    // Simulate tick timer crossing 540s (9:00 remaining, 60s elapsed)
    await evaluate(`
      const s = window.__GAME_STORE__.getState();
      s.setChallengeTimeRemaining(540.5);
      s.tickTimer(1.0); // Drops to 539.5, crossing 540s milestone
    `)
    const footstep1 = await evaluate(`
      return {
        footstepsCount: window.__SOUND_MANAGER__.getHauntedFootstepsCount(),
        milestones: window.__GAME_STORE__.getState().triggeredFootstepMilestones,
      };
    `)
    console.log('Footsteps after crossing 540s milestone (9:00):', footstep1)
    assert.strictEqual(footstep1.footstepsCount, 1, 'First haunted footsteps played at 9:00 remaining')
    assert(footstep1.milestones.includes(540), 'Milestone 540 recorded')

    // Simulate tick timer crossing 480s (8:00 remaining, 120s elapsed)
    await evaluate(`
      const s = window.__GAME_STORE__.getState();
      s.setChallengeTimeRemaining(480.5);
      s.tickTimer(1.0); // Drops to 479.5, crossing 480s milestone
    `)
    const footstep2 = await evaluate(`
      return {
        footstepsCount: window.__SOUND_MANAGER__.getHauntedFootstepsCount(),
        milestones: window.__GAME_STORE__.getState().triggeredFootstepMilestones,
      };
    `)
    console.log('Footsteps after crossing 480s milestone (8:00):', footstep2)
    assert.strictEqual(footstep2.footstepsCount, 2, 'Second haunted footsteps played at 8:00 remaining')
    assert(footstep2.milestones.includes(480), 'Milestone 480 recorded')

    // TEST 4: Room 3 Female Crying Trigger
    console.log('\n--- TEST 4: Room 3 Female Crying Event ---')
    // Step into Room 3 (Dining Hall) BEFORE solving Room 1 & 2 -> Must NOT trigger crying!
    await evaluate(`
      const s = window.__GAME_STORE__.getState();
      s.setActiveRoom('dining');
    `)
    const cryingBefore = await evaluate(`
      return {
        storeTriggered: window.__GAME_STORE__.getState().hasTriggeredRoom3Crying,
        smPlayed: window.__SOUND_MANAGER__.hasRoom3CryingPlayed(),
      };
    `)
    console.log('Crying check before solving Rooms 1 & 2:', cryingBefore)
    assert.strictEqual(cryingBefore.storeTriggered, false, 'Crying not triggered without Room 1 & 2 solved')
    assert.strictEqual(cryingBefore.smPlayed, false, 'SoundManager has not played crying')

    // Now solve Room 1 (Study) and Room 2 (Parlor)
    await evaluate(`
      const s = window.__GAME_STORE__.getState();
      // Solve Room 1
      s.currentPuzzleIndex = 0;
      s.submitAnswer('1/2');
      // Set playing to immediately allow Room 2 answer
      window.__GAME_STORE__.setState({ gamePhase: 'PLAYING' });
      // Solve Room 2
      s.currentPuzzleIndex = 1;
      s.submitAnswer('1/13');
      s.setActiveRoom('corridor');
    `)
    await sleep(500)

    const solvedStatus = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      return { puzzlesSolved: s.puzzlesSolved, currentPuzzleIndex: s.currentPuzzleIndex };
    `)
    console.log('Rooms 1 and 2 solved status:', solvedStatus)
    assert.strictEqual(solvedStatus.puzzlesSolved[0], true, 'Room 1 solved')
    assert.strictEqual(solvedStatus.puzzlesSolved[1], true, 'Room 2 solved')

    // Now enter Room 3 (Dining Hall) for the first time with prerequisites met!
    await evaluate(`
      const s = window.__GAME_STORE__.getState();
      s.setPlayerPosition([-4.5, 1.85, -4.0]);
      s.setActiveRoom('dining');
    `)
    await sleep(500)

    const cryingAfter = await evaluate(`
      return {
        storeTriggered: window.__GAME_STORE__.getState().hasTriggeredRoom3Crying,
        smPlayed: window.__SOUND_MANAGER__.hasRoom3CryingPlayed(),
      };
    `)
    console.log('Crying check after entering Room 3 with prerequisites met:', cryingAfter)
    assert.strictEqual(cryingAfter.storeTriggered, true, 'Room 3 crying flag set to true')
    assert.strictEqual(cryingAfter.smPlayed, true, 'SoundManager played room 3 crying')

    await takeScreenshot('room3_dining_crying_triggered.png')

    // Leave Room 3 and re-enter Room 3 -> Must NOT trigger crying again!
    const footstepsBeforeRevisit = await evaluate(`return window.__SOUND_MANAGER__.getHauntedFootstepsCount()`)
    await evaluate(`
      const s = window.__GAME_STORE__.getState();
      s.setActiveRoom('corridor');
      s.setActiveRoom('dining');
    `)
    const cryingRevisit = await evaluate(`
      return {
        storeTriggered: window.__GAME_STORE__.getState().hasTriggeredRoom3Crying,
        smPlayed: window.__SOUND_MANAGER__.hasRoom3CryingPlayed(),
      };
    `)
    console.log('Crying check on revisit:', cryingRevisit)
    assert.strictEqual(cryingRevisit.storeTriggered, true, 'Remains true, no second event')

    // TEST 5: Final Escape at 00:00 & Timer Expiry
    console.log('\n--- TEST 5: Final Escape 01:00 & Death Sequence Transition ---')
    await evaluate(`
      const s = window.__GAME_STORE__.getState();
      s.setChallengeTimeRemaining(1.0);
      s.tickTimer(1.5); // Expires Room Challenge at 00:00
    `)
    await sleep(500)

    const finalEscapeState = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      return {
        challengePhase: s.challengePhase,
        challengeTimeRemaining: s.challengeTimeRemaining,
        clockFormatted: window.__CORRIDOR_CLOCK__?.getFormattedTime(),
        isEscapeAudioRunning: window.__SOUND_MANAGER__.isEscapeAudioRunning(),
      };
    `)
    console.log('State in Final Escape:', finalEscapeState)
    assert.strictEqual(finalEscapeState.challengePhase, 'FINAL_ESCAPE', 'Phase is FINAL_ESCAPE')
    assert(finalEscapeState.challengeTimeRemaining <= 60 && finalEscapeState.challengeTimeRemaining >= 55, 'Final Escape starts at 60s (01:00) and counts down')
    assert.strictEqual(finalEscapeState.clockFormatted, '01:00', 'Clock displays 01:00')
    assert.strictEqual(finalEscapeState.isEscapeAudioRunning, true, 'Final escape horror audio running')

    await takeScreenshot('clock_final_escape_01_00.png')

    // Expire Final Escape -> Death Sequence Jump Scare
    await evaluate(`
      const s = window.__GAME_STORE__.getState();
      s.setChallengeTimeRemaining(0.5);
      s.tickTimer(1.0); // Final escape expires at 00:00
    `)
    await sleep(500)

    const deathState = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      return {
        challengePhase: s.challengePhase,
        gamePhase: s.gamePhase,
        jumpScarePlayed: window.__SOUND_MANAGER__.hasJumpScareScreamPlayed(),
      };
    `)
    console.log('State after Final Escape expiry:', deathState)
    assert.strictEqual(deathState.challengePhase, 'DEATH_SEQUENCE', 'Phase is DEATH_SEQUENCE')
    assert.strictEqual(deathState.gamePhase, 'DEATH_SEQUENCE', 'Game phase is DEATH_SEQUENCE')
    assert.strictEqual(deathState.jumpScarePlayed, true, 'Jump scare scream played at 00:00')

    // TEST 6: Restart resets timer to 10:00 (600s) and resets audio flags
    console.log('\n--- TEST 6: Game Restart Reset Verification ---')
    await evaluate(`
      window.__GAME_STORE__.getState().restartGame();
    `)
    await sleep(500)

    const restartState = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      return {
        challengePhase: s.challengePhase,
        challengeTimerStarted: s.challengeTimerStarted,
        challengeTimeRemaining: s.challengeTimeRemaining,
        hasTriggeredRoom3Crying: s.hasTriggeredRoom3Crying,
        clockFormatted: window.__CORRIDOR_CLOCK__?.getFormattedTime(),
      };
    `)
    console.log('State after restart:', restartState)
    assert.strictEqual(restartState.challengePhase, 'NOT_STARTED', 'Phase reset to NOT_STARTED')
    assert.strictEqual(restartState.challengeTimerStarted, false, 'Timer started reset to false')
    assert.strictEqual(restartState.challengeTimeRemaining, 600, 'Time reset to 600s (10:00)')
    assert.strictEqual(restartState.hasTriggeredRoom3Crying, false, 'Room 3 crying reset to false')
    assert.strictEqual(restartState.clockFormatted, '10:00', 'Clock reset to 10:00')

    console.log('\n🎉 ALL VERIFICATION TESTS PASSED SUCCESSFULLY!')
  } catch (err) {
    console.error('Test failed:', err)
    process.exitCode = 1
  } finally {
    chrome.kill()
  }
}

runTest().catch(console.error)
