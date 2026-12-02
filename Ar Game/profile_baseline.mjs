import { preview } from 'vite'
import { spawn } from 'child_process'
import http from 'http'
import https from 'https'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PREVIEW_PORT = 4178
const DEBUG_PORT = 9231
const URL = `https://127.0.0.1:${PREVIEW_PORT}/`
const USER_DATA_DIR = path.resolve(__dirname, '.chrome-test-profile-perf')

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitForServer(retries = 25) {
  for (let i = 0; i < retries; i++) {
    try {
      const ok = await new Promise((resolve) => {
        const req = https.get(URL, { rejectUnauthorized: false }, (res) => {
          resolve(res.statusCode === 200)
        })
        req.on('error', () => resolve(false))
      })
      if (ok) return true
    } catch {}
    await sleep(400)
  }
  return false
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

async function profile() {
  let server = null
  let chrome = null
  let cdp = null

  try {
    server = await preview({
      preview: {
        port: PREVIEW_PORT,
        strictPort: true,
      },
    })
    await waitForServer(20)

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
        '--disable-gpu',
        '--ignore-certificate-errors',
        '--allow-insecure-localhost',
        '--window-size=1280,720',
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

    const pageTarget = targets.find((t) => t.type === 'page')
    cdp = new SimpleCDP(pageTarget.webSocketDebuggerUrl)
    await cdp.connect()

    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')
    await cdp.send('Security.enable')
    await cdp.send('Security.setIgnoreCertificateErrors', { ignore: true })

    await cdp.send('Page.navigate', { url: URL })
    await sleep(3500)

    await cdp.evaluate(`
      new Promise((resolve) => {
        const t0 = Date.now();
        const tick = () => {
          const btn = document.querySelector('#play-desktop-btn');
          if (btn) {
            btn.click();
            resolve(true);
            return;
          }
          if (Date.now() - t0 > 8000) {
            resolve(false);
            return;
          }
          setTimeout(tick, 100);
        };
        tick();
      })
    `)
    await sleep(2500)

    const stats = await cdp.evaluate(`
      (() => {
        const scene = window.__SCENE__;
        const camera = window.__CAMERA__;
        if (!scene) return { error: 'no_scene' };

        let totalObjects = 0;
        let totalMeshes = 0;
        let totalLights = 0;
        let totalPoints = 0;
        let totalTriangles = 0;
        let uniqueGeometries = new Set();
        let uniqueMaterials = new Set();
        let uniqueTextures = new Set();
        let lightList = [];

        scene.traverse((obj) => {
          totalObjects++;
          if (obj.isMesh) {
            totalMeshes++;
            if (obj.geometry) {
              uniqueGeometries.add(obj.geometry.id);
              if (obj.geometry.index) {
                totalTriangles += obj.geometry.index.count / 3;
              } else if (obj.geometry.attributes && obj.geometry.attributes.position) {
                totalTriangles += obj.geometry.attributes.position.count / 3;
              }
            }
            if (obj.material) {
              if (Array.isArray(obj.material)) {
                obj.material.forEach((m) => {
                  uniqueMaterials.add(m.id);
                  if (m.map) uniqueTextures.add(m.map.id);
                });
              } else {
                uniqueMaterials.add(obj.material.id);
                if (obj.material.map) uniqueTextures.add(obj.material.map.id);
              }
            }
          }
          if (obj.isLight) {
            totalLights++;
            lightList.push({
              type: obj.type,
              color: obj.color ? '#' + obj.color.getHexString() : 'unknown',
              intensity: obj.intensity,
              distance: obj.distance,
              castShadow: !!obj.castShadow
            });
          }
          if (obj.isPoints) {
            totalPoints++;
          }
        });

        // Sample frame render stats from gl.info
        const rendererInfo = (() => {
          const gl = window.__GL__;
          if (gl && gl.info) {
            return {
              calls: gl.info.render.calls,
              triangles: gl.info.render.triangles,
              lines: gl.info.render.lines,
              points: gl.info.render.points,
              frame: gl.info.render.frame,
              geometries: gl.info.memory.geometries,
              textures: gl.info.memory.textures,
              programs: gl.info.programs ? gl.info.programs.length : -1
            };
          }
          return null;
        })();

        return {
          totalObjects,
          totalMeshes,
          totalLights,
          totalPoints,
          estimatedTriangles: Math.round(totalTriangles),
          uniqueGeometriesCount: uniqueGeometries.size,
          uniqueMaterialsCount: uniqueMaterials.size,
          uniqueTexturesCount: uniqueTextures.size,
          lights: lightList,
          rendererInfo
        };
      })()
    `)

    console.log('=== PERFORMANCE BASELINE AUDIT ===')
    console.log(JSON.stringify(stats, null, 2))

  } catch (err) {
    console.error('Error in profile:', err)
  } finally {
    if (cdp) cdp.close()
    if (chrome) chrome.kill()
    if (server) await server.close()
  }
}

profile()
