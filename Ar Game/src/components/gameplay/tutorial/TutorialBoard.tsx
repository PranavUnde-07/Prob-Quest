import { useState, useRef, useEffect, useMemo, Suspense } from 'react'
import { Vector2, Raycaster, type Mesh } from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import {
  TUTORIAL_LESSONS,
  type ChoiceOption,
  type TutorialLessonData,
  type MasteryQuestionData,
} from './TutorialData'
import { useGameStore } from '../../../stores/gameStore'

export interface TutorialBoardProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  activeTab: number // 0..5 for lessons, 6 for mastery
  onSelectTab: (index: number) => void
  currentLesson: TutorialLessonData
  masteryQuestionIndex: number
  currentMasteryQuestion: MasteryQuestionData
  masteryAnswers?: (string | null)[]
  masteryCorrect: boolean[]
  isMasteryCompleted: boolean
  onSelectPracticeAnswer: (choice: ChoiceOption) => void
  practiceSelectedLetter: string | null
  practiceFeedback: 'idle' | 'correct' | 'incorrect'
  onSelectMasteryAnswer: (choice: ChoiceOption) => void
  masterySelectedLetter: string | null
  masteryFeedback: 'idle' | 'correct' | 'incorrect'
  onNextLesson: () => void
  onPrevLesson?: () => void
  onNextMasteryQuestion: () => void
  onRetry: () => void
}

