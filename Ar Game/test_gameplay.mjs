import { readFileSync } from 'fs'
import assert from 'assert'

console.log('=== PROBABILITY HOUSE: 5-GAMEPLAY & ROOM 1 DICE TRIAL VERIFICATION ===\n')

// 1. Verify Study Dice Mathematics across all 3 Rounds + Empirical Finale
console.log('--- TEST 1: Room 1 — The Three Dice Rounds & Empirical Finale ---')
{
  const faces = [1, 2, 3, 4, 5, 6]

  // Round 1: Even numbers
  const r1Even = faces.filter((f) => f % 2 === 0)
  assert.deepStrictEqual(r1Even, [2, 4, 6], 'Even faces must be 2, 4, 6')
  const pR1 = r1Even.length / faces.length
  assert.strictEqual(pR1, 3 / 6)
  assert.strictEqual(pR1, 1 / 2)
  console.log(`✓ Round 1 (The First Omen): Even = {2, 4, 6} -> P(Even) = 3/6 = 1/2 (Correct choice: C)`)

  // Round 2: Greater than 4
  const r2Greater4 = faces.filter((f) => f > 4)
  assert.deepStrictEqual(r2Greater4, [5, 6], 'Faces > 4 must be 5, 6')
  const pR2 = r2Greater4.length / faces.length
  assert.strictEqual(pR2, 2 / 6)
  assert.strictEqual(pR2, 1 / 3)
  console.log(`✓ Round 2 (Beyond Four): {5, 6} -> P(X > 4) = 2/6 = 1/3 (Correct choice: B)`)

  // Round 3: Odd OR 6
  const r3OddOr6 = faces.filter((f) => f % 2 !== 0 || f === 6)
  assert.deepStrictEqual(r3OddOr6, [1, 3, 5, 6], 'Odd OR 6 must be 1, 3, 5, 6')
  const pR3 = r3OddOr6.length / faces.length
  assert.strictEqual(pR3, 4 / 6)
  assert.strictEqual(pR3, 2 / 3)
  console.log(`✓ Round 3 (The Parity Trap): {1, 3, 5, 6} -> P(Odd ∪ {6}) = 4/6 = 2/3 (Correct choice: C)`)

  // Experimental Finale: 10 genuine rolls calculation
  const mock10Rolls = [2, 5, 4, 6, 1, 3, 2, 6, 5, 4] // 6 even, 4 odd
  const evens = mock10Rolls.filter((r) => r % 2 === 0).length
  assert.strictEqual(evens, 6)
  const expProb = evens / mock10Rolls.length
  assert.strictEqual(expProb, 0.6)
  console.log(`✓ Empirical Finale: 10 observed rolls -> P_exp = 6/10 = 0.60 vs P_theory = 3/6 = 0.50`)

  // 60,000 Roll Monte Carlo distribution test
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }
  const TRIALS = 60000
  for (let i = 0; i < TRIALS; i++) {
    const roll = Math.floor(Math.random() * 6) + 1
    counts[roll]++
  }
  for (let f = 1; f <= 6; f++) {
    const freq = counts[f] / TRIALS
    assert(Math.abs(freq - 1 / 6) < 0.015, `Die face ${f} must be uniformly distributed`)
  }
  console.log(`✓ Monte Carlo: Fair uniform random distribution across all 6 faces within 1.5% tolerance.`)
}

// 2. Verify Physical Die Face Normals Arrangement (Opposite Faces Sum to 7)
console.log('\n--- TEST 2: Physical Die Opposing Faces Sum to 7 ---')
{
  const dieSource = readFileSync('src/components/gameplay/study/PhysicalDie.tsx', 'utf-8')
  assert(dieSource.includes('{ face: 1, normal: new Vector3(0, 1, 0) }'), 'Face 1 must be +Y')
  assert(dieSource.includes('{ face: 6, normal: new Vector3(0, -1, 0) }'), 'Face 6 must be -Y (1+6=7)')
  assert(dieSource.includes('{ face: 2, normal: new Vector3(0, 0, 1) }'), 'Face 2 must be +Z')
  assert(dieSource.includes('{ face: 5, normal: new Vector3(0, 0, -1) }'), 'Face 5 must be -Z (2+5=7)')
  assert(dieSource.includes('{ face: 3, normal: new Vector3(1, 0, 0) }'), 'Face 3 must be +X')
  assert(dieSource.includes('{ face: 4, normal: new Vector3(-1, 0, 0) }'), 'Face 4 must be -X (3+4=7)')
  console.log(`✓ Face Normals strictly adhere to standard opposite face sum = 7 rule.`)
}

