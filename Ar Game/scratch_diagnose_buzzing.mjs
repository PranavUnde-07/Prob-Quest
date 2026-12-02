import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import path from 'path'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9745
const USER_DATA_DIR = 'd:\\Ar Game\\.chrome-diag-buzzing'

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
          const info = { id, type: 'OscillatorNode', createdStack: stack, oscType: osc.type, freq: osc.frequency.value, started: false, stopped: false, connections: [], gainOutputs: [] };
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
          const info = { id, type: 'AudioBufferSourceNode', createdStack: stack, loop: src.loop, started: false, stopped: false, connections: [], gainOutputs: [] };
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
          const info = { id, type: 'GainNode', createdStack: stack, gainValue: gain.gain.value, connections: [] };
          window.__ACTIVE_NODES__.set(gain, info);
          return gain;
        };

        const origConnect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function(destination) {
          const srcInfo = window.__ACTIVE_NODES__.get(this);
          const destInfo = window.__ACTIVE_NODES__.get(destination);
          if (srcInfo) {
            srcInfo.connections.push({
              destType: destination.constructor.name,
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
            // Find current gain value if connected to gain
            let currentGain = 'N/A';
            let connectsToDest = false;
            let currentFreq = info.freq;
            let waveform = info.oscType;

            // trace connection
            for (const conn of info.connections) {
              for (const [otherNode, otherInfo] of window.__ACTIVE_NODES__.entries()) {
                if (otherInfo.id === conn.destId && otherInfo.type === 'GainNode') {
                  currentGain = otherNode.gain.value;
                  // check if that gain connects to master or dest
                  for (const gConn of otherInfo.connections) {
                    if (gConn.destId === 'destination') connectsToDest = true;
                    // or connects to another gain
                    for (const [mNode, mInfo] of window.__ACTIVE_NODES__.entries()) {
                      if (mInfo.id === gConn.destId && mInfo.type === 'GainNode') {
                        for (const mgConn of mInfo.connections) {
                          if (mgConn.destId === 'destination') connectsToDest = true;
                        }
                      }
                    }
                  }
                }
              }
            }

            report.push({
              id: info.id,
              type: info.type,
              started: info.started,
              stopped: info.stopped,
              waveform,
              freq: currentFreq,
              loop: info.loop,
              gain: currentGain,
              connectsToDest,
              stack: info.createdStack?.split('\\n').slice(1, 4).map(s => s.trim()).join(' -> ')
            });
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

    console.log('\n=== STEP 1: INITIAL STATE (START SCREEN) ===')
    let rep1 = await evaluate(`return window.__GET_AUDIO_REPORT__()`)
    console.log('Active audio sources on Start Screen:', rep1)

    console.log('\n=== STEP 2: CLICK PLAY ON DESKTOP ===')
    await evaluate(`
      const btn = document.querySelector('#play-desktop-btn') || document.querySelector('button');
      if (btn) btn.click();
    `)
    await sleep(2000)

    let rep2 = await evaluate(`return window.__GET_AUDIO_REPORT__()`)
    console.log('Active audio sources after clicking Start:', rep2)

    const gameState2 = await evaluate(`
      const s = window.__GAME_STORE__.getState();
      return {
        activeRoom: s.activeRoom,
        playerPosition: s.playerPosition,
        gameStarted: s.gameStarted,
        doors: Object.fromEntries(Object.entries(s.doors).map(([k, v]) => [k, { isOpen: v.isOpen, isLocked: v.isLocked }]))
      };
    `)
    console.log('Game state:', gameState2)

    console.log('\n=== STEP 3: OPEN ENTRANCE / DOUBLE DOOR ===')
    await evaluate(`
      const doorHook = window.__CORRIDOR_DOOR__;
      if (doorHook) {
        console.log('Toggling door through hook...');
        doorHook.open();
      } else {
        // click or toggle through store
        window.__GAME_STORE__.getState().setCorridorDoubleDoorOpen(true);
      }
    `)
    await sleep(2000)

    let rep3 = await evaluate(`return window.__GET_AUDIO_REPORT__()`)
    console.log('Active audio sources after opening door:', rep3)

    console.log('\n=== STEP 4: STAND IN FOYER FOR 10 SECONDS ===')
    await sleep(10000)

    let rep4 = await evaluate(`return window.__GET_AUDIO_REPORT__()`)
    console.log('Active audio sources while standing in Foyer for 10s:', rep4)

    const internalAudioDetails = await evaluate(`
      const sm = window.__SOUND_MANAGER__;
      return {
        ctxState: sm.ctx?.state,
        masterGain: sm.masterGain?.gain?.value,
        droneGain: sm.droneGain?.gain?.value,
        windGain: sm.windGain?.gain?.value,
        horrorGain: sm.horrorGain?.gain?.value,
        ambientEscapeGain: sm.ambientEscapeGain?.gain?.value,
        isMuted: sm.isMuted,
        isTutorialMode: sm.isTutorialMode,
        currentRoom: sm.currentRoom,
      };
    `)
    console.log('\nSoundManager internal properties:', internalAudioDetails)

  } catch (err) {
    console.error('Error during diagnostics:', err)
  } finally {
    chrome.kill()
  }
}

main().catch(console.error)
