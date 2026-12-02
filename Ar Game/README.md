# Probability House

A first-person psychological horror and probability escape-room experience built for **desktop browsers** and **Meta Quest WebXR** headsets using **React**, **TypeScript**, **Three.js**, **React Three Fiber**, **@react-three/xr**, and **Rapier Physics**.

Trapped inside a Victorian mansion, you must explore five sealed chambers, perform hands-on probability experiments, collect Golden Keys, and unlock the Master Vault before time runs out.

---

## Gameplay Overview

### 1. Entrance Foyer — *The Probability Workshop*
You begin in the Entrance Foyer (*The Learning Lobby*), a safe workshop area before entering the mansion's main gauntlet.
- **Five Interactive Workstations**: Practice core probability concepts at dedicated tables (Dice, Card, Urn, Coin & Dice, and Bayesian Investigation) with a dockable lesson board covering six probability lessons and a Mastery Check.
- **Grand Corridor Double Doors**: Open the north double doors to enter the Grand Corridor and start the global challenge countdown. The Foyer remains accessible throughout the run.

### 2. Five Probability Challenge Rooms
Each chamber presents a themed 3D experiment alongside a physical question board. Solving a room manifests a **Golden Key** that flies to and unlocks the next chamber door:

1. **Room 1 — The Study & Library** (*Discrete Uniform & Single-Die Probability*)
   - Roll a physical 3D six-sided die on an octagonal mahogany desk tray, answer three progressively tricky die-probability questions, and complete a 10-roll empirical frequency trial.
2. **Room 2 — The Music Parlor** (*Standard 52-Card Deck & Depletion*)
   - Shuffle, draw, and reveal cards from a full 52-card deck on the parlor table while tracking deck depletion across four rounds (aces, hearts, face cards, and post-draw probability).
3. **Room 3 — The Dining Hall** (*Urn Sampling With & Without Replacement*)
   - Draw obsidian black and polished white balls from a transparent crystal urn (4 black, 3 white) into a silver specimen tray, toggling between **Without Replacement** and **With Replacement** modes across four rounds.
4. **Room 4 — The Alchemist Laboratory** (*Compound & Independent Events*)
   - Operate a brass probability apparatus with dual spinning wheels (fair coin and fair 6-sided die) and an interactive pull lever across independent joint-probability and inclusion-exclusion stages.
5. **Room 5 — The Master Bedchamber & Vault** (*Bayesian Conditional Probability*)
   - Solve the 1,000-case False Positive Paradox (`9 / 108 = 1/12`) and enter the fraction on a tactile 3D vault keypad (`0–9`, `/`, `CLEAR`, `ENTER`).

### 3. Progression, Timers & Endings
- **10-Minute Room Challenge**: Begins upon entering the Grand Corridor and is displayed live on the Corridor digital countdown clock. The timer continues across all rooms (including returns to the Foyer) without pausing or resetting.
- **Golden Key & Vault Victory**: Solving Room 5 manifests the final Golden Key, retracts the vault's eight locking bolts, rotates the tumbler rings, swings open the heavy vault door, freezes the timer, and displays the **Victory** screen with **Play Again** and **Close Game** options.
- **1-Minute Final Escape**: If the 10-minute Room Challenge expires before all five rooms are cleared, the game enters a 60-second **Final Escape** phase with heightened horror audio.
- **3D Ghost Death Sequence**: If the Final Escape countdown reaches zero, a volumetric 3D female apparition triggers an immediate jump scare, followed by a blackout fade and the **Game Over** screen.

### 4. Victorian Horror & Spatial Audio
- Moody gaslight sconces, candle pools, creepy portraits, and a directional player flashlight.
- Web Audio API procedural sound effects and ambient drones combined with nonverbal horror audio cues in `public/audio/horror/` (including five escalating female ghost audio milestones at 2, 4, 6, 8, and 10 minutes elapsed, plus Room 3 Dining Hall crying ambience).
- Spatial room occlusion and per-room `useFrame` pruning to maintain smooth frame pacing across desktop and standalone VR hardware.

---

## Technology Stack

