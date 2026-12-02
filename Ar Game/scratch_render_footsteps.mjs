import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import path from 'path'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9739
const USER_DATA_DIR = 'd:\\Ar Game\\.chrome-audio-gen'
const OUT_FILE = 'd:\\Ar Game\\Ar Game\\public\\audio\\horror\\haunted_footsteps_creaky_corridor.wav'

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function main() {
  if (!fs.existsSync(USER_DATA_DIR)) {
    fs.mkdirSync(USER_DATA_DIR, { recursive: true })
  }

  // Read the step and creak mp3s as base64
  const stepFiles = [
    'step_tile_0.mp3',
    'step_tile_1.mp3',
    'step_tile_2.mp3',
    'step_tile_3.mp3',
    'step_tile_4.mp3',
    'step_tile_5.mp3',
    'creak_0.mp3',
    'creak_1.mp3',
    'creak_2.mp3',
  ]

  const audioData = {}
  for (const f of stepFiles) {
    const full = path.join('d:\\Ar Game\\Ar Game\\public\\audio\\horror\\steps', f)
    audioData[f] = fs.readFileSync(full).toString('base64')
  }

  console.log('Spawning Chrome on port', PORT, '...')
  const chrome = spawn(CHROME_PATH, [
    `--remote-debugging-port=${PORT}`,
    '--headless=new',
    `--user-data-dir=${USER_DATA_DIR}`,
    '--no-sandbox',
    '--disable-extensions',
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
    console.log('Connecting to WebSocket...')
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

    console.log('Injecting audio synthesis script into Chrome...')
    const html = `
      <html><body><script>
        window.audioData = ${JSON.stringify(audioData)};
        window.renderFootsteps = async function() {
          const sampleRate = 44100;
          const duration = 7.5; // 7.5 seconds
          const actx = new OfflineAudioContext(2, Math.floor(sampleRate * duration), sampleRate);

          // Decode base64 to audio buffers
          const buffers = {};
          for (const [name, b64] of Object.entries(window.audioData)) {
            const bin = atob(b64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const standardCtx = new AudioContext();
            buffers[name] = await standardCtx.decodeAudioData(bytes.buffer.slice(0));
            standardCtx.close();
          }

          // Create a synthetic corridor reverb impulse
          const reverbTime = 2.4;
          const reverbBuffer = actx.createBuffer(2, Math.floor(sampleRate * reverbTime), sampleRate);
          for (let ch = 0; ch < 2; ch++) {
            const data = reverbBuffer.getChannelData(ch);
            for (let i = 0; i < data.length; i++) {
              const decay = Math.exp(-i / (sampleRate * 0.42));
              data[i] = ((Math.random() * 2 - 1) * decay) * (ch === 0 ? 0.95 : 1.05);
            }
          }
          const convolver = actx.createConvolver();
          convolver.buffer = reverbBuffer;

          const dryGain = actx.createGain();
          dryGain.gain.value = 0.55;
          const wetGain = actx.createGain();
          wetGain.gain.value = 0.45;

          convolver.connect(wetGain);
          wetGain.connect(actx.destination);
          dryGain.connect(actx.destination);

          // Schedule 7 deliberate, heavy, slow footsteps pacing down a Victorian corridor
          // Timings: 0.4s, 1.35s, 2.3s, 3.25s, 4.2s, 5.15s, 6.1s
          const stepTimes = [0.4, 1.35, 2.30, 3.25, 4.20, 5.15, 6.10];
          const stepNames = [
            'step_tile_0.mp3',
            'step_tile_2.mp3',
            'step_tile_1.mp3',
            'step_tile_4.mp3',
            'step_tile_3.mp3',
            'step_tile_5.mp3',
            'step_tile_0.mp3'
          ];

          stepTimes.forEach((time, idx) => {
            const src = actx.createBufferSource();
            src.buffer = buffers[stepNames[idx]];
            // Pitch down slightly for heavy, ominous boots (0.82 to 0.90)
            src.playbackRate.value = 0.82 + (idx % 3) * 0.035;

            // Stereo panning moving slowly from right (+0.35) to left (-0.35)
            const panner = actx.createStereoPanner();
            panner.pan.value = 0.35 - (idx / (stepTimes.length - 1)) * 0.70;

            const stepGain = actx.createGain();
            stepGain.gain.value = 0.75;

            src.connect(panner);
            panner.connect(stepGain);
            stepGain.connect(dryGain);
            stepGain.connect(convolver);

            src.start(time);
          });

          // Add 2 subtle wood creaks underfoot at step 2 and step 5
          const creak1 = actx.createBufferSource();
          creak1.buffer = buffers['creak_0.mp3'];
          creak1.playbackRate.value = 0.75;
          const creak1Gain = actx.createGain();
          creak1Gain.gain.value = 0.35;
          creak1.connect(creak1Gain);
          creak1Gain.connect(dryGain);
          creak1Gain.connect(convolver);
          creak1.start(2.28);

          const creak2 = actx.createBufferSource();
          creak2.buffer = buffers['creak_2.mp3'];
          creak2.playbackRate.value = 0.70;
          const creak2Gain = actx.createGain();
          creak2Gain.gain.value = 0.30;
          creak2.connect(creak2Gain);
          creak2Gain.connect(dryGain);
          creak2Gain.connect(convolver);
          creak2.start(5.12);

          // Render audio
          const rendered = await actx.startRendering();

          // Encode to 16-bit PCM WAV
          const numChannels = rendered.numberOfChannels;
          const length = rendered.length * numChannels * 2;
          const buffer = new ArrayBuffer(44 + length);
          const view = new DataView(buffer);

          const writeString = (offset, string) => {
            for (let i = 0; i < string.length; i++) {
              view.setUint8(offset + i, string.charCodeAt(i));
            }
          };

          writeString(0, 'RIFF');
          view.setUint32(4, 36 + length, true);
          writeString(8, 'WAVE');
          writeString(12, 'fmt ');
          view.setUint32(16, 16, true);
          view.setUint16(20, 1, true); // PCM
          view.setUint16(22, numChannels, true);
          view.setUint32(24, sampleRate, true);
          view.setUint32(28, sampleRate * numChannels * 2, true);
          view.setUint16(32, numChannels * 2, true);
          view.setUint16(34, 16, true);
          writeString(36, 'data');
          view.setUint32(40, length, true);

          // Interleave channels
          const ch0 = rendered.getChannelData(0);
          const ch1 = rendered.getChannelData(1);
          let offset = 44;
          for (let i = 0; i < rendered.length; i++) {
            const s0 = Math.max(-1, Math.min(1, ch0[i]));
            const s1 = Math.max(-1, Math.min(1, ch1[i]));
            view.setInt16(offset, s0 < 0 ? s0 * 0x8000 : s0 * 0x7FFF, true);
            view.setInt16(offset + 2, s1 < 0 ? s1 * 0x8000 : s1 * 0x7FFF, true);
            offset += 4;
          }

          // Return base64 WAV
          const u8 = new Uint8Array(buffer);
          let binary = '';
          const chunkSize = 8192;
          for (let i = 0; i < u8.length; i += chunkSize) {
            binary += String.fromCharCode.apply(null, u8.subarray(i, i + chunkSize));
          }
          return btoa(binary);
        };
      </script></body></html>
    `

    await send('Page.navigate', { url: `data:text/html;base64,${Buffer.from(html).toString('base64')}` })
    await sleep(2000)

    console.log('Rendering footsteps audio in Chrome...')
    const evalRes = await send('Runtime.evaluate', {
      expression: 'window.renderFootsteps()',
      awaitPromise: true,
      returnByValue: true,
    })

    if (evalRes?.result?.value) {
      const wavBuf = Buffer.from(evalRes.result.value, 'base64')
      fs.writeFileSync(OUT_FILE, wavBuf)
      console.log('Successfully written WAV file:', OUT_FILE, 'Size:', wavBuf.length)
    } else {
      console.error('Failed to get WAV result:', evalRes)
    }
  } catch (err) {
    console.error('Error:', err)
  } finally {
    chrome.kill()
  }
}

main().catch(console.error)

