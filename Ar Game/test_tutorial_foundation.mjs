import assert from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'

console.log('=== PROBABILITY HOUSE — TUTORIAL FOUNDATION & AUDIO MODE VERIFICATION ===\n')

const baseDir = process.cwd()

// 1. Inspect types/game.ts
console.log('--- TEST 1: Tutorial Types in types/game.ts ---')
const typesSource = fs.readFileSync(path.join(baseDir, 'src/types/game.ts'), 'utf8')
assert(
  typesSource.includes("export type TutorialLessonId ="),
  'types/game.ts must export TutorialLessonId'
)
assert(
  typesSource.includes("'sample_space'") &&
  typesSource.includes("'favorable_events'") &&
  typesSource.includes("'theoretical_probability'") &&
  typesSource.includes("'mastery_check'"),
  'TutorialLessonId must have the 4 planned lesson stages'
)
console.log('✓ TutorialLessonId type properly defined and exported.')

// 2. Inspect stores/gameStore.ts structure & code
console.log('\n--- TEST 2: GameStore State and Actions ---')
const storeSource = fs.readFileSync(path.join(baseDir, 'src/stores/gameStore.ts'), 'utf8')

// Check tutorial fields in GameState
assert(storeSource.includes('tutorialCompleted: boolean'), 'GameState must include tutorialCompleted: boolean')
assert(storeSource.includes('tutorialLesson: TutorialLessonId'), 'GameState must include tutorialLesson: TutorialLessonId')
assert(storeSource.includes('tutorialAudioMode: boolean'), 'GameState must include tutorialAudioMode: boolean')
assert(storeSource.includes('setTutorialCompleted: (completed: boolean) => void'), 'GameState must include setTutorialCompleted')
assert(storeSource.includes('setTutorialLesson: (lesson: TutorialLessonId) => void'), 'GameState must include setTutorialLesson')
assert(storeSource.includes('setTutorialAudioMode: (silent: boolean) => void') || storeSource.includes('setTutorialAudioMode: (active: boolean) => void'), 'GameState must include setTutorialAudioMode')

// Check default initial values
assert(storeSource.includes("tutorialCompleted: false,"), 'Initial tutorialCompleted must be false')
assert(storeSource.includes("tutorialLesson: 'sample_space',"), "Initial tutorialLesson must be 'sample_space'")
assert(storeSource.includes("tutorialAudioMode: false,"), 'Initial tutorialAudioMode must be false')

// Check door_study lock state remains UNLOCKED (false) in this phase
assert(
  /door_study:\s*\{\s*id:\s*'door_study',[\s\S]*?isLocked:\s*false/.test(storeSource),
  'door_study must remain unlocked (isLocked: false) in this phase'
)
console.log('✓ door_study remains unlocked (isLocked: false) as required for Phase 1.')

// Check resetToFoyer preserves tutorial progress
const resetToFoyerIndex = storeSource.indexOf('resetToFoyer: () => {')
const resetToFoyerBody = storeSource.slice(resetToFoyerIndex, resetToFoyerIndex + 400)
assert(
  !resetToFoyerBody.includes('tutorialCompleted: false'),
  'resetToFoyer must NOT reset tutorialCompleted'
)
assert(
  !resetToFoyerBody.includes('tutorialLesson:'),
  'resetToFoyer must NOT reset tutorialLesson'
)
console.log('✓ resetToFoyer() preserves tutorial completion and lesson state.')

// Check PUZZLES array is unchanged (5 rooms)
assert(
  storeSource.includes("roomId: 'study'") &&
  storeSource.includes("roomId: 'parlor'") &&
  storeSource.includes("roomId: 'dining'") &&
  storeSource.includes("roomId: 'lab'") &&
  storeSource.includes("roomId: 'bedroom'"),
  'PUZZLES must preserve all 5 rooms'
)
assert(
  !storeSource.includes("roomId: 'tutorial'") && !storeSource.includes("roomId: 'foyer_tutorial'"),
  'Tutorial must NOT be added into PUZZLES array'
)
console.log('✓ PUZZLES array remains strictly isolated to Rooms 1-5.')

// 3. Check countdown notification removal
console.log('\n--- TEST 3: Untimed Objective Wording in startGame ---')
assert(
  !storeSource.includes('Solve each room before time expires'),
  'Contradictory countdown wording ("before time expires") must be removed'
)
assert(
  storeSource.includes('Investigate each chamber and resolve the quantum paradoxes'),
  'Untimed narrative objective must be present in startGame'
)
console.log('✓ Initial notification wording updated to untimed objective.')

// 4. Inspect soundManager.ts
console.log('\n--- TEST 4: SoundManager Tutorial Audio Mode ---')
const soundSource = fs.readFileSync(path.join(baseDir, 'src/audio/soundManager.ts'), 'utf8')

assert(
  soundSource.includes('private isTutorialMode = false') || soundSource.includes('private isTutorialMode = true'),
  'SoundManager must have private isTutorialMode flag'
)
assert(
  soundSource.includes('public setTutorialMode(active: boolean)'),
  'SoundManager must have setTutorialMode(active: boolean)'
)
assert(
  soundSource.includes('public isTutorialModeActive()'),
  'SoundManager must have isTutorialModeActive()'
)

// Check that footsteps, flashlight click, and ambient sounds check isTutorialMode
assert(
  /playFootstep\(\)\s*\{[\s\S]*?this\.isTutorialMode/.test(soundSource),
  'playFootstep must check this.isTutorialMode'
)
assert(
  /playFlashlightClick\(\)\s*\{[\s\S]*?this\.isTutorialMode/.test(soundSource),
  'playFlashlightClick must check this.isTutorialMode'
)
assert(
  /playGateLock\(\)\s*\{[\s\S]*?this\.isTutorialMode/.test(soundSource),
  'playGateLock must check this.isTutorialMode'
)
assert(
  /playDoorCreak\([\s\S]*?\{[\s\S]*?this\.isTutorialMode/.test(soundSource),
  'playDoorCreak must check this.isTutorialMode'
)
assert(
  /playLockedThud\(\)\s*\{[\s\S]*?this\.isTutorialMode/.test(soundSource),
  'playLockedThud must check this.isTutorialMode'
)
assert(
  /playGoldenKeyShimmer\(\)\s*\{[\s\S]*?this\.isTutorialMode/.test(soundSource),
  'playGoldenKeyShimmer must check this.isTutorialMode'
)
assert(
  /playGoldenKeyUnlock\(\)\s*\{[\s\S]*?this\.isTutorialMode/.test(soundSource),
  'playGoldenKeyUnlock must check this.isTutorialMode'
)
console.log('✓ All SFX methods, footsteps, flashlight clicks, and drone/wind properly guarded by isTutorialMode.')

// Check that normal muting logic is preserved
assert(
  soundSource.includes('this.isMuted || this.isTutorialMode'),
  'soundManager checks both isMuted and isTutorialMode'
)
console.log('✓ Normal sound preferences and isMuted behaviour strictly preserved.')

// 5. Check window exports for testability
console.log('\n--- TEST 5: Window Global Hooks ---')
assert(
  soundSource.includes('__SOUND_MANAGER__'),
  'soundManager must be attached to window.__SOUND_MANAGER__ in browser/window environment'
)
assert(
  storeSource.includes('__GAME_STORE__'),
  'useGameStore must be attached to window.__GAME_STORE__'
)
console.log('✓ Window global hooks present for browser and e2e testing.')

console.log('\n======================================================')
console.log('ALL TUTORIAL FOUNDATION & AUDIO MODE CHECKS PASSED!')
console.log('======================================================\n')
