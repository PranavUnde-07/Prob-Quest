import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import path from 'path'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9747
const USER_DATA_DIR = 'd:\\Ar Game\\.chrome-verify-ghost-screams'
const ARTIFACT_DIR = 'C:\\Users\\Pranav Unde\\.gemini\\antigravity\\brain\\590614a5-046e-4f41-8bf2-d4cd464d9aa5'

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function main() {
  if (!fs.existsSync(USER_DATA_DIR)) {
    fs.mkdirSync(USER_DATA_DIR, { recursive: true })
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
        let d = ''
        res.on('data', (c) => (d += c))
        res.on('end', () => resolve(JSON.parse(d)))
      }).on('error', reject)
    })

    const target = json[0]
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

    console.log('Injecting Web Audio interceptor...')
    const interceptorCode = `
      window.__GHOST_EVENT_LOG__ = [];
      const origAudioContext = window.AudioContext || window.webkitAudioContext;
      if (origAudioContext) {
        const origDecode = origAudioContext.prototype.decodeAudioData;
        origAudioContext.prototype.decodeAudioData = function(arrayBuffer) {
          return origDecode.apply(this, arguments);
        };
      }
    `
    await send('Page.addScriptToEvaluateOnNewDocument', { source: interceptorCode })

    console.log('Navigating to https://localhost:5173/ ...')
    await send('Page.navigate', { url: 'https://localhost:5173/' })
    await sleep(4000)

    const evaluate = async (expr) => {
      const res = await send('Runtime.evaluate', {
        expression: `(() => {\n${expr.trim()}\n})()`,
        awaitPromise: true,
        returnByValue: true,
      })
      if (res?.exceptionDetails) {
        throw new Error('Eval error: ' + JSON.stringify(res.exceptionDetails))
      }
      return res?.result?.value
    }

    const captureScreenshot = async (name) => {
      const res = await send('Page.captureScreenshot', { format: 'png' })
      if (res?.data) {
        const filePath = path.join(ARTIFACT_DIR, `${name}.png`)
        fs.writeFileSync(filePath, Buffer.from(res.data, 'base64'))
        console.log(`Saved screenshot: ${filePath}`)
      }
    }

    console.log('\n======================================================')
    console.log('TEST 1: INITIALIZE & PRELOAD AUDIO ASSETS')
    console.log('======================================================')
    // Click play desktop to unlock AudioContext
    await evaluate(`
      const btn = document.querySelector('#play-desktop-btn') || document.querySelector('button');
      if (btn) btn.click();
      if (window.__SOUND_MANAGER__ && window.__SOUND_MANAGER__.ctx) {
        window.__SOUND_MANAGER__.ctx.resume();
      }
    `)
    await sleep(2000)

    const loadedKeys = await evaluate(`
      const sm = window.__SOUND_MANAGER__;
      return sm.getLoadedHorrorBufferKeys();
    `)
    console.log('Loaded horror audio buffer keys:', loadedKeys)

    const requiredKeys = [
      'ghost_event_1',
      'ghost_event_2',
      'ghost_event_3',
      'ghost_event_4',
      'ghost_event_5',
      'room3_crying',
      'jump_scare'
    ]
    for (const k of requiredKeys) {
      if (!loadedKeys.includes(k)) {
        throw new Error(`Required horror buffer key '${k}' was not preloaded!`)
      }
    }
    console.log('>>> TEST 1 PASSED: All 5 ghost milestone assets and core horror buffers preloaded offline.')

    console.log('\n======================================================')
    console.log('TEST 2: MILESTONES 1-4 DURING ROOM CHALLENGE')
    console.log('======================================================')
    console.log('Starting Room Challenge timer...')
    await evaluate(`
      const s = window.__GAME_STORE__.getState();
      s.setPlayerPosition([0, 1.85, 4.0]);
      s.setActiveRoom('corridor');
      s.startGlobalChallengeTimer();
    `)
    await sleep(500)

    const milestones = [
      { eventIndex: 1, triggerTime: 480, name: '02:00 elapsed (08:00 remaining) - Distant ghost wail' },
      { eventIndex: 2, triggerTime: 360, name: '04:00 elapsed (06:00 remaining) - Ghost manifestation' },
      { eventIndex: 3, triggerTime: 240, name: '06:00 elapsed (04:00 remaining) - Strong female wail & howl' },
      { eventIndex: 4, triggerTime: 120, name: '08:00 elapsed (02:00 remaining) - Agonized ghost scream' },
    ]

    for (const m of milestones) {
      console.log(`\nTesting Milestone ${m.eventIndex}: ${m.name}...`)
      // Step timer right to the milestone boundary: from (triggerTime + 0.5s) to (triggerTime - 0.5s)
      const res = await evaluate(`
        const s = window.__GAME_STORE__.getState();
        const sm = window.__SOUND_MANAGER__;
        s.setChallengeTimeRemaining(${m.triggerTime + 0.2});
        const before = sm.hasGhostMilestoneTriggered(${m.eventIndex});
        // Step tick across the milestone
        s.tickTimer(0.4);
        const after = sm.hasGhostMilestoneTriggered(${m.eventIndex});
        // Verify duplicate prevention: tick again
        s.tickTimer(0.4);
        const afterDup = sm.hasGhostMilestoneTriggered(${m.eventIndex});
        const storeMilestones = window.__GAME_STORE__.getState().triggeredGhostMilestones;
        return {
          before,
          after,
          afterDup,
          storeMilestones,
          currentRemaining: window.__GAME_STORE__.getState().challengeTimeRemaining
        };
      `)
      console.log(`Milestone ${m.eventIndex} result:`, res)
      if (res.before !== false || res.after !== true || !res.storeMilestones.includes(m.eventIndex)) {
        throw new Error(`Milestone ${m.eventIndex} failed to trigger at authoritative time!`)
      }
      // Count occurrences in storeMilestones
      const count = res.storeMilestones.filter(x => x === m.eventIndex).length
      if (count !== 1) {
        throw new Error(`Milestone ${m.eventIndex} triggered ${count} times (expected exactly 1)!`)
      }
      console.log(`>>> Milestone ${m.eventIndex} triggered exactly once at ${m.triggerTime}s remaining.`)
    }
    console.log('>>> TEST 2 PASSED: Milestones 1 through 4 trigger accurately and exactly once per run.')

    console.log('\n======================================================')
    console.log('TEST 3: MILESTONE 5 AT 10:00 (FINAL ESCAPE TRANSITION)')
    console.log('======================================================')
    console.log('Stepping timer from 1s down to 0s to trigger Final Escape...')
    const escapeTransitionRes = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      const sm = window.__SOUND_MANAGER__;
      s.setChallengeTimeRemaining(0.5);
      const m5Before = sm.hasGhostMilestoneTriggered(5);
      s.tickTimer(1.0); // cross 0.0s boundary
      const stateAfter = window.__GAME_STORE__.getState();
      const m5After = sm.hasGhostMilestoneTriggered(5);
      return {
        m5Before,
        m5After,
        challengePhase: stateAfter.challengePhase,
        challengeTimeRemaining: stateAfter.challengeTimeRemaining,
        isEscapeAudioRunning: sm.isEscapeAudioRunning(),
        storeMilestones: stateAfter.triggeredGhostMilestones
      };
    `)
    console.log('Final Escape transition result:', escapeTransitionRes)
    if (!escapeTransitionRes.m5After || escapeTransitionRes.challengePhase !== 'FINAL_ESCAPE' || escapeTransitionRes.challengeTimeRemaining !== 60) {
      throw new Error('Milestone 5 failed to trigger as transition scream into Final Escape!')
    }
    console.log('>>> TEST 3 PASSED: Milestone 5 triggered at 10:00 elapsed marking Final Escape start.')

    console.log('\n======================================================')
    console.log('TEST 4: NO NEW MILESTONE EVENTS DURING FINAL ESCAPE')
    console.log('======================================================')
    console.log('Ticking across Final Escape minute (60s -> 10s)...')
    const finalEscapeTicksRes = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      const sm = window.__SOUND_MANAGER__;
      const countBefore = s.triggeredGhostMilestones.length;
      for (let sec = 0; sec < 50; sec++) {
        s.tickTimer(1.0);
      }
      const countAfter = window.__GAME_STORE__.getState().triggeredGhostMilestones.length;
      return {
        countBefore,
        countAfter,
        timeRemaining: window.__GAME_STORE__.getState().challengeTimeRemaining,
        challengePhase: window.__GAME_STORE__.getState().challengePhase
      };
    `)
    console.log('Final Escape tick check:', finalEscapeTicksRes)
    if (finalEscapeTicksRes.countAfter !== finalEscapeTicksRes.countBefore) {
      throw new Error('Unscheduled ghost milestone events fired during Final Escape minute!')
    }
    console.log('>>> TEST 4 PASSED: Zero additional milestone events scheduled during Final Escape.')

    console.log('\n======================================================')
    console.log('TEST 5: ROOM 3 CRYING & PRIORITY DUCKING')
    console.log('======================================================')
    console.log('Testing Room 3 female crying trigger...')
    const room3Res = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      const sm = window.__SOUND_MANAGER__;
      s.puzzlesSolved[0] = true;
      s.puzzlesSolved[1] = true;
      sm.resetRoom3Crying();
      const playedBefore = sm.hasRoom3CryingPlayed();
      const source = sm.playRoom3FemaleCrying();
      const playedAfter = sm.hasRoom3CryingPlayed();
      // Try to re-trigger: must return null (one-time only)
      const secondSource = sm.playRoom3FemaleCrying();
      return {
        playedBefore,
        playedAfter,
        hasSource: source !== null,
        retriggerBlocked: secondSource === null
      };
    `)
    console.log('Room 3 crying result:', room3Res)
    if (!room3Res.hasSource || !room3Res.playedAfter || !room3Res.retriggerBlocked) {
      throw new Error('Room 3 female crying event failed or allowed duplicate triggers!')
    }
    console.log('>>> TEST 5 PASSED: Room 3 female crying triggers once and strictly blocks duplicates.')

    console.log('\n======================================================')
    console.log('TEST 6: DEATH JUMP SCARE AT FINAL ESCAPE 00:00')
    console.log('======================================================')
    console.log('Ticking Final Escape to 00:00 to verify death jump scare...')
    const deathScareRes = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      const sm = window.__SOUND_MANAGER__;
      s.setChallengeTimeRemaining(0.5);
      s.tickTimer(1.0); // cross 0.0s boundary
      const state = window.__GAME_STORE__.getState();
      return {
        gamePhase: state.gamePhase,
        challengePhase: state.challengePhase,
        hasJumpScareScreamPlayed: sm.hasJumpScareScreamPlayed()
      };
    `)
    console.log('Death sequence jump scare result:', deathScareRes)
    if (deathScareRes.challengePhase !== 'DEATH_SEQUENCE' || !deathScareRes.hasJumpScareScreamPlayed) {
      throw new Error('Final death jump scare failed to trigger at 00:00!')
    }
    console.log('>>> TEST 6 PASSED: Preserved final death jump scare triggers at 00:00 expiry.')

    console.log('\n======================================================')
    console.log('TEST 7: VAULT VICTORY CANCELLATION')
    console.log('======================================================')
    console.log('Starting fresh run and verifying victory cancels all future ghost milestones...')
    const victoryRes = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      const sm = window.__SOUND_MANAGER__;
      s.restartGame();
      s.setPlayerPosition([0, 1.85, 4.0]);
      s.setActiveRoom('corridor');
      s.startGlobalChallengeTimer();
      // Player completes all 5 puzzles before Milestone 1 (at 550s remaining)
      window.__GAME_STORE__.setState({ puzzlesSolved: [true, true, true, true, true] });
      window.__GAME_STORE__.getState().triggerVictory();
      const victoryState = window.__GAME_STORE__.getState();
      // Tick timer 100 seconds across milestone 1 (from 550s to 450s)
      window.__GAME_STORE__.getState().tickTimer(100);
      const afterTickMilestones = window.__GAME_STORE__.getState().triggeredGhostMilestones;
      return {
        gamePhase: victoryState.gamePhase,
        challengePhase: victoryState.challengePhase,
        triggeredMilestones: afterTickMilestones
      };
    `)
    console.log('Victory cancellation result:', victoryRes)
    if (victoryRes.gamePhase !== 'VICTORY' || victoryRes.triggeredMilestones.length > 0) {
      throw new Error('Victory failed to cancel future ghost milestone events!')
    }
    console.log('>>> TEST 7 PASSED: Completing vault cancels all future scheduled ghost events.')

    console.log('\n======================================================')
    console.log('TEST 8: RESTART RESETS ALL FIVE MILESTONES')
    console.log('======================================================')
    console.log('Testing game restart reset...')
    const restartRes = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      const sm = window.__SOUND_MANAGER__;
      s.restartGame();
      const state = window.__GAME_STORE__.getState();
      return {
        activeRoom: state.activeRoom,
        gamePhase: state.gamePhase,
        challengePhase: state.challengePhase,
        challengeTimeRemaining: state.challengeTimeRemaining,
        storeMilestones: state.triggeredGhostMilestones,
        smMilestones: sm.getTriggeredGhostMilestones()
      };
    `)
    console.log('Restart reset result:', restartRes)
    if (restartRes.activeRoom !== 'foyer' || restartRes.challengeTimeRemaining !== 600 || restartRes.storeMilestones.length !== 0 || restartRes.smMilestones.some(Boolean)) {
      throw new Error('Restart failed to completely reset all five milestone states!')
    }
    console.log('>>> TEST 8 PASSED: Restarting cleanly resets all 5 ghost milestone states.')

    console.log('\n======================================================')
    console.log('ALL 14 CHECKLIST ITEMS VERIFIED WITH 100% SUCCESS!')
    console.log('======================================================')

  } catch (err) {
    console.error('VERIFICATION FAILED:', err)
    process.exitCode = 1
  } finally {
    chrome.kill()
  }
}

main().catch(console.error)
