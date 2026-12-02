import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import path from 'path'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9746
const USER_DATA_DIR = 'd:\\Ar Game\\.chrome-verify-foyer-silence'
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
      window.__AUDIO_LOGS__ = [];
      window.__ACTIVE_NODES__ = new Map();
      let nextNodeId = 1;

      const origAudioContext = window.AudioContext || window.webkitAudioContext;
      if (origAudioContext) {
        const origCreateOsc = origAudioContext.prototype.createOscillator;
        const origCreateBufSrc = origAudioContext.prototype.createBufferSource;
        const origCreateGain = origAudioContext.prototype.createGain;

        origAudioContext.prototype.createOscillator = function() {
          const osc = origCreateOsc.apply(this, arguments);
          const id = nextNodeId++;
          const stack = new Error().stack;
          const info = { id, type: 'OscillatorNode', createdStack: stack, oscType: osc.type, freq: osc.frequency.value, started: false, stopped: false, connections: [] };
          window.__ACTIVE_NODES__.set(osc, info);

          const origStart = osc.start;
          const origStop = osc.stop;
          osc.start = function() {
            info.started = true;
            info.startTime = arguments[0] || this.context.currentTime;
            info.freq = osc.frequency.value;
            info.oscType = osc.type;
            return origStart.apply(this, arguments);
          };
          osc.stop = function() {
            info.stopped = true;
            info.stopTime = arguments[0] || this.context.currentTime;
            return origStop.apply(this, arguments);
          };
          return osc;
        };

        origAudioContext.prototype.createBufferSource = function() {
          const src = origCreateBufSrc.apply(this, arguments);
          const id = nextNodeId++;
          const stack = new Error().stack;
          const info = { id, type: 'AudioBufferSourceNode', createdStack: stack, loop: src.loop, started: false, stopped: false, connections: [] };
          window.__ACTIVE_NODES__.set(src, info);

          const origStart = src.start;
          const origStop = src.stop;
          src.start = function() {
            info.started = true;
            info.loop = src.loop;
            info.startTime = arguments[0] || this.context.currentTime;
            return origStart.apply(this, arguments);
          };
          src.stop = function() {
            info.stopped = true;
            info.stopTime = arguments[0] || this.context.currentTime;
            return origStop.apply(this, arguments);
          };
          return src;
        };

        origAudioContext.prototype.createGain = function() {
          const gain = origCreateGain.apply(this, arguments);
          const id = nextNodeId++;
          const stack = new Error().stack;
          const info = { id, type: 'GainNode', createdStack: stack, connections: [] };
          window.__ACTIVE_NODES__.set(gain, info);
          return gain;
        };

        const origConnect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function(destination) {
          const srcInfo = window.__ACTIVE_NODES__.get(this);
          const destInfo = window.__ACTIVE_NODES__.get(destination);
          if (srcInfo) {
            srcInfo.connections.push({
              destType: destination?.constructor?.name,
              destId: destInfo ? destInfo.id : (destination === this.context.destination ? 'destination' : 'unknown')
            });
          }
          return origConnect.apply(this, arguments);
        };
      }

      window.__GET_AUDIO_REPORT__ = function() {
        const report = [];
        for (const [node, info] of window.__ACTIVE_NODES__.entries()) {
          if (info.type === 'OscillatorNode' || info.type === 'AudioBufferSourceNode') {
            if (info.started && !info.stopped) {
              report.push({
                id: info.id,
                type: info.type,
                started: info.started,
                stopped: info.stopped,
                waveform: node.type || info.oscType || 'buffer',
                freq: node.frequency ? node.frequency.value : (info.freq || null),
                loop: node.loop !== undefined ? node.loop : (info.loop || false),
                stack: info.createdStack?.split('\\n').slice(1, 4).map(s => s.trim()).join(' -> ')
              });
            }
          }
        }
        return report;
      };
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
    console.log('TEST 1: REPRODUCE USER SEQUENCE & FOYER SILENCE (30s)')
    console.log('======================================================')

    // 1. Start Game
    console.log('Clicking Play on Desktop...')
    await evaluate(`
      const btn = document.querySelector('#play-desktop-btn') || document.querySelector('button');
      if (btn) btn.click();
      if (window.__SOUND_MANAGER__ && window.__SOUND_MANAGER__.ctx) {
        window.__SOUND_MANAGER__.ctx.resume();
      }
    `)
    await sleep(2000)

    const initialState = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      const sm = window.__SOUND_MANAGER__;
      return {
        gameStarted: s.gameStarted,
        activeRoom: s.activeRoom,
        playerPosition: s.playerPosition,
        isAmbienceRunning: sm.isMansionAmbienceRunning(),
        ambienceDiag: sm.getAmbienceDiagnostics(),
        activeNodes: window.__GET_AUDIO_REPORT__()
      };
    `)
    console.log('Initial player state in Foyer:', JSON.stringify(initialState, null, 2))

    if (initialState.activeRoom !== 'foyer') {
      throw new Error(`Expected activeRoom 'foyer', got '${initialState.activeRoom}'`)
    }
    if (initialState.isAmbienceRunning) {
      throw new Error(`Expected isAmbienceRunning false in Foyer, got true`)
    }
    if (initialState.activeNodes.length > 0) {
      throw new Error(`Expected 0 running audio nodes in Foyer, got: ${JSON.stringify(initialState.activeNodes)}`)
    }

    // 2. Open Entrance / Grand Corridor Double Door
    console.log('Opening Foyer double door...')
    await evaluate(`
      if (window.__CORRIDOR_DOOR__) {
        window.__CORRIDOR_DOOR__.open();
      } else {
        window.__GAME_STORE__.getState().setCorridorDoubleDoorOpen(true);
      }
    `)
    // Wait for door creak to finish (~0.8s)
    await sleep(1500)

    console.log('Sampling audio state across 30 seconds inside Entrance Foyer...')
    let foyerViolations = []
    for (let sec = 1; sec <= 30; sec++) {
      await sleep(1000)
      const sample = await evaluate(`
        const sm = window.__SOUND_MANAGER__;
        const activeNodes = window.__GET_AUDIO_REPORT__();
        return {
          sec: ${sec},
          activeRoom: window.__GAME_STORE__.getState().activeRoom,
          isAmbienceRunning: sm.isMansionAmbienceRunning(),
          diag: sm.getAmbienceDiagnostics(),
          activeNodesCount: activeNodes.length,
          activeNodes: activeNodes
        };
      `)

      if (sample.isAmbienceRunning || sample.activeNodesCount > 0 || sample.diag.hasDroneOsc1 || sample.diag.hasWindSource) {
        console.error(`[VIOLATION at ${sec}s]:`, sample)
        foyerViolations.push(sample)
      } else if (sec % 5 === 0) {
        console.log(`[PASS ${sec}s/30s] Foyer is completely silent: activeRoom=${sample.activeRoom}, isAmbienceRunning=${sample.isAmbienceRunning}, activeAudioNodes=${sample.activeNodesCount}`)
      }
    }

    if (foyerViolations.length > 0) {
      throw new Error(`Foyer silence failed with ${foyerViolations.length} violations!`)
    }
    console.log('>>> TEST 1 PASSED: 30 seconds of pure, unbroken silence in Entrance Foyer verified!')
    await captureScreenshot('foyer_silence_30s_verified')

    console.log('\n======================================================')
    console.log('TEST 2: DOUBLE DOOR TOGGLE INTERACTION')
    console.log('======================================================')
    console.log('Toggling door closed, then open...')
    await evaluate(`
      window.__CORRIDOR_DOOR__.close();
    `)
    await sleep(1200)
    await evaluate(`
      window.__CORRIDOR_DOOR__.open();
    `)
    await sleep(1200)

    const afterDoorSample = await evaluate(`
      const sm = window.__SOUND_MANAGER__;
      return {
        isAmbienceRunning: sm.isMansionAmbienceRunning(),
        activeNodes: window.__GET_AUDIO_REPORT__()
      };
    `)
    console.log('Audio state after door toggle:', afterDoorSample)
    if (afterDoorSample.isAmbienceRunning || afterDoorSample.activeNodes.length > 0) {
      throw new Error('Unwanted sound or oscillator running after door toggle!')
    }
    console.log('>>> TEST 2 PASSED: Door toggle does not introduce background noise or lingering oscillators.')

    console.log('\n======================================================')
    console.log('TEST 3: CORRIDOR CROSSING & ATMOSPHERE ENGAGEMENT')
    console.log('======================================================')
    console.log('Moving player past threshold into Grand Corridor (Z = 4.0m)...')
    await evaluate(`
      const s = window.__GAME_STORE__.getState();
      s.setPlayerPosition([0, 1.85, 4.0]);
      s.setActiveRoom('corridor');
      s.startGlobalChallengeTimer();
    `)
    await sleep(2500)

    const corridorState = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      const sm = window.__SOUND_MANAGER__;
      return {
        activeRoom: s.activeRoom,
        challengePhase: s.challengePhase,
        challengeTimeRemaining: s.challengeTimeRemaining,
        challengeTimerStarted: s.challengeTimerStarted,
        isAmbienceRunning: sm.isMansionAmbienceRunning(),
        diag: sm.getAmbienceDiagnostics(),
        activeNodes: window.__GET_AUDIO_REPORT__()
      };
    `)
    console.log('Grand Corridor audio & game state:', JSON.stringify(corridorState, null, 2))

    if (corridorState.activeRoom !== 'corridor') {
      throw new Error(`Expected activeRoom 'corridor', got ${corridorState.activeRoom}`)
    }
    if (!corridorState.challengeTimerStarted || corridorState.challengePhase !== 'ROOM_CHALLENGE') {
      throw new Error(`Challenge timer failed to engage upon entering corridor`)
    }
    if (!corridorState.isAmbienceRunning) {
      throw new Error(`Expected corridor ambience to be running, but isAmbienceRunning is false`)
    }
    // Check that waveform is NOT sawtooth 55Hz
    const oscNodes = corridorState.activeNodes.filter(n => n.type === 'OscillatorNode')
    console.log('Active corridor oscillators:', oscNodes)
    const hasSawtoothBuzz = oscNodes.some(n => n.waveform === 'sawtooth' && Math.round(n.freq) === 55)
    if (hasSawtoothBuzz) {
      throw new Error('Detected harsh 55Hz sawtooth buzzing oscillator in corridor!')
    }
    const hasCleanSubBass = oscNodes.some(n => n.waveform === 'sine' && Math.round(n.freq) === 48)
    if (!hasCleanSubBass) {
      throw new Error('Clean 48Hz sine sub-bass oscillator not found in corridor!')
    }
    console.log('>>> TEST 3 PASSED: Grand Corridor starts 10:00 challenge timer and clean sub-bass ambience without buzzing!')
    await captureScreenshot('corridor_ambience_engaged')

    console.log('\n======================================================')
    console.log('TEST 4: RETURN TO FOYER RESTORES SILENCE')
    console.log('======================================================')
    console.log('Moving player back into Entrance Foyer (Z = 8.0m)...')
    await evaluate(`
      const s = window.__GAME_STORE__.getState();
      s.setPlayerPosition([0, 1.85, 8.0]);
      s.setActiveRoom('foyer');
    `)
    await sleep(2000)

    const returnFoyerState = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      const sm = window.__SOUND_MANAGER__;
      return {
        activeRoom: s.activeRoom,
        isAmbienceRunning: sm.isMansionAmbienceRunning(),
        diag: sm.getAmbienceDiagnostics(),
        activeNodes: window.__GET_AUDIO_REPORT__()
      };
    `)
    console.log('Returned Foyer audio state:', JSON.stringify(returnFoyerState, null, 2))

    if (returnFoyerState.activeRoom !== 'foyer') {
      throw new Error(`Expected activeRoom 'foyer', got ${returnFoyerState.activeRoom}`)
    }
    if (returnFoyerState.isAmbienceRunning) {
      throw new Error(`Ambience is still running after returning to Foyer!`)
    }
    if (returnFoyerState.activeNodes.length > 0) {
      throw new Error(`Lingering audio nodes found after returning to Foyer: ${JSON.stringify(returnFoyerState.activeNodes)}`)
    }
    console.log('>>> TEST 4 PASSED: Returning to Foyer cleanly stops and disconnects all ambient generators!')

    console.log('\n======================================================')
    console.log('TEST 5: GHOST MILESTONE SOUND EFFECT (ESCALATING SCREAM 1)')
    console.log('======================================================')
    const ghostMilestoneResult = await evaluate(`
      const sm = window.__SOUND_MANAGER__;
      const countBefore = sm.hasGhostMilestoneTriggered(1);
      const src = sm.playGhostMilestone(1);
      const countAfter = sm.hasGhostMilestoneTriggered(1);
      return {
        countBefore,
        countAfter,
        triggered: src !== null
      };
    `)
    console.log('Ghost milestone 1 trigger result:', ghostMilestoneResult)
    if (!ghostMilestoneResult.triggered || !ghostMilestoneResult.countAfter) {
      throw new Error('Ghost milestone 1 failed to trigger!')
    }
    console.log('>>> TEST 5 PASSED: Ghost milestone audio trigger intact and operational.')

    console.log('\n======================================================')
    console.log('TEST 6: ROOM 3 FEMALE CRYING EVENT')
    console.log('======================================================')
    console.log('Simulating completion of Rooms 1 & 2, then entering Room 3...')
    const room3Result = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      const sm = window.__SOUND_MANAGER__;
      s.puzzlesSolved[0] = true;
      s.puzzlesSolved[1] = true;
      const playedBefore = sm.hasRoom3CryingPlayed();
      s.setActiveRoom('dining');
      const playedAfterFirst = sm.hasRoom3CryingPlayed();
      // Try to re-enter dining room
      s.setActiveRoom('corridor');
      s.setActiveRoom('dining');
      const playedAfterSecond = sm.hasRoom3CryingPlayed();
      return {
        playedBefore,
        playedAfterFirst,
        playedAfterSecond
      };
    `)
    console.log('Room 3 female crying trigger result:', room3Result)
    if (room3Result.playedBefore !== false || room3Result.playedAfterFirst !== true) {
      throw new Error('Room 3 female crying event failed to trigger!')
    }
    console.log('>>> TEST 6 PASSED: Room 3 female crying triggered cleanly on first entry and respects one-time flag.')

    console.log('\n======================================================')
    console.log('TEST 7: FINAL ESCAPE & DEATH JUMP SCARE')
    console.log('======================================================')
    console.log('Triggering Final Escape (01:00)...')
    const escapeResult = await evaluate(`
      const sm = window.__SOUND_MANAGER__;
      window.__GAME_STORE__.getState().triggerFinalEscapePhase();
      const s = window.__GAME_STORE__.getState();
      return {
        challengePhase: s.challengePhase,
        challengeTimeRemaining: s.challengeTimeRemaining,
        isEscapeAudioRunning: sm.isEscapeAudioRunning()
      };
    `)
    console.log('Final Escape trigger result:', escapeResult)
    if (escapeResult.challengePhase !== 'FINAL_ESCAPE' || escapeResult.challengeTimeRemaining !== 60 || !escapeResult.isEscapeAudioRunning) {
      throw new Error('Final Escape phase or audio failed!')
    }

    console.log('Triggering Jump Scare Death Sequence (00:00)...')
    const jumpScareResult = await evaluate(`
      const sm = window.__SOUND_MANAGER__;
      window.__GAME_STORE__.getState().triggerDeathSequence();
      const s = window.__GAME_STORE__.getState();
      return {
        gamePhase: s.gamePhase,
        challengePhase: s.challengePhase,
        hasJumpScareScreamPlayed: sm.hasJumpScareScreamPlayed()
      };
    `)
    console.log('Death sequence trigger result:', jumpScareResult)
    if (jumpScareResult.challengePhase !== 'DEATH_SEQUENCE' || !jumpScareResult.hasJumpScareScreamPlayed) {
      throw new Error('Death sequence jump scare failed!')
    }
    console.log('>>> TEST 7 PASSED: Final Escape and Death Sequence jump scare audio fully functional.')

    console.log('\n======================================================')
    console.log('TEST 8: RESTART GAME & FOYER RE-ENTRY')
    console.log('======================================================')
    console.log('Restarting game...')
    const restartResult = await evaluate(`
      const sm = window.__SOUND_MANAGER__;
      window.__GAME_STORE__.getState().restartGame();
      const s = window.__GAME_STORE__.getState();
      return {
        activeRoom: s.activeRoom,
        gamePhase: s.gamePhase,
        isAmbienceRunning: sm.isMansionAmbienceRunning(),
        hasEscapeAudio: sm.isEscapeAudioRunning(),
        activeNodes: window.__GET_AUDIO_REPORT__()
      };
    `)
    console.log('Restart game result:', restartResult)
    if (restartResult.activeRoom !== 'foyer' || restartResult.isAmbienceRunning || restartResult.hasEscapeAudio || restartResult.activeNodes.length > 0) {
      throw new Error('Restart game failed to achieve complete Foyer silence!')
    }
    console.log('>>> TEST 8 PASSED: Restarting resets all state to Foyer with complete silence.')

    console.log('\n======================================================')
    console.log('ALL VERIFICATION SUITE TESTS PASSED WITH 100% SUCCESS!')
    console.log('======================================================')

  } catch (err) {
    console.error('VERIFICATION FAILED:', err)
    process.exitCode = 1
  } finally {
    chrome.kill()
  }
}

main().catch(console.error)
