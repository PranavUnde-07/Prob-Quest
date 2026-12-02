import { Suspense, useMemo, useRef, useEffect, type ReactNode } from 'react'
import { MeshStandardMaterial, CylinderGeometry, Matrix4, InstancedMesh } from 'three'
import { RigidBody } from '@react-three/rapier'
import { Text } from '@react-three/drei'
import { useGameStore } from '../../../stores/gameStore'

export interface StationLessonAction {
  tabIndex: number
  label: string
  prompt: string
}

// Module-level shared geometries for turned legs and brass cuffs
const LEG_GEO = new CylinderGeometry(0.042, 0.032, 0.69, 10)
const CUFF_GEO = new CylinderGeometry(0.036, 0.038, 0.08, 10)

// Reusable static materials shared across all 5 workstations to minimize WebGL material switches
const SHARED_TABLE_MATERIALS = {
  apron: new MeshStandardMaterial({ color: '#1f1009', roughness: 0.72 }),
  shelf: new MeshStandardMaterial({ color: '#24120a', roughness: 0.75 }),
  legWood: new MeshStandardMaterial({ color: '#21110a', roughness: 0.72 }),
  brassTrim: new MeshStandardMaterial({ color: '#c49a45', metalness: 0.82, roughness: 0.32 }),
  plateBacking: new MeshStandardMaterial({ color: '#8f6e2d', metalness: 0.85, roughness: 0.3 }),
  plateFace: new MeshStandardMaterial({ color: '#140d08', roughness: 0.6 }),
  angledPlaqueBacking: new MeshStandardMaterial({ color: '#8c6c2d', metalness: 0.82, roughness: 0.32 }),
  angledPlaqueFace: new MeshStandardMaterial({ color: '#0b0f17', roughness: 0.65 }),
  wallPlacardFrame: new MeshStandardMaterial({ color: '#1a110b', roughness: 0.72 }),
  wallPlacardBorder: new MeshStandardMaterial({ color: '#8c6c2d', metalness: 0.8, roughness: 0.32 }),
  wallPlacardFace: new MeshStandardMaterial({ color: '#090d14', roughness: 0.68 }),
  wallBtnMaterial: new MeshStandardMaterial({
    color: '#1e3a5f',
    metalness: 0.45,
    roughness: 0.35,
    emissive: '#0369a1',
    emissiveIntensity: 0.22,
  }),
}

export interface WorkshopStationTableProps {
  stationId: string
  stationRoman: string
  stationTitle: string
  lessonSubtitle: string
  instructionText: string
  position: [number, number, number]
  rotation: [number, number, number]
  boardDockPosition: [number, number, number]
  boardDockRotation: [number, number, number]
  tableWidth?: number
  tableDepth?: number
  woodColor?: string
  inlayColor?: string
  accentColor?: string
  isBoardDockedHere: boolean
  activeTab: number
  lessonActions: StationLessonAction[]
  onSelectTab: (tab: number) => void
  children: ReactNode
}

function StationTableLegs({
  legX,
  legZ,
  rimMaterial,
}: {
  legX: number
  legZ: number
  rimMaterial: MeshStandardMaterial
}) {
  const legsRef = useRef<InstancedMesh>(null)
  const cuffsRef = useRef<InstancedMesh>(null)

  useEffect(() => {
    const coords = [
      [-legX, 0.345, -legZ],
      [legX, 0.345, -legZ],
      [-legX, 0.345, legZ],
      [legX, 0.345, legZ],
    ]
    const m = new Matrix4()
    if (legsRef.current) {
      coords.forEach(([lx, ly, lz], i) => {
        m.makeTranslation(lx, ly, lz)
        legsRef.current!.setMatrixAt(i, m)
      })
      legsRef.current.instanceMatrix.needsUpdate = true
    }
    if (cuffsRef.current) {
      coords.forEach(([lx, ly, lz], i) => {
        m.makeTranslation(lx, ly - 0.305, lz)
        cuffsRef.current!.setMatrixAt(i, m)
      })
      cuffsRef.current.instanceMatrix.needsUpdate = true
    }
  }, [legX, legZ])

  return (
    <>
      <instancedMesh ref={legsRef} args={[LEG_GEO, SHARED_TABLE_MATERIALS.legWood, 4]} />
      <instancedMesh ref={cuffsRef} args={[CUFF_GEO, rimMaterial, 4]} />
    </>
  )
}

/**
 * Victorian scientific experiment workstation table (ergonomic 0.75m tabletop height).
 * Features dark antique wood, period baize/leather inlay, restrained brass trim,
 * turned legs with brass foot cuffs, a front brass identification plaque,
 * interactive lesson trigger button(s), and a wall-mounted station placard when
 * the shared TutorialBoard is docked at another station.
 */