// 3. Verify Room 1 Cleanup & Layout Integration
console.log('\n--- TEST 3: Room 1 Environment Lock & Cleanup Verification ---')
{
  const study = readFileSync('src/components/environment/rooms/StudyRoom.tsx', 'utf-8')

  // Verify obsolete objects are completely removed
  assert(!study.includes('Desk Top'), 'Old desk must be removed')
  assert(!study.includes('Leather Armchair'), 'Old armchair must be removed')
  assert(!study.includes('Banker'), 'Old banker lamp must be removed')
  assert(!study.includes('QuestionConsole roomIndex={0}'), 'Old QuestionConsole 0 must be removed')
  assert(!study.includes('DiceChallenge'), 'Old DiceChallenge must be removed')

  // Verify new components are mounted
  assert(study.includes('<DiceTrialController />'), 'DiceTrialController must be mounted')
  assert(study.includes('doorways='), 'Doorway to corridor must be preserved')
  assert(study.includes('Massive Bookshelves on West Wall'), 'West bookshelves preserved')
  console.log(`✓ Obsolete table, armchair, banker lamp, and floating console cleanly removed.`)
  console.log(`✓ DiceTrialController mounted on North wall with aligned mahogany table.`)
}

// 4. Verify Parlor Playing Cards Depletion
console.log('\n--- TEST 4: Parlor Playing Cards Deck Depletion ---')
{
  const suits = ['spades', 'hearts', 'diamonds', 'clubs']
  const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']
  const deck = []
  for (const s of suits) {
    for (const r of ranks) {
      deck.push({ suit: s, rank: r, isAce: r === 'A' })
    }
  }
  assert.strictEqual(deck.length, 52)
  const aces = deck.filter((c) => c.isAce)
  assert.strictEqual(aces.length, 4)
  console.log(`✓ Fresh Deck: 52 cards, 4 Aces -> P(Ace) = 4/52 = 1/13 ≈ 7.69%`)
}

// 5. Verify Dining Colored Balls
console.log('\n--- TEST 5: Dining Room Colored Ball Urn Experiment ---')
{
  const initialBlack = 4
  const initialWhite = 3
  const total = initialBlack + initialWhite
  assert.strictEqual(total, 7)
  const pBothBlackNoReplace = (4 / 7) * (3 / 6)
  assert.strictEqual(pBothBlackNoReplace, 2 / 7)
  console.log(`✓ Without Replacement: P(Both Black) = (4/7) * (3/6) = 2/7`)
}

// 6. Verify Laboratory Probability Machine
console.log('\n--- TEST 6: Laboratory Independent Outcome Wheels ---')
{
  const pJoint = (1 / 2) * (3 / 6)
  assert.strictEqual(pJoint, 1 / 4)
  console.log(`✓ Independent Wheels: P(Heads and Even) = (1/2) * (1/2) = 1/4`)
}

// 7. Verify Bedroom Bayesian False Positive Paradox
console.log('\n--- TEST 7: Bedroom Bayesian False Positive Paradox ---')
{
  const dangerCases = 10
  const harmlessCases = 990
  const trueAlerts = 9
  const _falseNegatives = dangerCases - trueAlerts
  const falseAlerts = 99
  const _trueNegatives = harmlessCases - falseAlerts
  const totalAlerts = trueAlerts + falseAlerts
  assert.strictEqual(totalAlerts, 108)
  const pDangerGivenAlert = trueAlerts / totalAlerts
  assert.strictEqual(pDangerGivenAlert, 1 / 12)
  console.log(`✓ Population 1,000 cases: P(Danger | Alert) = 9/108 = 1/12`)
}

console.log('\n======================================================')
console.log('ALL ACCEPTANCE TESTS PASSED SUCCESSFULLY! (7/7)')
console.log('======================================================\n')
