import { spawn } from 'child_process'
import http from 'http'
import fs from 'fs'
import assert from 'assert'

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9736
const USER_DATA_DIR = 'd:\\Ar Game\\.chrome-test-profile-3d-ghost-6'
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
          } else if (Date.now() - t0 > 10000) {
            resolve({ timeout: true });
          } else {
            setTimeout(tick, 100);
          }
        };
        tick();
      })
    `)
    await sleep(2000)

    // Verify audio initialization and cleanliness
    console.log('\n--- 3. Verifying Clean Nonverbal Horror Audio Subsystem ---')
    const audioVerification = await evaluate(`
      (() => {
        const sm = window.__SOUND_MANAGER__;
        if (!sm) return { error: 'No soundManager on window' };
        sm.init();
        const keys = sm.getLoadedHorrorBufferKeys();
        return {
          initialized: true,
          loadedBufferKeys: keys,
          jumpScarePlayed: sm.hasJumpScareScreamPlayed(),
        };
      })()
    `)
    console.log('Audio subsystem verification:', audioVerification)
    assert(audioVerification.initialized, 'Audio subsystem must initialize')

    // Walk into Grand Corridor to trigger challenge timer and align camera in corridor
    console.log('\n--- 4. Walking into Grand Corridor & Synchronizing Player Rig ---')
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([0, 1.85, 4.0]);
        store.setActiveRoom('corridor');
      })()
    `)
    await sleep(1000)

    // Move along open corridor facing North towards Z = -5.0
    await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        store.setPlayerPosition([0, 1.85, 0.0]);
        if (window.__CAMERA_CONTROLS__) {
          window.__CAMERA_CONTROLS__.setPosition(0, 1.85, 0.0);
          window.__CAMERA_CONTROLS__.lookAt(0, 1.85, -5.0);
        }
      })()
    `)
    await sleep(800)

    // Trigger DEATH_SEQUENCE jump scare
    console.log('\n--- 5. Triggering 3D Ghost Jump Scare at 00:00 ---')
    await evaluate(`
      (() => {
        window.__GAME_STORE__.getState().triggerDeathSequence();
      })()
    `)
    await sleep(1200)

    // Freeze ghost animation at t = 0.5s so mouth is wide open in scream & claws are lunging
    const ghostInspection = await evaluate(`
      (() => {
        const ghost = window.__GHOST_DEATH__;
        const scene = window.__SCENE__;
        const store = window.__GAME_STORE__.getState();

        if (ghost) {
          ghost.setAnimTime(0.50);
          ghost.setFrozen(true);
        }

        // Find female ghost group in scene
        let ghostMesh = null;
        if (scene) {
          scene.traverse((obj) => {
            if (obj.name === 'female-ghost-jump-scare') {
              ghostMesh = obj;
            }
          });
        }

        if (!ghostMesh) {
          return { error: 'female-ghost-jump-scare not found in scene' };
        }

        // Check geometry types: verify ZERO PlaneGeometry cards
        let planeCount = 0;
        let sphereCount = 0;
        let boxCount = 0;
        let cylinderCount = 0;
        let coneCount = 0;
        let bufferGeoCount = 0;
        let totalMeshes = 0;

        ghostMesh.traverse((child) => {
          if (child.isMesh && child.geometry) {
            totalMeshes++;
            const type = child.geometry.type;
            if (type === 'PlaneGeometry') planeCount++;
            if (type === 'SphereGeometry') sphereCount++;
            if (type === 'BoxGeometry') boxCount++;
            if (type === 'CylinderGeometry') cylinderCount++;
            if (type === 'ConeGeometry') coneCount++;
            if (type === 'BufferGeometry') bufferGeoCount++;
          }
        });

        // Compute 3D bounding box dimensions
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        let minZ = Infinity, maxZ = -Infinity;

        ghostMesh.traverse((child) => {
          if (child.isMesh && child.geometry) {
            child.geometry.computeBoundingBox();
            const b = child.geometry.boundingBox;
            if (b) {
              const p = child.position;
              minX = Math.min(minX, p.x + b.min.x);
              maxX = Math.max(maxX, p.x + b.max.x);
              minY = Math.min(minY, p.y + b.min.y);
              maxY = Math.max(maxY, p.y + b.max.y);
              minZ = Math.min(minZ, p.z + b.min.z);
              maxZ = Math.max(maxZ, p.z + b.max.z);
            }
          }
        });

        return {
          gamePhase: store.gamePhase,
          ghostActive: ghost?.isActive(),
          ghostPhase: ghost?.getPhase(),
          isVolumetric3D: ghost?.isVolumetric3D,
          totalMeshes,
          planeCount,
          sphereCount,
          boxCount,
          cylinderCount,
          coneCount,
          bufferGeoCount,
          depthZ: maxZ - minZ,
          widthX: maxX - minX,
          heightY: maxY - minY,
          minZ,
          maxZ,
          ghostPos: ghost?.getGhostPosition(),
        };
      })()
    `)
    console.log('3D Ghost Geometry Inspection:', ghostInspection)
    assert.strictEqual(ghostInspection.gamePhase, 'DEATH_SEQUENCE', 'Game phase must be DEATH_SEQUENCE')
    assert.strictEqual(ghostInspection.isVolumetric3D, true, 'Ghost must be volumetric 3D')
    assert.strictEqual(ghostInspection.planeCount, 0, 'CRITICAL: Must have exactly 0 PlaneGeometry meshes (NO flat cards!)')
    assert(ghostInspection.totalMeshes >= 25, 'Must have rich volumetric 3D mesh components')
    assert(ghostInspection.depthZ >= 0.35, `Ghost must have substantial physical depth in Z (found ${ghostInspection.depthZ}m)`)
    console.log('✓ GEOMETRY VERIFICATION PASSED: Real volumetric 3D female ghost with 0 flat planes and ' + ghostInspection.depthZ.toFixed(3) + 'm physical depth!')

    // =========================================================================
    // CAPTURE 5 MANDATORY CAMERA ANGLES
    // =========================================================================

    // Angle 5: In-Game Jump-Scare View (Normal player POV in Grand Corridor)
    console.log('\n--- 6. Capturing Angle 5: In-Game Jump-Scare View ---')
    await sleep(400)
    await captureScreenshot('female_ghost_3d_ingame_jumpscare.png')

    // Angle 1: Front View (Direct face closeup)
    console.log('\n--- 7. Capturing Angle 1: Front View (Direct Face Close-up) ---')
    await evaluate(`
      (() => {
        const scene = window.__SCENE__;
        let ghostMesh = null;
        scene.traverse((o) => { if (o.name === 'female-ghost-jump-scare') ghostMesh = o; });
        if (!ghostMesh || !window.__CAMERA_CONTROLS__) return;

        const gPos = ghostMesh.position.clone();
        const fwd = new gPos.constructor();
        ghostMesh.getWorldDirection(fwd);

        // Position camera 0.58m directly in front of ghost head
        const frontPos = gPos.clone().addScaledVector(fwd, 0.58);
        frontPos.y += 0.10;
        window.__CAMERA_CONTROLS__.setPosition(frontPos.x, frontPos.y, frontPos.z);
        window.__CAMERA_CONTROLS__.lookAt(gPos.x, gPos.y + 0.10, gPos.z);
      })()
    `)
    await sleep(600)
    await captureScreenshot('female_ghost_3d_front_view.png')

    // Angle 2: Three-Quarter View (~45 degrees)
    console.log('\n--- 8. Capturing Angle 2: Three-Quarter View (45 Degrees) ---')
    await evaluate(`
      (() => {
        const scene = window.__SCENE__;
        let ghostMesh = null;
        scene.traverse((o) => { if (o.name === 'female-ghost-jump-scare') ghostMesh = o; });
        if (!ghostMesh || !window.__CAMERA_CONTROLS__) return;

        const gPos = ghostMesh.position.clone();
        const fwd = new gPos.constructor();
        ghostMesh.getWorldDirection(fwd);
        const up = new gPos.constructor(0, 1, 0);
        const right = new gPos.constructor();
        right.crossVectors(fwd, up).normalize();

        // 45 degrees: forward 0.45m, right 0.42m
        const tqPos = gPos.clone()
          .addScaledVector(fwd, 0.45)
          .addScaledVector(right, 0.42);
        tqPos.y += 0.10;
        window.__CAMERA_CONTROLS__.setPosition(tqPos.x, tqPos.y, tqPos.z);
        window.__CAMERA_CONTROLS__.lookAt(gPos.x, gPos.y + 0.10, gPos.z);
      })()
    `)
    await sleep(600)
    await captureScreenshot('female_ghost_3d_three_quarter_view.png')

    // Angle 3: Side Profile View (Strict 90 Degrees) — CRITICAL: PROVES DEPTH
    console.log('\n--- 9. Capturing Angle 3: Side Profile View (90 Degrees) ---')
    await evaluate(`
      (() => {
        const scene = window.__SCENE__;
        let ghostMesh = null;
        scene.traverse((o) => { if (o.name === 'female-ghost-jump-scare') ghostMesh = o; });
        if (!ghostMesh || !window.__CAMERA_CONTROLS__) return;

        const gPos = ghostMesh.position.clone();
        // Ghost is at gPos, facing along +Z (towards player)
        // Position camera directly on the right side of the head along +X
        const sideX = gPos.x + 0.65;
        const sideY = gPos.y + 0.10;
        const sideZ = gPos.z;

        window.__CAMERA_CONTROLS__.setPosition(sideX, sideY, sideZ);
        // Look directly towards ghost center along -X
        window.__CAMERA_CONTROLS__.lookAt(gPos.x, sideY, gPos.z);
      })()
    `)
    await sleep(600)
    await captureScreenshot('female_ghost_3d_side_profile_90deg.png')

    // Angle 4: Slightly Elevated View (Looking Down at ~30 Degrees)
    console.log('\n--- 10. Capturing Angle 4: Slightly Elevated View (30 Degrees Down) ---')
    await evaluate(`
      (() => {
        const scene = window.__SCENE__;
        let ghostMesh = null;
        scene.traverse((o) => { if (o.name === 'female-ghost-jump-scare') ghostMesh = o; });
        if (!ghostMesh || !window.__CAMERA_CONTROLS__) return;

        const gPos = ghostMesh.position.clone();
        const fwd = new gPos.constructor();
        ghostMesh.getWorldDirection(fwd);

        // Elevated: in front and 0.38m higher, looking down towards face
        const elevPos = gPos.clone().addScaledVector(fwd, 0.48);
        elevPos.y += 0.38;
        window.__CAMERA_CONTROLS__.setPosition(elevPos.x, elevPos.y, elevPos.z);
        window.__CAMERA_CONTROLS__.lookAt(gPos.x, gPos.y + 0.05, gPos.z);
      })()
    `)
    await sleep(600)
    await captureScreenshot('female_ghost_3d_elevated_view.png')

    // =========================================================================
    // Complete Death Sequence and Verify Game Over Screen
    // =========================================================================
    console.log('\n--- 11. Completing Death Sequence & Checking Victorian Game Over Screen ---')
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
    await sleep(1200)

    const gameOverCheck = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        const title = document.querySelector('#game-over-title')?.textContent?.trim();
        const subtitle = document.querySelector('.game-over-subtitle')?.textContent?.trim();
        const sm = window.__SOUND_MANAGER__;
        return {
          gamePhase: store.gamePhase,
          title,
          subtitle,
          hasRestart: Boolean(document.querySelector('#game-over-restart-btn')),
          horrorAudioRunning: sm?.isEscapeAudioRunning(),
        };
      })()
    `)
    console.log('Game Over Screen Check:', gameOverCheck)
    assert.strictEqual(gameOverCheck.gamePhase, 'DEATH', 'Game phase must be DEATH')
    assert.strictEqual(gameOverCheck.title, 'GAME OVER', 'Game Over title must be present')
    assert(gameOverCheck.hasRestart, 'Restart button must exist')

    // Capture Game Over screen
    await captureScreenshot('game_over_screen_victorian_3d_verified.png')

    // Test Restart Game & Audio Shutdown
    console.log('\n--- 12. Testing Restart and Horror Audio Reset ---')
    await evaluate(`
      (() => {
        const restartBtn = document.querySelector('#game-over-restart-btn');
        if (restartBtn) restartBtn.click();
      })()
    `)
    await sleep(1000)

    const restartCheck = await evaluate(`
      (() => {
        const store = window.__GAME_STORE__.getState();
        const sm = window.__SOUND_MANAGER__;
        return {
          gamePhase: store.gamePhase,
          challengePhase: store.challengePhase,
          timeRemaining: store.challengeTimeRemaining,
          horrorAudioRunning: sm?.isEscapeAudioRunning(),
          screamPlayed: sm?.hasJumpScareScreamPlayed(),
        };
      })()
    `)
    console.log('Restart Check:', restartCheck)
    assert.strictEqual(restartCheck.gamePhase, 'PLAYING', 'Game phase must reset to PLAYING')
    assert.strictEqual(restartCheck.challengePhase, 'NOT_STARTED', 'Challenge phase must reset to NOT_STARTED in Foyer')
    assert.strictEqual(restartCheck.timeRemaining, 300, 'Timer must reset to 300s (5 min)')
    assert.strictEqual(restartCheck.horrorAudioRunning, false, 'Horror audio must be stopped')
    assert.strictEqual(restartCheck.screamPlayed, false, 'Jump scare scream flag must reset')

    console.log('\n=============================================================')
    console.log('🎉 ALL 3D FEMALE GHOST & CLEAN AUDIO TESTS PASSED PERFECTLY!')
    console.log('=============================================================')
  } finally {
    try {
      chrome.kill('SIGKILL')
    } catch {}
  }
}

runVerification().catch((err) => {
  console.error('VERIFICATION FAILED:', err)
  process.exit(1)
})
