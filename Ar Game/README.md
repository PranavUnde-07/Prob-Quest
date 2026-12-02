# Probability House

**Solve the odds. Outlast the house.**

Probability House is a 3D first-person educational horror and escape-room game built with modern web technologies for desktop browsers and WebXR-capable VR headsets. Set inside an atmospheric Victorian mansion, the game weaves probability theory into hands-on 3D experiments, puzzle-gated chamber progression, spatialized psychological horror, and time-critical survival gameplay.

---

## Table of Contents

- [Introduction](#introduction)
- [Gameplay Overview](#gameplay-overview)
- [Five Probability Challenge Rooms](#five-probability-challenge-rooms)
- [Horror & Audio System](#horror--audio-system)
- [Technology Stack](#technology-stack)
- [Desktop & Meta Quest VR Support](#desktop--meta-quest-vr-support)
- [Installation & Local Development](#installation--local-development)
- [Project Structure](#project-structure)
- [Screenshots & Visuals](#screenshots--visuals)
- [Audio Attribution & Asset Credits](#audio-attribution--asset-credits)
- [Development & Testing](#development--testing)
- [Future Improvements](#future-improvements)
- [Project Information](#project-information)

---

## Introduction

Probability House blends **probability education**, **3D exploration**, and **psychological horror** into an interactive escape-room experience:

- **Educational Probability Concepts**: Players test dice, playing cards, urn sampling, compound independent events, and Bayesian inference directly on tactile 3D apparatuses before answering conceptual questions.
- **3D Exploration & Environmental Storytelling**: A seven-zone Victorian mansion with gaslight sconces, candelabras, antique furnishings, portraits, and physical doorways rewards careful observation.
- **Puzzle-Based Progression**: Each solved chamber manifests an animated Golden Key that unlocks the next sealed room, culminating in the Master Bedchamber Vault.
- **Time-Based Survival Gameplay**: Crossing into the Grand Corridor starts a 10-minute mansion countdown. Failing to escape in time triggers a 1-minute Final Escape sequence pursued by an intensifying supernatural presence.
- **Desktop & WebXR Interaction**: Designed to run smoothly with keyboard/mouse on desktop browsers as well as WebXR controller rays and hand tracking in Meta Quest Browser.

---

## Gameplay Overview

### Entrance Foyer — *The Probability Workshop*
Players spawn inside the **Entrance Foyer** (*The Learning Lobby*), a non-timed tutorial and exploration hall containing:
- **Five Interactive Workstations**: Practice stations covering Dice (`I`), Cards (`II`), Urn Sampling (`III`), Coin & Dice (`IV`), and Bayesian Investigation (`V`).
- **Dockable Tutorial Board**: Displays six structured probability lessons and a five-question Mastery Check.
- **Grand Corridor Double Doors**: Opening and passing through the north double doors into the Grand Corridor begins the global challenge timer. The Foyer remains accessible throughout the run if you step back out.

### Golden Key Progression & Locked Chambers
- Only **Room 1 (The Study & Library)** is unlocked initially; Rooms 2 through 5 and the Master Vault are sealed behind locked doors.
- Clearing a chamber manifests a physical 3D **Golden Key** (`GoldenKeyReward`) that travels from the puzzle station to the next chamber's door and unlocks it.
- Each chamber includes a world-space question board, interactive answer plaques, on-demand hints, and worked mathematical explanations.

### Timers, Final Escape & Endings
- **10-Minute Room Challenge**: Begins upon entering the Grand Corridor and ticks continuously across all rooms (including returns to the Foyer), displayed live on the Corridor digital clock (`MM:SS`).
- **Vault Opening & Victory Ending**: Solving Room 5's Bayesian challenge manifests the final Golden Key, rotates the concentric vault tumbler rings, retracts eight radial locking bolts, and swings open the heavy vault door. Once the opening animation finishes, the global timer freezes and the **Victory** screen appears with **Play Again** and **Close Game** actions.
- **1-Minute Final Escape**: If the 10-minute Room Challenge expires before all five rooms are completed, the game enters a 60-second **Final Escape** phase with heightened horror audio.
- **3D Ghost Death Sequence & Game Over**: If the Final Escape countdown hits `00:00`, a volumetric 3D female apparition triggers an instant jump-scare sequence followed by a blackout fade and the **Game Over** screen, where players can restart or return to the Start Screen.

---

## Five Probability Challenge Rooms

| Room | Chamber Name | Probability Concept | Interactive 3D Apparatus |
| :--- | :--- | :--- | :--- |
| **Room 1** | **The Study & Library** | Single-die sample spaces & empirical frequency | Octagonal dice tray with a physics-driven 3D six-sided die (`PhysicalDie`) and 10-roll frequency tracker |
| **Room 2** | **The Music Parlor** | Standard 52-card deck probability & depletion | Parlor card table (`ParlorCardTable`) with 3D playing cards, shuffle/deal controls, and live remaining-deck tracking |
| **Room 3** | **The Dining Hall** | Urn sampling with & without replacement | Crystal urn containing 4 black and 3 white balls (`TransparentUrn`), silver collection tray, and replacement toggle |
| **Room 4** | **The Alchemist Laboratory** | Compound independent events & inclusion-exclusion | Brass probability machine (`AlchemistMachine`) with dual spinning coin and die wheels and an interactive pull lever |
| **Room 5** | **The Master Bedchamber & Vault** | Bayesian conditional probability (False Positive Paradox) | Vault terminal (`VaultConsole`) with a 1,000-case data board, 3D numeric/fraction keypad (`0–9`, `/`, `C`, `ENTER`), and mechanical vault door |

### Chamber Progression Summary
1. **Room 1 — The Study & Library**: Answer three rounds of single-die questions (*Even number*, *Greater than 4*, *Odd or 6*), then complete a 10-roll physical dice trial to observe experimental vs. theoretical probability before claiming the first Golden Key.
2. **Room 2 — The Music Parlor**: Work through four card-probability rounds (*Ace*, *Heart*, *Face card*, and *Conditional Ace after drawing a non-Ace*) while drawing cards from a full 52-card deck without replacement.
3. **Room 3 — The Dining Hall**: Draw balls from the 7-ball crystal urn across four rounds (*Single Black*, *Two Black without replacement*, *One of each without replacement*, and *Two Black with replacement*) to see how replacement changes the sample space.
4. **Room 4 — The Alchemist Laboratory**: Solve joint and union probability stages (`P(Heads ∩ Even)`, `P(Tails ∩ Odd)`, `P(Heads ∪ Even)`), calibrate the brass machine, and pull the lever to run empirical dual-wheel trials.
5. **Room 5 — The Master Bedchamber & Vault**: Analyze a 1,000-case population where 10 cases are real danger (9 detected, 1 missed) and 990 are harmless (99 false alerts), compute `P(Danger | Alert) = 9 / 108 = 1/12`, and enter an equivalent fraction on the 3D vault keypad to unseal the vault.

---

## Horror & Audio System

### Atmospheric & Visual Horror
- **Victorian Mansion Ambience**: Warm flickering gaslight sconces, candlelight pools, framed portraits, and shadowed corridors contrast with the player's directional flashlight.
- **Spatial Room Occlusion**: Sealed chambers are imperatively culled in `House.tsx` to preserve frame stability while maintaining full physics colliders.
- **Volumetric 3D Female Ghost**: `GhostDeathSequence.tsx` constructs a 3D female apparition with sculpted facial geometry, recessed orbital sockets, an articulated unhinging jaw, draped robes, and lunging skeletal claws. When Final Escape reaches `00:00`, the ghost appears directly in front of the player's view direction (~40ms pop delay, 2.8s sequence) while keeping 6DoF head tracking active.

### Web Audio API & Nonverbal Horror Soundscape
Implemented in `src/audio/soundManager.ts` using the browser **Web Audio API** and static nonverbal audio files in `public/audio/horror/`:
- **Foyer Silence Guarantee**: Ambient sub-bass drones and filtered wind buffers remain disconnected while the player is inside the Entrance Foyer or tutorial mode.
- **Room 3 Female Crying Event**: Entering the Dining Hall for the first time after solving Rooms 1 and 2 triggers a nonverbal plaintive crying cue positioned inside Room 3.
- **Five Escalating Ghost Audio Milestones**: During the 10-minute Room Challenge, five distinct nonverbal female ghost vocalizations trigger at **02:00**, **04:00**, **06:00**, **08:00**, and **10:00** elapsed, progressively moving closer along the corridor and increasing in intensity.
- **Final Escape & Jump Scare Audio**: Entering Final Escape layers continuous weeping and escalating cries/shrieks over the final 60 seconds, culminating in a piercing scream paired with a synthesized sub-bass drop and brass cluster stinger on death.

### Desktop vs. Meta Quest Audio Notes
- **Desktop Audio**: Verified through automated desktop Chromium checks for preloading, Foyer silence, Room 3 crying, milestone timing, and Final Escape triggers.
- **Meta Quest VR Audio**: Uses the same Web Audio API `SoundManager` unlocked on VR session launch. Note that spatialized `PannerNode` (`HRTF`) sound events currently use fixed world coordinates without updating `AudioContext.listener` pose from the HMD camera each frame, and full acoustic behavior on physical Meta Quest headset hardware has not yet been independently verified.

---

## Technology Stack

Dependencies verified from `Ar Game/package.json` and source files:

| Technology | Version / Package | Role in Probability House |
| :--- | :--- | :--- |
| **React** | `react` (`^19.2.8`), `react-dom` | UI overlays (`StartScreen`, `InGameHUD`, `PauseMenu`, `VictoryScreen`, `GameOverScreen`) and component tree |
| **TypeScript** | `typescript` (`~6.0.2`) | Static typing across game state, puzzles, rooms, and XR components |
| **Three.js** | `three` (`^0.186.1`) | 3D rendering, procedural Victorian textures, custom geometries, lighting, and shaders |
| **React Three Fiber** | `@react-three/fiber` (`^9.8.2`) | Declarative Three.js scene graph and per-frame `useFrame` simulation loops |
| **Drei** | `@react-three/drei` (`^10.7.9`) | World-space SDF `<Text>` rendering for question boards, plaques, and workshop signs |
| **React Three XR** | `@react-three/xr` (`^6.6.32`) | WebXR session management (`createXRStore`), `<XROrigin>`, controller locomotion, ray pointers, and hand pointers |
| **Rapier Physics** | `@react-three/rapier` (`^2.2.0`) | Rigid-body physics for player collision capsules, walls, furniture, doors, and physical dice rolling |
| **Zustand** | `zustand` (`^5.0.15`) | Centralized game state (`gameStore.ts`), room progression, doors, timers, and VR state (`xrStore.ts`) |
| **Web Audio API** | Browser native (`soundManager.ts`) | Procedural UI/mechanical sound synthesis, ambient wind/drone nodes, and decoded horror audio buffers |
| **Lucide React** | `lucide-react` (`^1.57.0`) | HUD, start screen, pause, victory, and game-over iconography |
| **Vite + Basic SSL** | `vite` (`^8.3.0`), `@vitejs/plugin-basic-ssl` | Local HTTPS development server (required for WebXR) and production bundling |
| **Oxlint** | `oxlint` (`^1.81.0`) | Fast linting configured in `.oxlintrc.json` |

---

## Desktop & Meta Quest VR Support

### Desktop Browser
Playable in modern desktop browsers using keyboard and mouse:

| Action | Control |
| :--- | :--- |
| **Move** | `W` / `A` / `S` / `D` or Arrow Keys |
| **Sprint** | Hold `Shift` |
| **Look Around** | Click canvas for pointer lock (or click-drag) and move Mouse |
| **Open Doors / Interact** | Left Click or `E` |
| **Toggle Flashlight** | `F` or Flashlight button in the top-right HUD |
| **Mute / Unmute Audio** | Audio button in the top-right HUD (or Pause / Start screen) |
| **Pause / Release Pointer Lock** | `ESC` (or Pause button in the top-right HUD) |

### Meta Quest VR (WebXR)
The Start Screen checks `navigator.xr.isSessionSupported('immersive-vr')` and requires a **secure context (`https://`)**.

| Action | Control |
| :--- | :--- |
| **Locomotion** | Left Controller Thumbstick (smooth movement, 1.8 m/s) |
| **Turn** | Right Controller Thumbstick (`45°` snap turn) |
| **Interact / Select / Teleport** | Controller Ray Pointer or Hand-Tracking Pinch Ray + Trigger / Pinch (`xrStore.ts`) |
| **Toggle Flashlight** | Controller secondary face buttons (`A` / `B` / `X` / `Y`) or the 3D Victorian brass switch positioned at the player's left hip |

**Configured WebXR Optimizations (`src/components/xr/XROptimizer.tsx`)**:
- `local-floor` WebXR reference space for natural standing height
- Fixed foveated rendering (`setFoveation(1.0)`) and `0.88` framebuffer scale factor
- `72Hz` (with `90Hz` fallback) target frame-rate request on session start when supported

**Testing on a Meta Quest Headset over Local Wi-Fi**:
1. Start the HTTPS dev server (`npm run dev`) inside `Ar Game/`.
2. Connect your Meta Quest headset to the same local network.
3. Open **Meta Quest Browser** and navigate to `https://<your-local-ip>:5173/`.
4. Accept the self-signed certificate prompt (`@vitejs/plugin-basic-ssl`) and choose **ENTER IN VR (META QUEST)**.

*Note: Physical headset compatibility and tracking/audio feel may vary across Quest OS and browser versions and should be verified directly on target hardware.*

---

## Installation & Local Development

The Vite application lives inside the `Ar Game/` subdirectory of this repository.

### Prerequisites
- **Node.js**: `^20.19.0` or `>=22.12.0` (required by Vite 8; Node 22 LTS or newer recommended)
- **npm**: Bundled with Node.js

### 1. Clone the Repository
```bash
git clone https://github.com/PranavUnde-07/Prob-Quest.git
cd "Prob-Quest/Ar Game"
```

### 2. Install Dependencies
Using the existing `package-lock.json`:
```bash
npm ci
```
*(Or `npm install` for standard local development.)*

### 3. Start the Development Server
```bash
npm run dev
```
Vite starts an HTTPS server on port `5173` (`host: true` in `vite.config.ts`). Open `https://localhost:5173/` and accept the local self-signed SSL certificate prompt.

### 4. Lint & Type Check
```bash
npm run lint
npx tsc --noEmit
```

### 5. Build & Preview for Production
```bash
# Type-check with tsc -b and build dist/
npm run build

# Serve the production build locally over HTTPS
npm run preview
```
*Note: `vite.config.ts` sets `base: '/Prob-Quest/'` for GitHub Pages project hosting, so `npm run preview` serves the built app at `https://localhost:4173/Prob-Quest/`.*

---

## Project Structure

```text
Prob-Quest/
├── .github/
│   └── workflows/
│       └── deploy.yml              # GitHub Actions workflow building Ar Game/ and deploying dist/
└── Ar Game/
    ├── index.html                  # HTML entry point & Google Fonts links
    ├── package.json                # Project dependencies & npm scripts
    ├── package-lock.json           # Locked dependency tree
    ├── vite.config.ts              # Vite + React + basic-ssl + GitHub Pages base config
    ├── .oxlintrc.json              # Oxlint configuration
    ├── public/
    │   ├── audio/horror/           # Nonverbal horror sound effects, milestones & ATTRIBUTION.md
    │   └── textures/horror/        # Ghost apparition textures
    ├── src/
    │   ├── audio/                  # Web Audio API SoundManager
    │   ├── components/
    │   │   ├── GameScene.tsx       # R3F Canvas, XR wrapper, Physics & global timer tick
    │   │   ├── environment/        # House occlusion, rooms/, doors, countdown clock, 3D ghost death
    │   │   ├── gameplay/           # Foyer tutorial + 5 room challenges + Golden Key reward
    │   │   ├── player/             # DesktopControls, VRPlayer, Flashlight, ScreenFade, PlayerRig
    │   │   ├── puzzle/             # Shared QuestionConsole & HMDGuidancePanel
    │   │   ├── ui/                 # StartScreen, InGameHUD, PauseMenu, VictoryScreen, GameOverScreen
    │   │   └── xr/                 # XROptimizer (reference space, foveation, refresh rate)
    │   ├── stores/                 # Zustand gameStore & xrStore
    │   ├── types/                  # TypeScript interfaces
    │   └── utils/                  # Collision helpers & procedural Victorian textures
    ├── test_*.mjs                  # Automated gameplay & room verification scripts
    └── verify_*.mjs                # Automated browser regression & audio verification scripts
```

---

## Screenshots & Visuals

No dedicated showcase screenshots are currently committed to the Git repository (local verification `*.png` captures in `Ar Game/` are excluded via `.gitignore`).

When adding tracked showcase images (for example under `Ar Game/docs/screenshots/`), this section can display:

| Scene / Screen | Suggested Showcase Slot |
| :--- | :--- |
| **Entrance Foyer / Probability Workshop** | Overview of the Learning Lobby and five practice workstations |
| **Grand Corridor** | Haunted corridor, locked chamber doors, and digital countdown clock |
| **Room 1 — Study & Library** | Octagonal dice tray, 3D die, and experimental probability display |
| **Room 2 — Music Parlor** | Card table, 52-card deck depletion UI, and question board |
| **Room 3 — Dining Hall** | Transparent crystal urn, specimen tray, and replacement toggle |
| **Room 4 — Alchemist Laboratory** | Brass dual-wheel apparatus, pull lever, and probability board |
| **Room 5 — Master Bedchamber & Vault** | Bayesian data board, 3D keypad console, and animated vault door |
| **3D Female Apparition** | Close-up view of the sculpted 3D ghost during the jump scare |
| **Victory Screen** | Post-vault completion overlay |
| **Game Over Screen** | Post-death Game Over overlay |

---

## Audio Attribution & Asset Credits

- **Horror Sound Effects & Ambient Vocalizations (`public/audio/horror/`)**: Sourced from [Alesia Davina](https://alesiadavina.com/), provided as royalty-free, nonverbal horror sound effects authorized for commercial and non-commercial video game and interactive media projects without required attribution. Full per-file provenance, durations, and URLs are documented in [`public/audio/horror/ATTRIBUTION.md`](public/audio/horror/ATTRIBUTION.md).
- **Procedural Audio & Textures**: In-game mechanical clicks, dice clacks, footsteps, room ambience, and Victorian wall/floor/rug textures are generated programmatically using the Web Audio API (`src/audio/soundManager.ts`) and HTML5 Canvas textures (`src/utils/proceduralTextures.ts`).
- **3D Engine & Frameworks**: Built on the open-source Three.js, React Three Fiber, Drei, React Three XR, and Rapier ecosystems.

---

## Development & Testing

### Static Checks & Build Verification
- `npm run build` — Runs `tsc -b` and `vite build` to verify TypeScript compilation and bundle generation into `dist/`.
- `npm run lint` — Runs `oxlint` across the workspace (`Ar Game/.oxlintrc.json`).
- `npx tsc --noEmit` — Runs standalone TypeScript type checking against `tsconfig.json`.

### Automated Browser Verification Scripts
The `Ar Game/` directory contains Chrome DevTools Protocol (CDP) verification scripts (`verify_*.mjs`, `test_*.mjs`, `audit_player_and_performance.mjs`) designed to test against a running local server:
- **Tutorial & Door Transitions**: `verify_tutorial_browser.mjs`, `verify_transitions_fix.mjs`
- **Challenge Rooms (1–5)**: `verify_study_room.mjs`, `verify_parlor_room.mjs`, `verify_urn_room.mjs`, `verify_lab_room.mjs`, `verify_lab_lever_table_adjustment.mjs`, `verify_browser_room5.mjs`
- **Golden Keys & Vault Victory**: `verify_browser_golden_keys.mjs`, `verify_victory_sequence.mjs`
- **Timers, Ghost Sequence & Audio**: `verify_audio_and_10min_timer.mjs`, `verify_escalating_ghost_screams.mjs`, `verify_ghost_death_and_timer.mjs`, `verify_foyer_silence_and_regression.mjs`
- **VR Pointer & Teleport Logic**: `verify_vr_fixes_pinch_and_teleport.mjs`

**Automated Desktop vs. Physical VR Testing**:
The `.mjs` verification suites run in **desktop headless Chrome** (testing store state, WebGL rendering, camera transforms, timers, and Web Audio triggers). Physical **Meta Quest headset testing** must be conducted directly on headset hardware over HTTPS, as desktop automation does not substitute for live 6DoF comfort, optical readability, and headset audio testing.

---

## Future Improvements

The following items represent potential future work and are **not** currently implemented:
- **Subpath-Safe Runtime Public Asset Loading**: Prefix hardcoded `'/audio/horror/...'` (`soundManager.ts`) and `'/textures/horror/...'` (`GhostDeathSequence.tsx`) runtime strings with `import.meta.env.BASE_URL` so subpath deployments (such as `/Prob-Quest/`) resolve external audio and textures cleanly.
- **Head-Tracked Spatial Audio**: Sync Web Audio `AudioContext.listener` position and orientation with the active Three.js / WebXR camera each frame.
- **Physical Meta Quest Verification Pass**: Complete full end-to-end playthrough and acoustic validation on standalone Meta Quest hardware.
- **Additional Mansion Content**: Expand environmental storytelling props, additional probability puzzle modes, or randomized scenario variants.
- **Cleanup of Unmounted Legacy UI**: Either integrate or remove the currently unmounted `WristMenu.tsx` component and unused scratch scripts.

---

## Project Information

- **Project Status**: Active development prototype with five playable probability chambers, Foyer workshop, Golden Key progression, Victory ending, and Final Escape / Ghost Death sequence.
- **Development Focus**: Interactive 3D educational game design, WebXR compatibility, and probability reasoning through hands-on experimentation.
- **Compatibility**: Modern desktop browsers (WebGL2) and WebXR-enabled browsers such as Meta Quest Browser over HTTPS.
- **Contributing**: Issues and pull requests may be opened on the [Prob-Quest repository](https://github.com/PranavUnde-07/Prob-Quest).
- **License**: No `LICENSE` file is currently included in the repository; all rights remain with the repository owner unless a license is explicitly added later.
