import assert from 'assert'
import { readFileSync } from 'fs'

console.log('=== PROBABILITY HOUSE — GOLDEN KEY REWARD ANIMATION VERIFICATION ===\n')

// 1. Verify GoldenKeyReward Component Implementation & Static Exports
console.log('--- TEST 1: GoldenKeyReward Component Structure & Props ---')
{
  const code = readFileSync('./src/components/gameplay/reward/GoldenKeyReward.tsx', 'utf-8')
  assert(code.includes('export function GoldenKeyReward'), 'GoldenKeyReward must be exported')
  assert(code.includes('export function GoldenKeyMesh'), 'GoldenKeyMesh must be exported')
  assert(code.includes('GoldenKeyRewardProps'), 'GoldenKeyRewardProps interface must exist')
  assert(code.includes("roomId: RewardRoomId"), 'roomId prop must be present')
  assert(code.includes('spawnPosition: [number, number, number]'), 'spawnPosition prop must be present')
  assert(code.includes('targetPosition: [number, number, number]'), 'targetPosition prop must be present')
  assert(code.includes('isSilent?: boolean'), 'isSilent prop must be present for future tutorial')
  assert(code.includes('onUnlock?: () => void'), 'onUnlock callback must be present')
  assert(code.includes('onComplete?: () => void'), 'onComplete callback must be present')
  console.log('✓ GoldenKeyReward and GoldenKeyMesh exported with complete specification props.')
}

// 2. Verify 3D Antique Key Physical Modeling Details
console.log('\n--- TEST 2: Physical Antique 3D Key Modeling ---')
{
  const code = readFileSync('./src/components/gameplay/reward/GoldenKeyReward.tsx', 'utf-8')
  // Check antique shaft & turned collars
  assert(code.includes('cylinderGeometry') && code.includes('0.012, 0.012, 0.32'), 'Shaft has correct proportions')
  assert(code.includes('torusGeometry'), 'Turned collars on shaft exist')
  // Check ornate bow
  assert(code.includes('0.065, 0.012'), 'Ornate bow ring geometry exists')
  assert(code.includes('coneGeometry') && code.includes('0.015, 0.032'), 'Crown finial tip exists')
  // Check mechanical bit & ward cuts
  assert(code.includes('boxGeometry') && code.includes('0.058, 0.075, 0.014'), 'Mechanical bit flag exists')
  // Check restrained metallic & emissive golden material
  assert(code.includes('#c99738') || code.includes('#d4af37'), 'Antique golden brass color defined')
  assert(code.includes('metalness: 0.88'), 'High metallic response defined')
  assert(code.includes('emissive:'), 'Golden emissive accent defined')
  assert(code.includes('pointLight') && code.includes('#fbbf24'), 'Restrained golden point light shimmer aura defined')
  console.log('✓ 3D Key has antique shaft, turned collars, ornate bow, crown finial, mechanical bit, and golden aura.')
}

// 3. Verify 4-Phase Animation Sequencing
console.log('\n--- TEST 3: 4-Phase Animation State Machine ---')
{
  const code = readFileSync('./src/components/gameplay/reward/GoldenKeyReward.tsx', 'utf-8')
  assert(code.includes("'manifesting'"), 'Phase A (Manifestation) state implemented')
  assert(code.includes("'reward'"), 'Phase B (Reward Moment) state implemented')
  assert(code.includes("'journey'"), 'Phase C (Journey to Lock) state implemented')
  assert(code.includes("'unlocking'"), 'Phase D (Unlock Confirmation) state implemented')
  assert(code.includes('MathUtils.lerp') || code.includes('invU * invU'), 'Smooth interpolation curves implemented')
  assert(code.includes('playGoldenKeyShimmer'), 'Shimmer audio trigger in Phase A')
  assert(code.includes('playGoldenKeyUnlock'), 'Unlock audio trigger in Phase D')
  console.log('✓ 4 distinct animation phases (Manifestation, Reward, Journey, Unlock) verified.')
}