export function WorkshopStationTable({
  stationId,
  stationRoman,
  stationTitle,
  lessonSubtitle,
  instructionText,
  position,
  rotation,
  boardDockPosition,
  boardDockRotation,
  tableWidth = 1.8,
  tableDepth = 0.72,
  woodColor = '#2d160e',
  inlayColor = '#064e3b',
  accentColor = '#c49a45',
  isBoardDockedHere,
  activeTab,
  lessonActions,
  onSelectTab,
  children,
}: WorkshopStationTableProps) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)

  const halfW = tableWidth / 2
  const halfD = tableDepth / 2
  const legX = halfW - 0.1
  const legZ = halfD - 0.08

  const woodMaterial = useMemo(
    () => new MeshStandardMaterial({ color: woodColor, roughness: 0.62 }),
    [woodColor]
  )
  const inlayMaterial = useMemo(
    () => new MeshStandardMaterial({ color: inlayColor, roughness: 0.88 }),
    [inlayColor]
  )
  const rimMaterial = useMemo(
    () =>
      accentColor === '#c49a45'
        ? SHARED_TABLE_MATERIALS.brassTrim
        : new MeshStandardMaterial({ color: accentColor, metalness: 0.82, roughness: 0.32 }),
    [accentColor]
  )

  return (
    <group name={`workshop-station-${stationId}`}>
      {/* ================================================================== */}
      {/* 1. PHYSICAL VICTORIAN EXPERIMENT TABLE (Top Surface at Y = 0.75m)  */}
      {/* ================================================================== */}
      <group position={position} rotation={rotation}>
        <RigidBody type="fixed" colliders="cuboid">
          {/* Heavy Antique Wood Tabletop Slab (Y: 0.69 to 0.75) */}
          <mesh position={[0, 0.72, 0]} material={woodMaterial}>
            <boxGeometry args={[tableWidth, 0.06, tableDepth]} />
          </mesh>

          {/* Under-table Carved Apron Frame */}
          <mesh position={[0, 0.66, 0]} material={SHARED_TABLE_MATERIALS.apron}>
            <boxGeometry args={[tableWidth - 0.16, 0.06, tableDepth - 0.12]} />
          </mesh>

          {/* Lower Cross-Stretcher Shelf (Victorian Lab Table Detailing) */}
          <mesh position={[0, 0.18, 0]} material={SHARED_TABLE_MATERIALS.shelf}>
            <boxGeometry args={[tableWidth - 0.22, 0.025, tableDepth - 0.2]} />
          </mesh>

          {/* 4 Turned Antique Wood Legs with Brass Foot Cuffs (Instanced) */}
          <StationTableLegs legX={legX} legZ={legZ} rimMaterial={rimMaterial} />
        </RigidBody>

        {/* Baize / Leather Tabletop Inlay Surface (Y = 0.751) */}
        <mesh position={[0, 0.751, 0]} rotation={[-Math.PI / 2, 0, 0]} material={inlayMaterial}>
          <planeGeometry args={[tableWidth - 0.1, tableDepth - 0.1]} />
        </mesh>

        {/* Restrained Aged-Brass Perimeter Rim */}
        <mesh position={[0, 0.73, 0]} material={rimMaterial}>
          <boxGeometry args={[tableWidth + 0.018, 0.018, tableDepth + 0.018]} />
        </mesh>

        {/* Front Apron Brass Identification Nameplate */}
        <group position={[0, 0.665, halfD - 0.052]}>
          <mesh material={SHARED_TABLE_MATERIALS.plateBacking}>
            <boxGeometry args={[0.88, 0.046, 0.014]} />
          </mesh>
          <mesh position={[0, 0, 0.008]} material={SHARED_TABLE_MATERIALS.plateFace}>
            <planeGeometry args={[0.84, 0.038]} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0, 0.011]}
              fontSize={0.022}
              color="#fef08a"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
              letterSpacing={0.04}
            >
              {`STATION ${stationRoman} — ${stationTitle.toUpperCase()}`}
            </Text>
          </Suspense>
        </group>

        {/* Small Angled Brass Tabletop Instruction Plaque (Rear-Left Corner) */}
        <group position={[-halfW + 0.31, 0.79, -halfD + 0.12]} rotation={[-0.38, 0, 0]}>
          <mesh material={SHARED_TABLE_MATERIALS.angledPlaqueBacking}>
            <boxGeometry args={[0.5, 0.11, 0.012]} />
          </mesh>
          <mesh position={[0, 0, 0.007]} material={SHARED_TABLE_MATERIALS.angledPlaqueFace}>
            <planeGeometry args={[0.47, 0.092]} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              position={[0, 0, 0.01]}
              fontSize={0.015}
              maxWidth={0.44}
              lineHeight={1.25}
              color="#fef08a"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
            >
              {`${lessonSubtitle}\n${instructionText}`}
            </Text>
          </Suspense>
        </group>

        {/* Interactive Lesson Access Button(s) along Rear-Right Tabletop Edge */}
        <group position={[halfW - 0.34, 0.785, -halfD + 0.12]} rotation={[-0.38, 0, 0]}>
          {lessonActions.map((act, idx) => {
            const isSelected = activeTab === act.tabIndex
            const count = lessonActions.length
            const btnW = count >= 3 ? 0.175 : count === 2 ? 0.26 : 0.46
            const step = count >= 3 ? 0.19 : 0.29
            const offsetX = count === 1 ? 0 : (idx - (count - 1) / 2) * step
            return (
              <group
                key={act.tabIndex}
                position={[offsetX, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectTab(act.tabIndex)
                }}
                onPointerOver={(e) => {
                  e.stopPropagation()
                  setInteractionPrompt(act.prompt)
                }}
                onPointerOut={() => setInteractionPrompt(null)}
              >
                <mesh castShadow>
                  <boxGeometry args={[btnW, 0.085, 0.018]} />
                  <meshStandardMaterial
                    color={isSelected ? '#c49a45' : '#1e293b'}
                    metalness={isSelected ? 0.75 : 0.35}
                    roughness={0.35}
                    emissive={isSelected ? '#854d0e' : '#000000'}
                    emissiveIntensity={isSelected ? 0.25 : 0}
                  />
                </mesh>
                <Suspense fallback={null}>
                  <Text
                    position={[0, 0, 0.012]}
                    fontSize={count >= 3 ? 0.0145 : count === 2 ? 0.016 : 0.019}
                    color={isSelected ? '#09090b' : '#fef08a'}
                    anchorX="center"
                    anchorY="middle"
                    fontWeight="bold"
                  >
                    {act.label}
                  </Text>
                </Suspense>
              </group>
            )
          })}
        </group>

        {/* Station-Specific Interactive Experiment Apparatus (Y = 0.75m) */}
        <group position={[0, 0.75, 0]}>{children}</group>
      </group>

      {/* ================================================================== */}
      {/* 2. WALL STATION PLACARD (Visible when shared board is docked elsewhere) */}
      {/* ================================================================== */}
      {!isBoardDockedHere && (
        <group position={boardDockPosition} rotation={boardDockRotation}>
          {/* Aged Wood Backing Frame */}
          <mesh material={SHARED_TABLE_MATERIALS.wallPlacardFrame}>
            <boxGeometry args={[1.56, 0.78, 0.035]} />
          </mesh>
          {/* Brass Border */}
          <mesh position={[0, 0, 0.014]} material={SHARED_TABLE_MATERIALS.wallPlacardBorder}>
            <boxGeometry args={[1.5, 0.72, 0.01]} />
          </mesh>
          {/* Dark Slate Face */}
          <mesh position={[0, 0, 0.02]} material={SHARED_TABLE_MATERIALS.wallPlacardFace}>
            <planeGeometry args={[1.44, 0.66]} />
          </mesh>

          <Suspense fallback={null}>
            <Text
              position={[0, 0.16, 0.028]}
              fontSize={0.044}
              color="#fef08a"
              anchorX="center"
              anchorY="middle"
              fontWeight="bold"
              lineHeight={1.2}
              textAlign="center"
            >
              {`WORKSTATION ${stationRoman}\n${stationTitle}`}
            </Text>
            <Text
              position={[0, -0.05, 0.028]}
              fontSize={0.024}
              maxWidth={1.32}
              lineHeight={1.3}
              color="#cbd5e1"
              anchorX="center"
              anchorY="middle"
              textAlign="center"
            >
              {`${lessonSubtitle}\n\n${instructionText}`}
            </Text>
          </Suspense>

          {/* Clickable Wall Button(s) to Dock Full Lesson Board Here */}
          <group position={[0, -0.22, 0.028]}>
            {lessonActions.map((act, idx) => {
              const count = lessonActions.length
              const btnW = count >= 3 ? 0.42 : count === 2 ? 0.58 : 0.78
              const step = count >= 3 ? 0.45 : 0.64
              const offsetX = count === 1 ? 0 : (idx - (count - 1) / 2) * step
              return (
                <group
                  key={`wall-${act.tabIndex}`}
                  position={[offsetX, 0, 0]}
                  onClick={(e) => {
                    e.stopPropagation()
                    onSelectTab(act.tabIndex)
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation()
                    setInteractionPrompt(act.prompt)
                  }}
                  onPointerOut={() => setInteractionPrompt(null)}
                >
                  <mesh material={SHARED_TABLE_MATERIALS.wallBtnMaterial}>
                    <boxGeometry args={[btnW, 0.1, 0.022]} />
                  </mesh>
                  <Suspense fallback={null}>
                    <Text
                      position={[0, 0, 0.014]}
                      fontSize={count >= 3 ? 0.024 : 0.028}
                      color="#fef08a"
                      anchorX="center"
                      anchorY="middle"
                      fontWeight="bold"
                    >
                      {act.label}
                    </Text>
                  </Suspense>
                </group>
              )
            })}
          </group>
        </group>
      )}
    </group>
  )
}
