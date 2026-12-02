import { useRef } from 'react'
import { Group, Mesh } from 'three'
import { useFrame } from '@react-three/fiber'
import { useGameStore } from '../../../stores/gameStore'
import { soundManager } from '../../../audio/soundManager'

interface VaultMechanismProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  isUnlocked: boolean
  unlockProgress: number // 0 to 1
  doorOpenAngle: number // 0 to ~1.4 rad
}

export function VaultMechanism({
  position = [7.88, 1.75, -12.5],
  rotation = [0, -Math.PI / 2, 0],
  isUnlocked,
  unlockProgress,
  doorOpenAngle,
}: VaultMechanismProps) {
  const setInteractionPrompt = useGameStore((state) => state.setInteractionPrompt)
  const showNotification = useGameStore((state) => state.showNotification)

  const outerRingRef = useRef<Group>(null)
  const innerRingRef = useRef<Group>(null)
  const doorPivotRef = useRef<Group>(null)
  const boltsGroupRef = useRef<Group>(null)
  const lockIndicatorRef = useRef<Mesh>(null)

  // Smoothly update ring rotations, bolt retractions, and door hinge angle
  useFrame(() => {
    // 1. Concentric rings rotation animation
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = unlockProgress * Math.PI * 2
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z = -unlockProgress * Math.PI * 2
    }

    // 2. Door hinge swing animation
    if (doorPivotRef.current) {
      doorPivotRef.current.rotation.y = -doorOpenAngle
    }
  })

  // 16 Decorative Perimeter Rivets
  const perimeterRivets = Array.from({ length: 16 }).map((_, i) => {
    const angle = (i / 16) * Math.PI * 2
    const r = 1.16
    return {
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r,
      key: `rivet-${i}`,
    }
  })

  // 8 Heavy Radial Locking Bolts (arranged at 45 deg intervals)
  // When locked: bolt is at distance 0.94; when unlocked: retracts to distance 0.82
  const boltDistance = 0.94 - unlockProgress * 0.12
  const lockingBolts = Array.from({ length: 8 }).map((_, i) => {
    const angle = (i / 8) * Math.PI * 2
    return {
      angle,
      x: Math.cos(angle) * boltDistance,
      y: Math.sin(angle) * boltDistance,
      rotZ: angle,
      key: `bolt-${i}`,
    }
  })

  // Outer ring gear notches
  const gearNotches = Array.from({ length: 12 }).map((_, i) => {
    const angle = (i / 12) * Math.PI * 2
    const r = 0.88
    return {
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r,
      rotZ: angle,
      key: `notch-${i}`,
    }
  })

  // Inner ring alchemical studs
  const innerStuds = Array.from({ length: 8 }).map((_, i) => {
    const angle = (i / 8) * Math.PI * 2
    const r = 0.60
    return {
      x: Math.cos(angle) * r,
      y: Math.sin(angle) * r,
      key: `stud-${i}`,
    }
  })

  return (
    <group
      position={position}
      rotation={rotation}
      onPointerOver={(e) => {
        e.stopPropagation()
        setInteractionPrompt(
          isUnlocked
            ? 'Vault Door Open [Freedom Passage]'
            : 'Locked: The Master Bedchamber Vault Door [Bayesian Keypad Required]'
        )
      }}
      onPointerOut={() => setInteractionPrompt(null)}
      onClick={(e) => {
        e.stopPropagation()
        if (!isUnlocked) {
          soundManager.playLockedThud()
          showNotification(
            'The Master Bedchamber Vault is sealed by Bayesian locks. Input the probability on the console keypad.',
            'warning'
          )
        }
      }}
    >
      {/* 1. Static Wall Bulkhead Outer Portal Frame (Fixed to East Wall) */}
      <group position={[0, 0, -0.02]}>
        {/* Heavy Iron Portal Collar Rim */}
        <mesh receiveShadow castShadow rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[1.25, 1.28, 0.10, 48]} />
          <meshStandardMaterial color="#0b0f17" metalness={0.9} roughness={0.35} />
        </mesh>

        {/* Polished Brass Bevel Flange */}
        <mesh position={[0, 0, 0.05]}>
          <torusGeometry args={[1.24, 0.04, 16, 48]} />
          <meshStandardMaterial color="#b48c36" metalness={0.85} roughness={0.25} />
        </mesh>

        {/* 16 Perimeter Rivet Studs */}
        {perimeterRivets.map((rivet) => (
          <mesh key={rivet.key} position={[rivet.x, rivet.y, 0.06]} castShadow>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
          </mesh>
        ))}

        {/* Deep Escape Passage Alcove behind the vault door */}
        <mesh position={[0, 0, -0.22]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[1.08, 1.08, 0.40, 32]} />
          <meshStandardMaterial color="#030508" roughness={0.9} />
        </mesh>

        {/* Golden Freedom Light streaming through the open vault doorway (permanently mounted at 0 intensity when locked to avoid shader recompilation) */}
        <group position={[0, 0, 0.1]}>
          <pointLight
            color="#fbbf24"
            intensity={isUnlocked ? Math.min(3.5, unlockProgress * 4.0) : 0}
            distance={7.5}
            decay={2}
          />
          <spotLight
            position={[0, 0, -0.1]}
            target-position={[0, 0, 3]}
            color="#fef08a"
            intensity={isUnlocked ? Math.min(5.0, unlockProgress * 6.0) : 0}
            distance={9}
            angle={0.65}
            penumbra={0.7}
          />
        </group>
      </group>

      {/* 2. Hinged Heavy Vault Door Leaf */}
      {/* Hinge anchor is placed at the side (x = -1.10) */}
      <group position={[-1.10, 0, 0.04]} ref={doorPivotRef}>
        {/* Shift back by +1.10 so the center of the door aligns with the vault aperture when closed */}
        <group position={[1.10, 0, 0]}>
          {/* Main Circular Vault Door Bulkhead */}
          <mesh castShadow receiveShadow rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[1.06, 1.06, 0.08, 48]} />
            <meshStandardMaterial
              color="#131924"
              metalness={0.88}
              roughness={0.3}
            />
          </mesh>

          {/* Stepped Heavy Steel Outer Inlay */}
          <mesh position={[0, 0, 0.045]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.98, 0.98, 0.02, 48]} />
            <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.4} />
          </mesh>

          {/* 3. Outer Concentric Tumbler Gear Ring (Rotates Clockwise on Unlock) */}
          <group position={[0, 0, 0.06]} ref={outerRingRef}>
            <mesh castShadow>
              <torusGeometry args={[0.88, 0.035, 16, 48]} />
              <meshStandardMaterial color="#c59b27" metalness={0.92} roughness={0.22} />
            </mesh>
            {gearNotches.map((notch) => (
              <mesh
                key={notch.key}
                position={[notch.x, notch.y, 0]}
                rotation={[0, 0, notch.rotZ]}
                castShadow
              >
                <boxGeometry args={[0.04, 0.08, 0.03]} />
                <meshStandardMaterial color="#99701d" metalness={0.9} roughness={0.25} />
              </mesh>
            ))}
          </group>

          {/* 4. Eight Heavy Radial Locking Bolts (Retract Inwards on Unlock) */}
          <group ref={boltsGroupRef} position={[0, 0, 0.055]}>
            {lockingBolts.map((bolt) => (
              <mesh
                key={bolt.key}
                position={[bolt.x, bolt.y, 0]}
                rotation={[0, 0, bolt.rotZ]}
                castShadow
              >
                <boxGeometry args={[0.065, 0.16, 0.04]} />
                <meshStandardMaterial color="#475569" metalness={0.95} roughness={0.2} />
              </mesh>
            ))}
          </group>

          {/* 5. Inner Concentric Tumbler Ring (Rotates Counter-Clockwise on Unlock) */}
          <group position={[0, 0, 0.075]} ref={innerRingRef}>
            <mesh castShadow>
              <torusGeometry args={[0.60, 0.028, 16, 36]} />
              <meshStandardMaterial color="#0284c7" metalness={0.7} roughness={0.3} />
            </mesh>
            {innerStuds.map((stud) => (
              <mesh key={stud.key} position={[stud.x, stud.y, 0]} castShadow>
                <sphereGeometry args={[0.02, 10, 10]} />
                <meshStandardMaterial color="#38bdf8" metalness={0.8} roughness={0.25} />
              </mesh>
            ))}
          </group>

          {/* 6. Central Rotary Lock Mechanism & Status Core */}
          <group position={[0, 0, 0.09]}>
            {/* Center Dial Wheel Base */}
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.26, 0.28, 0.05, 32]} />
              <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.3} />
            </mesh>

            {/* Brass Outer Dial Ring */}
            <mesh position={[0, 0, 0.03]}>
              <torusGeometry args={[0.26, 0.02, 16, 32]} />
              <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
            </mesh>

            {/* Three Heavy Operating Spoke Handles */}
            {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((angle, idx) => (
              <mesh
                key={`spoke-${idx}`}
                position={[Math.cos(angle) * 0.18, Math.sin(angle) * 0.18, 0.035]}
                rotation={[0, 0, angle - Math.PI / 2]}
                castShadow
              >
                <cylinderGeometry args={[0.016, 0.016, 0.22, 12]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.95} roughness={0.15} />
              </mesh>
            ))}

            {/* Central Glowing Lock Core Lens */}
            <mesh
              ref={lockIndicatorRef}
              position={[0, 0, 0.045]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
            >
              <cylinderGeometry args={[0.11, 0.11, 0.025, 24]} />
              <meshStandardMaterial
                color={isUnlocked ? '#065f46' : '#7f1d1d'}
                emissive={isUnlocked ? '#10b981' : '#ef4444'}
                emissiveIntensity={isUnlocked ? 0.9 : 0.6}
                roughness={0.2}
              />
            </mesh>

            {/* Radial Core Indicator Light */}
            <pointLight
              position={[0, 0, 0.08]}
              color={isUnlocked ? '#34d399' : '#ef4444'}
              intensity={isUnlocked ? 1.5 : 0.8}
              distance={2.5}
            />
          </group>

          {/* Heavy Brass Hinge Mounting Bracket */}
          <mesh position={[-1.02, 0, 0.01]} castShadow>
            <boxGeometry args={[0.14, 0.50, 0.08]} />
            <meshStandardMaterial color="#c59b27" metalness={0.9} roughness={0.25} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