export function TutorialBoard({
  position = [-3.35, 1.95, 6.28],
  rotation = [0, 0, 0],
  activeTab,
  onSelectTab,
  currentLesson,
  masteryQuestionIndex,
  currentMasteryQuestion,
  masteryCorrect,
  isMasteryCompleted,
  onSelectPracticeAnswer,
  practiceSelectedLetter,
  practiceFeedback,
  onSelectMasteryAnswer,
  masterySelectedLetter,
  masteryFeedback,
  onNextLesson,
  onNextMasteryQuestion,
  onRetry,
}: TutorialBoardProps) {
  const isInVR = useGameStore((state) => state.isInVR)
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const isMasteryTab = activeTab >= 6

  // 4 answer choices for active mode (practice or mastery)
  const activeChoices: ChoiceOption[] = useMemo(() => {
    return isMasteryTab ? currentMasteryQuestion.choices : currentLesson.choices
  }, [isMasteryTab, currentMasteryQuestion, currentLesson])

  const activeFeedback = isMasteryTab ? masteryFeedback : practiceFeedback
  const activeSelectedLetter = isMasteryTab ? masterySelectedLetter : practiceSelectedLetter

  // Plaque hitbox refs for center-screen reticle raycast
  const plaqueHitboxRefs = useRef<(Mesh | null)[]>([null, null, null, null])
  const [hoveredLetter, setHoveredLetter] = useState<string | null>(null)
  const hoveredLetterRef = useRef<string | null>(null)
  hoveredLetterRef.current = hoveredLetter

  const centerVec = useMemo(() => new Vector2(0, 0), [])
  const centerRaycaster = useMemo(() => new Raycaster(), [])

  // Raycast from reticle
  useFrame(({ camera }) => {
    if (isInVR || activeFeedback !== 'idle' || isMasteryCompleted) {
      if (hoveredLetterRef.current !== null) {
        hoveredLetterRef.current = null
        setHoveredLetter(null)
        const curPrompt = useGameStore.getState().interactionPrompt
        if (curPrompt?.startsWith('Select Tutorial Answer:')) {
          setInteractionPrompt(null)
        }
      }
      return
    }

    centerRaycaster.setFromCamera(centerVec, camera)
    const validHitboxes = plaqueHitboxRefs.current.filter(Boolean) as Mesh[]
    const hits = centerRaycaster.intersectObjects(validHitboxes, false)

    if (hits.length > 0) {
      const topHit = hits[0]
      const hitIndex = plaqueHitboxRefs.current.indexOf(topHit.object as Mesh)
      const letter = activeChoices[hitIndex]?.letter

      if (letter && letter !== hoveredLetterRef.current) {
        hoveredLetterRef.current = letter
        setHoveredLetter(letter)
        const choice = activeChoices.find((c) => c.letter === letter)
        if (choice) {
          setInteractionPrompt(`Select Tutorial Answer: [${letter} — ${choice.text}]`)
        }
      }
    } else {
      if (hoveredLetterRef.current !== null) {
        hoveredLetterRef.current = null
        setHoveredLetter(null)
        const curPrompt = useGameStore.getState().interactionPrompt
        if (curPrompt?.startsWith('Select Tutorial Answer:')) {
          setInteractionPrompt(null)
        }
      }
    }
  })

  // Global click & 'E' key listener bound authoritatively to reticle
  useEffect(() => {
    if (isInVR || activeFeedback !== 'idle' || isMasteryCompleted) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' || e.key?.toLowerCase() === 'e') {
        const current = hoveredLetterRef.current
        if (current) {
          const choice = activeChoices.find((c) => c.letter === current)
          if (choice) {
            e.preventDefault()
            e.stopPropagation()
            if (isMasteryTab) onSelectMasteryAnswer(choice)
            else onSelectPracticeAnswer(choice)
          }
        }
      }
    }

    const handleClick = (e: MouseEvent) => {
      const current = hoveredLetterRef.current
      if (current) {
        const choice = activeChoices.find((c) => c.letter === current)
        if (choice) {
          e.stopPropagation()
          if (isMasteryTab) onSelectMasteryAnswer(choice)
          else onSelectPracticeAnswer(choice)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('click', handleClick)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('click', handleClick)
    }
  }, [isInVR, activeFeedback, isMasteryCompleted, activeChoices, isMasteryTab, onSelectMasteryAnswer, onSelectPracticeAnswer])

  // Expose board state for automated tests
  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __TUTORIAL_BOARD__: unknown }).__TUTORIAL_BOARD__ = {
        getActiveTab: () => activeTab,
        selectTab: onSelectTab,
        getHoveredLetter: () => hoveredLetterRef.current,
        getActiveChoices: () => activeChoices,
        selectChoiceByLetter: (letter: string) => {
          const choice = activeChoices.find((c) => c.letter === letter)
          if (choice) {
            if (isMasteryTab) onSelectMasteryAnswer(choice)
            else onSelectPracticeAnswer(choice)
          }
        },
        getMasteryProgress: () => ({
          questionIndex: masteryQuestionIndex,
          correctArray: masteryCorrect,
          completed: isMasteryCompleted,
        }),
      }
    }
  }, [
    activeTab,
    onSelectTab,
    activeChoices,
    isMasteryTab,
    onSelectMasteryAnswer,
    onSelectPracticeAnswer,
    masteryQuestionIndex,
    masteryCorrect,
    isMasteryCompleted,
  ])

  // Grid offsets for 4 answer plaques:
  // Row 1: A ([-0.58, -0.38]), B ([0.58, -0.38])
  // Row 2: C ([-0.58, -0.54]), D ([0.58, -0.54])
  const gridPositions: [number, number, number][] = [
    [-0.58, -0.38, 0.035], // A
    [0.58, -0.38, 0.035],  // B
    [-0.58, -0.54, 0.035], // C
    [0.58, -0.54, 0.035],  // D
  ]

  return (
    <group position={position} rotation={rotation}>
      {/* Heavy Aged Wall Board Frame */}
      <mesh receiveShadow castShadow raycast={() => null}>
        <boxGeometry args={[2.55, 1.55, 0.04]} />
        <meshStandardMaterial color="#0b0f17" roughness={0.7} />
      </mesh>

      {/* Ornate Brass Inset Border */}
      <mesh position={[0, 0, 0.015]} raycast={() => null}>
        <boxGeometry args={[2.50, 1.50, 0.01]} />
        <meshStandardMaterial color="#85642a" metalness={0.8} roughness={0.3} />
      </mesh>

      {/* Dark Slate Chalkboard Plate */}
      <mesh position={[0, 0, 0.022]} raycast={() => null}>
        <planeGeometry args={[2.45, 1.45]} />
        <meshStandardMaterial
          color="#06090e"
          emissive={isMasteryCompleted ? '#064e3b' : '#000000'}
          emissiveIntensity={isMasteryCompleted ? 0.35 : 0}
          roughness={0.6}
        />
      </mesh>

      {/* ============================================================== */}
      {/* 1. TOP NAVIGATION TABS (Lessons 1-6 + Mastery) */}
      {/* ============================================================== */}
      <group position={[0, 0.64, 0.035]}>
        {TUTORIAL_LESSONS.map((lesson, idx) => {
          const isSelected = activeTab === idx
          const tabX = -0.95 + idx * 0.28
          return (
            <group
              key={lesson.id}
              position={[tabX, 0, 0]}
              onClick={(e) => {
                e.stopPropagation()
                onSelectTab(idx)
              }}
              onPointerOver={() => setInteractionPrompt(`Open ${lesson.tabTitle}`)}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh castShadow receiveShadow>
                <boxGeometry args={[0.26, 0.07, 0.015]} />
                <meshStandardMaterial
                  color={isSelected ? '#c49a45' : '#1e293b'}
                  metalness={isSelected ? 0.7 : 0.2}
                  roughness={0.3}
                />
              </mesh>
              <Suspense fallback={null}>
                <Text
                  position={[0, 0, 0.012]}
                  fontSize={0.024}
                  color={isSelected ? '#000000' : '#cbd5e1'}
                  anchorX="center"
                  anchorY="middle"
                  fontWeight="bold"
                >
                  {lesson.tabTitle}
                </Text>
              </Suspense>
            </group>
          )
        })}

        {/* Tab 7: Mastery Check Tab */}
        <group
          position={[0.85, 0, 0]}
          onClick={(e) => {
            e.stopPropagation()
            onSelectTab(6)
          }}
          onPointerOver={() => setInteractionPrompt('Open ★ MASTERY CHECK')}
          onPointerOut={() => setInteractionPrompt(null)}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.34, 0.07, 0.015]} />
            <meshStandardMaterial
              color={activeTab === 6 ? '#10b981' : isMasteryCompleted ? '#047857' : '#0369a1'}
              metalness={0.5}
              roughness={0.3}
            />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0, 0.012]}
              fontSize={0.025}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              {isMasteryCompleted ? '★ MASTERED' : '★ MASTERY'}
            </Text>
          </Suspense>
        </group>
      </group>

      {/* ============================================================== */}
      {/* 2. TITLE BAR & SUBTITLE */}
      {/* ============================================================== */}
      <Suspense fallback={null}>
        <Text
          position={[0, 0.53, 0.035]}
          fontSize={0.046}
          color="#fef08a"
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
          letterSpacing={0.04}
        >
          {isMasteryTab ? 'ENTRANCE FOYER — PROBABILITY MASTERY CHECK' : currentLesson.title}
        </Text>
        <Text
          position={[0, 0.46, 0.035]}
          fontSize={0.032}
          color={isMasteryTab ? '#38bdf8' : '#94a3b8'}
          anchorX="center"
          anchorY="middle"
        >
          {isMasteryTab
            ? `Demonstrate 5 Core Concepts [Question ${masteryQuestionIndex + 1} of 5] — Topic: ${currentMasteryQuestion.topic}`
            : currentLesson.subtitle}
        </Text>
      </Suspense>

      {/* ============================================================== */}
      {/* 3. CONTENT AREA: LESSONS (0..5) */}
      {/* ============================================================== */}
      {!isMasteryTab && (
        <group position={[0, 0, 0]}>
          {/* Concise Theory & Worked Example */}
          <Suspense fallback={null}>
            <Text
              position={[-1.22, 0.38, 0.035]}
              fontSize={0.030}
              maxWidth={1.18}
              lineHeight={1.3}
              color="#e2e8f0"
              anchorX="left"
              anchorY="top"
            >
              {currentLesson.conciseTheory}
            </Text>
            <Text
              position={[0.04, 0.38, 0.035]}
              fontSize={0.030}
              maxWidth={1.18}
              lineHeight={1.3}
              color="#93c5fd"
              anchorX="left"
              anchorY="top"
            >
              {currentLesson.workedExample}
            </Text>

            {/* Separator Line */}
            <Text
              position={[0, 0.02, 0.035]}
              fontSize={0.028}
              color="#475569"
              anchorX="center"
              anchorY="middle"
            >
              ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            </Text>

            {/* Practice Question Prompt */}
            <Text
              position={[0, -0.06, 0.035]}
              fontSize={0.032}
              color="#38bdf8"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              PRACTICE QUESTION (Unlimited Retries — Observe Apparatus On Table):
            </Text>
            <Text
              position={[0, -0.16, 0.035]}
              fontSize={0.034}
              maxWidth={2.40}
              lineHeight={1.3}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
            >
              {currentLesson.practiceQuestion}
            </Text>
          </Suspense>
        </group>
      )}

      {/* ============================================================== */}
      {/* 4. CONTENT AREA: MASTERY CHECK (Tab 6) */}
      {/* ============================================================== */}
      {isMasteryTab && !isMasteryCompleted && (
        <group position={[0, 0, 0]}>
          {/* Progress Indicators (Pills for 5 Questions) */}
          <group position={[0, 0.38, 0.035]}>
            {[0, 1, 2, 3, 4].map((qIdx) => {
              const isDone = masteryCorrect[qIdx]
              const isCurrent = masteryQuestionIndex === qIdx
              const pillX = -0.60 + qIdx * 0.30
              return (
                <group key={qIdx} position={[pillX, 0, 0]}>
                  <mesh>
                    <boxGeometry args={[0.26, 0.05, 0.01]} />
                    <meshStandardMaterial
                      color={isDone ? '#059669' : isCurrent ? '#0284c7' : '#334155'}
                    />
                  </mesh>
                  <Suspense fallback={null}>
                    <Text position={[0, 0, 0.01]} fontSize={0.024} color="#ffffff" anchorX="center" anchorY="middle">
                      {`Q${qIdx + 1}: ${isDone ? 'PASS ✓' : isCurrent ? 'ACTIVE' : 'PENDING'}`}
                    </Text>
                  </Suspense>
                </group>
              )
            })}
          </group>

          {/* Mastery Question Text */}
          <Suspense fallback={null}>
            <Text
              position={[0, 0.16, 0.035]}
              fontSize={0.038}
              maxWidth={2.45}
              lineHeight={1.35}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
            >
              {currentMasteryQuestion.question}
            </Text>
          </Suspense>
        </group>
      )}

      {/* ============================================================== */}
      {/* 5. GRAND MASTERY BANNER (When 5/5 completed) */}
      {/* ============================================================== */}
      {isMasteryTab && isMasteryCompleted && (
        <group position={[0, -0.05, 0.035]}>
          <mesh receiveShadow castShadow>
            <boxGeometry args={[2.40, 0.70, 0.025]} />
            <meshStandardMaterial color="#064e3b" metalness={0.6} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.015]}>
            <boxGeometry args={[2.34, 0.64, 0.005]} />
            <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={0.2} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0.18, 0.025]}
              fontSize={0.054}
              color="#fef08a"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              PROBABILITY MASTERY ACHIEVED!
            </Text>
            <Text
              position={[0, 0.06, 0.025]}
              fontSize={0.034}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
            >
              All five core probability principles demonstrated without flaw.
            </Text>
            <Text
              position={[0, -0.04, 0.025]}
              fontSize={0.030}
              color="#a7f3d0"
              anchorX="center"
              anchorY="middle"
            >
              You possess complete mastery to solve the study, parlor, dining, lab, and vault.
            </Text>
            <Text
              position={[0, -0.16, 0.025]}
              fontSize={0.032}
              color="#fde047"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
            >
              Proceed to Room 1 (The Study & Library) when ready.
            </Text>
          </Suspense>
        </group>
      )}

      {/* ============================================================== */}
      {/* 6. ANSWER PLAQUES (A, B, C, D) — Hidden if Mastery Complete */}
      {/* ============================================================== */}
      {(!isMasteryTab || !isMasteryCompleted) && (
        <group position={[0, 0, 0]}>
          {activeChoices.map((choice, i) => {
            const [gx, gy, gz] = gridPositions[i]
            const isHovered = hoveredLetter === choice.letter
            const isSelected = activeSelectedLetter === choice.letter

            // Plaque background color
            let plaqueColor = '#1e293b'
            let textColor = '#ffffff'
            let emissiveColor = '#000000'
            let emissiveIntensity = 0

            if (activeFeedback === 'correct' && isSelected) {
              plaqueColor = '#047857'
              emissiveColor = '#10b981'
              emissiveIntensity = 0.4
            } else if (activeFeedback === 'incorrect' && isSelected) {
              plaqueColor = '#991b1b'
              emissiveColor = '#ef4444'
              emissiveIntensity = 0.3
            } else if (isHovered) {
              plaqueColor = '#334155'
              emissiveColor = '#38bdf8'
              emissiveIntensity = 0.25
            }

            return (
              <group
                key={choice.letter}
                position={[gx, gy, gz]}
                onClick={(e) => {
                  e.stopPropagation()
                  if (activeFeedback !== 'idle') return
                  if (isMasteryTab) onSelectMasteryAnswer(choice)
                  else onSelectPracticeAnswer(choice)
                }}
                onPointerOver={() => {
                  if (activeFeedback === 'idle') {
                    setHoveredLetter(choice.letter)
                    setInteractionPrompt(`Select Tutorial Answer: [${choice.letter} — ${choice.text}]`)
                  }
                }}
                onPointerOut={() => {
                  if (hoveredLetter === choice.letter) {
                    setHoveredLetter(null)
                    setInteractionPrompt(null)
                  }
                }}
              >
                {/* Plaque Mesh (Hitbox) */}
                <mesh
                  ref={(el) => {
                    plaqueHitboxRefs.current[i] = el
                  }}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[1.08, 0.13, 0.03]} />
                  <meshStandardMaterial
                    color={plaqueColor}
                    emissive={emissiveColor}
                    emissiveIntensity={emissiveIntensity}
                    roughness={0.4}
                  />
                </mesh>

                {/* Plaque Letter Badge */}
                <mesh position={[-0.45, 0, 0.018]}>
                  <cylinderGeometry args={[0.045, 0.045, 0.01, 16]} />
                  <meshStandardMaterial color="#c49a45" metalness={0.8} roughness={0.3} />
                </mesh>

                {/* Letter Text */}
                <Suspense fallback={null}>
                  <Text
                    position={[-0.45, 0, 0.026]}
                    fontSize={0.042}
                    color="#000000"
                    anchorX="center"
                    anchorY="middle"
                    fontWeight="bold"
                  >
                    {choice.letter}
                  </Text>
                  {/* Option Text */}
                  <Text
                    position={[-0.35, 0, 0.022]}
                    fontSize={0.038}
                    color={textColor}
                    anchorX="left"
                    anchorY="middle"
                    fontWeight="bold"
                  >
                    {choice.text}
                  </Text>
                </Suspense>
              </group>
            )
          })}
        </group>
      )}

      {/* ============================================================== */}
      {/* 7. VISUAL FEEDBACK & NAVIGATION BANNER */}
      {/* ============================================================== */}
      {activeFeedback !== 'idle' && (!isMasteryTab || !isMasteryCompleted) && (
        <group position={[0, -0.66, 0.035]}>
          <mesh receiveShadow>
            <boxGeometry args={[2.42, 0.12, 0.02]} />
            <meshStandardMaterial
              color={activeFeedback === 'correct' ? '#064e3b' : '#7f1d1d'}
              roughness={0.5}
            />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[-1.15, 0.015, 0.015]}
              fontSize={0.028}
              maxWidth={1.60}
              color={activeFeedback === 'correct' ? '#a7f3d0' : '#fecaca'}
              anchorX="left"
              anchorY="middle"
            >
              {activeFeedback === 'correct'
                ? `✓ CORRECT: ${isMasteryTab ? currentMasteryQuestion.explanation : currentLesson.explanation}`
                : `✗ INCORRECT (Unlimited Retries): Review the apparatus and try again.`}
            </Text>
          </Suspense>

          {/* Action Button: Retry or Next */}
          {activeFeedback === 'incorrect' ? (
            <group
              position={[0.90, 0, 0.015]}
              onClick={(e) => {
                e.stopPropagation()
                onRetry()
              }}
              onPointerOver={() => setInteractionPrompt('Try Again')}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh castShadow>
                <boxGeometry args={[0.34, 0.07, 0.02]} />
                <meshStandardMaterial color="#b91c1c" roughness={0.4} />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0, 0.015]} fontSize={0.026} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                  TRY AGAIN
                </Text>
              </Suspense>
            </group>
          ) : (
            <group
              position={[0.90, 0, 0.015]}
              onClick={(e) => {
                e.stopPropagation()
                if (isMasteryTab) {
                  onNextMasteryQuestion()
                } else {
                  onNextLesson()
                }
              }}
              onPointerOver={() => setInteractionPrompt(isMasteryTab ? 'Next Question' : 'Advance Lesson')}
              onPointerOut={() => setInteractionPrompt(null)}
            >
              <mesh castShadow>
                <boxGeometry args={[0.34, 0.07, 0.02]} />
                <meshStandardMaterial color="#059669" roughness={0.4} />
              </mesh>
              <Suspense fallback={null}>
                <Text position={[0, 0, 0.015]} fontSize={0.026} color="#ffffff" anchorX="center" anchorY="middle" fontWeight="bold">
                  {isMasteryTab ? (masteryQuestionIndex < 4 ? 'NEXT QUESTION →' : 'FINISH MASTERY ★') : 'NEXT LESSON →'}
                </Text>
              </Suspense>
            </group>
          )}
        </group>
      )}
    </group>
  )
}