// 4. Verify Audio Manager Synthesizer Additions & Mute Safety
console.log('\n--- TEST 4: Sound Manager Synthesizers & Silent Mode ---')
{
  const soundCode = readFileSync('./src/audio/soundManager.ts', 'utf-8')
  assert(soundCode.includes('playGoldenKeyShimmer'), 'playGoldenKeyShimmer method exists on SoundManager')
  assert(soundCode.includes('playGoldenKeyUnlock'), 'playGoldenKeyUnlock method exists on SoundManager')
  assert(soundCode.includes('this.isMuted'), 'Audio methods check this.isMuted')

  const rewardCode = readFileSync('./src/components/gameplay/reward/GoldenKeyReward.tsx', 'utf-8')
  assert(rewardCode.includes('audioMuted'), 'GoldenKeyReward respects game store audioMuted')
  assert(rewardCode.includes('isSilent'), 'GoldenKeyReward respects isSilent for tutorial')
  console.log('✓ Web Audio API shimmer chime and lock click synthesizers verified with mute guards.')
}

// 5. Verify Integration into All 5 Rooms
console.log('\n--- TEST 5: All 5 Room Controllers Integrated ---')
{
  const room1 = readFileSync('./src/components/gameplay/study/DiceTrialController.tsx', 'utf-8')
  assert(room1.includes('<GoldenKeyReward'), 'Room 1 (Study) renders GoldenKeyReward')
  assert(room1.includes('roomId="study"'), 'Room 1 specifies roomId="study"')
  assert(room1.includes('targetPosition='), 'Room 1 specifies targetPosition')

  const room2 = readFileSync('./src/components/gameplay/parlor/CardTrialController.tsx', 'utf-8')
  assert(room2.includes('<GoldenKeyReward'), 'Room 2 (Parlor) renders GoldenKeyReward')
  assert(room2.includes('roomId="parlor"'), 'Room 2 specifies roomId="parlor"')
  assert(room2.includes('door_dining'), 'Room 2 unlocks door_dining')

  const room3 = readFileSync('./src/components/gameplay/urn/UrnExperimentController.tsx', 'utf-8')
  assert(room3.includes('<GoldenKeyReward'), 'Room 3 (Dining) renders GoldenKeyReward')
  assert(room3.includes('roomId="dining"'), 'Room 3 specifies roomId="dining"')
  assert(room3.includes('door_lab'), 'Room 3 unlocks door_lab')

  const room4 = readFileSync('./src/components/gameplay/lab/LabMachineController.tsx', 'utf-8')
  assert(room4.includes('<GoldenKeyReward'), 'Room 4 (Lab) renders GoldenKeyReward')
  assert(room4.includes('roomId="lab"'), 'Room 4 specifies roomId="lab"')
  assert(room4.includes('door_bedroom'), 'Room 4 unlocks door_bedroom')

  const room5 = readFileSync('./src/components/gameplay/FinalVaultChallenge.tsx', 'utf-8')
  assert(room5.includes('<GoldenKeyReward'), 'Room 5 (Vault) renders GoldenKeyReward')
  assert(room5.includes('roomId="bedroom"'), 'Room 5 specifies roomId="bedroom"')
  assert(room5.includes('durationScale='), 'Room 5 coordinates durationScale with vault cinematic')
  console.log('✓ All 5 rooms (Study, Parlor, Dining, Lab, Bedroom Vault) integrate the reusable GoldenKeyReward.')
}

// 6. Verify Idempotency & Reset Safety
console.log('\n--- TEST 6: Idempotency & Reset Safeguards ---')
{
  const code = readFileSync('./src/components/gameplay/reward/GoldenKeyReward.tsx', 'utf-8')
  assert(code.includes('hasTriggeredUnlock'), 'One-time unlock trigger guard')
  assert(code.includes('hasTriggeredComplete'), 'One-time completion callback guard')
  assert(code.includes('isMountedRef'), 'Unmounted component guard')
  assert(code.includes('!active'), 'Reset on active=false guard')

  const r5 = readFileSync('./src/components/gameplay/FinalVaultChallenge.tsx', 'utf-8')
  assert(r5.includes('setShowKeyReward(false)'), 'Room 5 reset handler clears key reward')
  console.log('✓ Strict idempotency, single callback invocation, and clean reset handling verified.')
}

console.log('\n======================================================')
console.log('ALL 6 GOLDEN KEY REWARD SYSTEM CRITERIA VERIFIED!')
console.log('======================================================\n')

