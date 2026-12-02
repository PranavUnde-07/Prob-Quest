import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 5173
const DEBUG_PORT = 9245
const URL = `https://localhost:${PORT}/`
const USER_DATA_DIR = path.resolve(__dirname, '.chrome-test-audit-perf')

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitForChromeVersion(port, timeoutMs = 12000) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeoutMs) {
    try {
      const ok = await new Promise((resolve) => {
        const req = http.get(`http://127.0.0.1:${port}/json/version`, (res) => {
          let buf = ''
          res.on('data', (c) => (buf += c))
          res.on('end', () => resolve(res.statusCode === 200))
        })
        req.on('error', () => resolve(false))
      })
      if (ok) return true
    } catch {}
    await sleep(350)
  }
  return false
}

class SimpleCDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl)
    this.id = 1
    this.callbacks = new Map()
  }

  async connect(timeoutMs = 6000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('CDP WebSocket connect timeout')), timeoutMs)
      this.ws.onopen = () => {
        clearTimeout(timer)
        resolve()
      }
      this.ws.onerror = (e) => {
        clearTimeout(timer)
        reject(e)
      }
      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.id && this.callbacks.has(msg.id)) {
            const cb = this.callbacks.get(msg.id)
            this.callbacks.delete(msg.id)
            cb(msg.result, msg.error)
          } else if (msg.method && typeof this.onEvent === 'function') {
            this.onEvent(msg.method, msg.params)
          }
        } catch (err) {
          console.warn('Malformed CDP message:', err)
        }
      }
    })
  }

  async send(method, params = {}, timeoutMs = 25000) {
    return new Promise((resolve, reject) => {
      const id = this.id++
      const timer = setTimeout(() => {
        this.callbacks.delete(id)
        reject(new Error(`CDP command '${method}' timed out after ${timeoutMs}ms`))
      }, timeoutMs)

      this.callbacks.set(id, (res, err) => {
        clearTimeout(timer)
        if (err) reject(err)
        else resolve(res)
      })

      try {
        this.ws.send(JSON.stringify({ id, method, params }))
      } catch (err) {
        clearTimeout(timer)
        this.callbacks.delete(id)
        reject(err)
      }
    })
  }

  async evaluate(expression, timeoutMs = 25000) {
    const res = await this.send(
      'Runtime.evaluate',
      {
        expression,
        returnByValue: true,
        awaitPromise: true,
      },
      timeoutMs
    )
    if (res?.exceptionDetails) {
      throw new Error(`Evaluation Exception: ${JSON.stringify(res.exceptionDetails)}`)
    }
    return res?.result?.value
  }

  close() {
    try {
      this.ws.close()
    } catch {}
  }
}