- **UI & State**: React 19, TypeScript, Zustand, Lucide React
- **3D & Rendering**: Three.js, `@react-three/fiber`, `@react-three/drei`
- **WebXR**: `@react-three/xr`
- **Physics**: `@react-three/rapier`
- **Build & Tooling**: Vite 8, `@vitejs/plugin-basic-ssl`, Oxlint

---

## Local Setup & Commands

### Prerequisites
- [Node.js](https://nodejs.org/) (LTS recommended) and `npm`

### Installation
```bash
npm install
```

### Development Server (HTTPS)
Start the Vite development server (configured in `vite.config.ts` with `host: true`, port `5173`, and self-signed HTTPS via `@vitejs/plugin-basic-ssl`):
```bash
npm run dev
```
Then open `https://localhost:5173/` in your browser (accept the local self-signed certificate warning if prompted).

### Linting & Production Build
```bash
# Run Oxlint checks
npm run lint

# Type-check and create production build in dist/
npm run build

# Preview the production build locally
npm run preview
```

---

## Meta Quest WebXR Support

WebXR requires a **secure context (HTTPS)** (`window.isSecureContext`). On the Start Screen, the app automatically checks `navigator.xr.isSessionSupported('immersive-vr')`.

To test on a Meta Quest headset over your local network:
1. Run `npm run dev` on your development machine (Vite exposes the local network HTTPS URL in the terminal).
2. Connect your Meta Quest headset to the same local Wi-Fi network.
3. Open **Meta Quest Browser** and navigate to `https://<your-local-network-ip>:5173/`.
4. Accept the self-signed certificate prompt to proceed.
5. Select **ENTER IN VR (META QUEST)** on the Start Screen.

VR runtime behavior configured in `src/components/xr/XROptimizer.tsx` and `src/stores/xrStore.ts`:
- `local-floor` WebXR reference space
- Fixed foveated rendering (`setFoveation(1.0)`) and `0.88` framebuffer scale factor
- 72Hz (with 90Hz fallback) target frame-rate request when supported by the headset
- Controller ray pointers, teleport pointers, and hand-tracking pointer support

---

## Controls

### Desktop (Keyboard & Mouse)
| Action | Control |
| :--- | :--- |
| Move | `W` / `A` / `S` / `D` or Arrow Keys |
| Sprint | Hold `Shift` |
| Look Around | Click canvas to lock pointer (or drag) and move Mouse |
| Open Doors / Interact | Left Click or `E` |
| Toggle Flashlight | `F` or click the Flashlight icon in the top-right HUD |
| Pause Menu | `ESC` or click the Pause icon in the top-right HUD |

### Meta Quest VR
| Action | Control |
| :--- | :--- |
| Smooth Locomotion | Left Controller Thumbstick |
| Snap Turn (`45°`) | Right Controller Thumbstick |
| Interact / Select / Teleport | Controller Ray or Hand Pinch Ray + Trigger / Pinch |
| Toggle Flashlight | Controller face buttons (`A` / `B` / `X` / `Y`) or left-hip 3D brass switch |

---

## Project Structure

```text
├── index.html
├── package.json
├── vite.config.ts
├── public/
│   ├── audio/horror/          # Nonverbal horror audio assets & attribution
│   └── textures/horror/       # Ghost apparition textures
└── src/
    ├── audio/                 # Web Audio API sound & ambience manager
    ├── components/
    │   ├── GameScene.tsx      # Canvas, XR store, Physics, lighting & scene root
    │   ├── environment/       # House layout, spatial occlusion, rooms, doors, ghost sequence
    │   ├── gameplay/          # Foyer tutorial + 5 room challenges + Golden Key rewards
    │   ├── player/            # DesktopControls, VRPlayer, Flashlight, ScreenFade, PlayerRig
    │   ├── puzzle/            # Shared question console & HMD guidance panels
    │   ├── ui/                # StartScreen, InGameHUD, PauseMenu, VictoryScreen, GameOverScreen
    │   └── xr/                # XROptimizer (Meta Quest tuning)
    ├── stores/                # Zustand gameStore & xrStore
    ├── types/                 # TypeScript domain types
    └── utils/                 # Collision helpers & procedural Victorian textures
```

---

## Audio Credits

Details and source attribution for the horror audio files in `public/audio/horror/` are documented in [`public/audio/horror/ATTRIBUTION.md`](public/audio/horror/ATTRIBUTION.md).