async function runAudit() {
  let chrome = null
  let cdp = null

  try {
    if (!fs.existsSync(USER_DATA_DIR)) {
      fs.mkdirSync(USER_DATA_DIR, { recursive: true })
    }

    chrome = spawn(
      CHROME_PATH,
      [
        `--remote-debugging-port=${DEBUG_PORT}`,
        `--user-data-dir=${USER_DATA_DIR}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--headless=new',
        '--no-sandbox',
        '--disable-extensions',
        '--ignore-certificate-errors',
        '--allow-insecure-localhost',
        '--disable-web-security',
        '--window-size=1280,720',
        URL,
      ],
      { stdio: 'ignore' }
    )

    await waitForChromeVersion(DEBUG_PORT, 12000)

    const targets = await new Promise((resolve, reject) => {
      http.get(`http://127.0.0.1:${DEBUG_PORT}/json`, (res) => {
        let body = ''
        res.on('data', (c) => (body += c))
        res.on('end', () => resolve(JSON.parse(body)))
      }).on('error', reject)
    })

    const pageTarget = targets.find((t) => t.type === 'page' && t.url.includes('5173')) || targets.find((t) => t.type === 'page')
    cdp = new SimpleCDP(pageTarget.webSocketDebuggerUrl)
    await cdp.connect()

    cdp.onEvent = (method, params) => {
      if (method === 'Runtime.consoleAPICalled') {
        const text = params.args ? params.args.map((a) => a.value || JSON.stringify(a)).join(' ') : ''
        console.log(`[Browser Console ${params.type}]: ${text}`)
      }
      if (method === 'Runtime.exceptionThrown') {
        console.error(`[Browser Exception]: ${params.exceptionDetails?.text} ${params.exceptionDetails?.exception?.description || ''}`)
      }
    }

    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')
    await cdp.send('Security.enable')
    await cdp.send('Security.setIgnoreCertificateErrors', { ignore: true })

    // Wait until game bundle and store are initialized
    const startWait = Date.now()
    let ready = false
    while (Date.now() - startWait < 15000) {
      try {
        const diag = await cdp.evaluate('(() => ({ store: typeof window.__GAME_STORE__, cam: typeof window.__CAMERA__, href: window.location.href }))()')
        if (diag?.store === 'function' && diag?.cam === 'object') {
          ready = true
          break
        }
        console.log('Waiting for init, current state:', JSON.stringify(diag))
      } catch (err) {
        console.log('Evaluate error during wait:', err.message)
      }
      await sleep(1000)
    }
    if (!ready) {
      console.warn('Timed out waiting for window.__GAME_STORE__ and window.__CAMERA__')
    }
    await sleep(1000)

    // 1. Audit Start Screen State
    console.log('\n--- 1. START SCREEN AUDIT ---')
    const startScreenAudit = await cdp.evaluate(`
      (() => {
        const cam = window.__CAMERA__;
        const store = window.__GAME_STORE__?.getState();
        const vrPlayer = window.__VR_PLAYER__;
        return {
          cameraPos: cam ? [cam.position.x, cam.position.y, cam.position.z] : null,
          cameraRot: cam ? [cam.rotation.x, cam.rotation.y, cam.rotation.z] : null,
          storePlayerPos: store ? store.playerPosition : null,
          storeRotY: store ? store.playerRotationY : null,
          storeGameStarted: store ? store.gameStarted : null,
          vrOriginPos: vrPlayer ? vrPlayer.getOriginPosition() : null
        };
      })()
    `)
    console.log('Start Screen State:', JSON.stringify(startScreenAudit, null, 2))

    // 2. Start Game and track immediate frame-by-frame camera positions for 20 frames
    console.log('\n--- 2. START GAME CAMERA POP & JUMP TRACKING ---')
    const frameTracking = await cdp.evaluate(`
      new Promise((resolve) => {
        const cam = window.__CAMERA__;
        const store = window.__GAME_STORE__;
        const samples = [];
        
        let frameCount = 0;
        const onFrame = () => {
          frameCount++;
          const curPos = cam ? [Number(cam.position.x.toFixed(3)), Number(cam.position.y.toFixed(3)), Number(cam.position.z.toFixed(3))] : null;
          const curRot = cam ? [Number(cam.rotation.x.toFixed(3)), Number(cam.rotation.y.toFixed(3)), Number(cam.rotation.z.toFixed(3))] : null;
          const pPos = store ? store.getState().playerPosition : null;
          samples.push({ frame: frameCount, camPos: curPos, camRot: curRot, storePos: pPos });
          if (frameCount < 20) {
            requestAnimationFrame(onFrame);
          } else {
            resolve(samples);
          }
        };

        // Click Start Button
        const btn = document.querySelector('#play-desktop-btn');
        if (btn) btn.click();
        requestAnimationFrame(onFrame);
      })
    `)
    console.log('Immediate 20 Frames after Clicking Start:')
    console.table(frameTracking)

    // Check for popping in frameTracking
    const yValues = frameTracking.map(f => f.camPos ? f.camPos[1] : 0)
    const yMin = Math.min(...yValues)
    const yMax = Math.max(...yValues)
    const yDelta = yMax - yMin
    console.log(`Camera Y Variance: min=${yMin}, max=${yMax}, delta=${yDelta.toFixed(3)}m`)
    if (yDelta > 0.1) {
      console.log('⚠️ CAMERA VERTICAL POPPING DETECTED ON START!')
    }

    const rotYValues = frameTracking.map(f => f.camRot ? f.camRot[1] : 0)
    console.log(`Camera RotY start=${rotYValues[0]}, end=${rotYValues[rotYValues.length - 1]}`)
    if (Math.abs(rotYValues[0] - rotYValues[rotYValues.length - 1]) > 1.0) {
      console.log('⚠️ CAMERA ROTATION SNAP/FLIP DETECTED ON START!')
    }

    // 3. Teleport to Study and observe Y position
    console.log('\n--- 3. TELEPORT TO STUDY (CHECKING TY=1.85 BUG) ---')
    const teleportTracking = await cdp.evaluate(`
      new Promise((resolve) => {
        const store = window.__GAME_STORE__;
        const cam = window.__CAMERA__;
        store.getState().setPlayerPosition([-6, 1.85, 3.5], 0);
        store.getState().setActiveRoom('study');

        const samples = [];
        let count = 0;
        const step = () => {
          count++;
          samples.push({
            frame: count,
            camY: Number(cam.position.y.toFixed(3)),
            camPos: [Number(cam.position.x.toFixed(3)), Number(cam.position.y.toFixed(3)), Number(cam.position.z.toFixed(3))]
          });
          if (count < 15) {
            requestAnimationFrame(step);
          } else {
            resolve(samples);
          }
        };
        requestAnimationFrame(step);
      })
    `)
    console.log('Teleport frames:')
    console.table(teleportTracking)
    const teleYVals = teleportTracking.map(t => t.camY)
    console.log(`Teleport Y min=${Math.min(...teleYVals)}, max=${Math.max(...teleYVals)}, diff=${(Math.max(...teleYVals) - Math.min(...teleYVals)).toFixed(3)}`)
    if (Math.max(...teleYVals) > 2.0) {
      console.log('⚠️ BUG CONFIRMED: Camera jumped above 2.0m during teleport/position change!')
    }

    // 4. Measure Frame Times, Spikes, and Draw Calls across Rooms
    console.log('\n--- 4. MEASURING FRAME TIMES & DRAW CALLS ACROSS ROOMS ---')
    const roomMetrics = await cdp.evaluate(`
      (async () => {
        const store = window.__GAME_STORE__;
        const gl = window.__GL__;
        const rooms = [
          { name: 'foyer', pos: [0, 1.85, 11] },
          { name: 'corridor', pos: [0, 1.85, 0] },
          { name: 'study', pos: [-6, 1.85, 3.5] },
          { name: 'parlor', pos: [6, 1.85, 3.5] },
          { name: 'dining', pos: [-6, 1.85, -4] },
          { name: 'lab', pos: [6, 1.85, -4] },
          { name: 'bedroom', pos: [0, 1.85, -12] }
        ];

        const results = [];

        for (const r of rooms) {
          store.getState().setPlayerPosition(r.pos);
          store.getState().setActiveRoom(r.name);
          await new Promise(res => setTimeout(res, 400)); // allow scene to settle

          // Sample 60 frames
          const frameTimes = [];
          let lastTime = performance.now();
          let sampleCalls = 0;
          let sampleTriangles = 0;

          if (gl?.info) {
            gl.info.autoReset = false;
          }

          for (let f = 0; f < 60; f++) {
            if (gl?.info) gl.info.reset();
            await new Promise(res => requestAnimationFrame(res));
            const now = performance.now();
            frameTimes.push(now - lastTime);
            lastTime = now;
            if (gl?.info?.render) {
              sampleCalls = Math.max(sampleCalls, gl.info.render.calls);
              sampleTriangles = Math.max(sampleTriangles, gl.info.render.triangles);
            }
          }

          if (gl?.info) {
            gl.info.autoReset = true;
          }

          // Discard first frame (warmup)
          const valid = frameTimes.slice(1);
          valid.sort((a, b) => a - b);
          const avg = valid.reduce((a, b) => a + b, 0) / valid.length;
          const p95 = valid[Math.floor(valid.length * 0.95)];
          const max = valid[valid.length - 1];
          const spikes = valid.filter(t => t > 33.3).length; // >30fps drop

          results.push({
            room: r.name,
            avgFrameTimeMs: Number(avg.toFixed(2)),
            fps: Number((1000 / avg).toFixed(1)),
            p95Ms: Number(p95.toFixed(2)),
            maxMs: Number(max.toFixed(2)),
            spikesOver33ms: spikes,
            drawCalls: sampleCalls,
            triangles: sampleTriangles
          });
        }

        return results;
      })()
    `)
    console.table(roomMetrics)

  } catch (err) {
    console.error('Audit error:', err)
  } finally {
    if (cdp) cdp.close()
    if (chrome) chrome.kill()
  }
}

runAudit()
