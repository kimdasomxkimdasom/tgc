import { useEffect, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { CharacterKind } from '../../lib/campProfile'
import { EMOTE_ICON, type Emote } from '../../lib/campRoom'
import { FIRE, nearFire } from '../../lib/campWorld'

// 캐릭터 3종을 기본 도형(공·원기둥·원뿔)으로 조립
// 움직이는 부위에 이름(body, legL, legR, armL, armR)을 붙여 두고 애니메이션에서 찾아 씀
const SKIN = '#f2c9a0'
const BONE = '#efe9da'

function Limb({ name, x, y, len, r, color, end }: { name: string; x: number; y: number; len: number; r: number; color: string; end?: string }) {
  // 관절(어깨·골반)을 기준으로 돌아가도록 그룹 위치 = 관절, 막대는 아래로
  return (
    <group name={name} position={[x, y, 0]}>
      <mesh position-y={-len / 2}>
        <cylinderGeometry args={[r, r * 0.9, len, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {end && (
        <mesh position-y={-len}>
          <sphereGeometry args={[r * 1.25, 10, 8]} />
          <meshStandardMaterial color={end} />
        </mesh>
      )}
    </group>
  )
}

function Human({ color }: { color: string }) {
  return (
    <>
      <Limb name="legL" x={-0.12} y={0.45} len={0.42} r={0.08} color="#2b3a55" end="#161412" />
      <Limb name="legR" x={0.12} y={0.45} len={0.42} r={0.08} color="#2b3a55" end="#161412" />
      <group name="body">
        <mesh position-y={0.7}>
          <cylinderGeometry args={[0.22, 0.26, 0.55, 12]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position-y={1.22}>
          <sphereGeometry args={[0.3, 20, 16]} />
          <meshStandardMaterial color={SKIN} />
        </mesh>
        {/* 머리카락: 공의 윗부분만 */}
        <mesh position-y={1.24} rotation-x={-0.25}>
          <sphereGeometry args={[0.315, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2.1]} />
          <meshStandardMaterial color="#3b2a20" />
        </mesh>
        {[-0.1, 0.1].map((x) => (
          <mesh key={x} position={[x, 1.2, 0.27]}>
            <sphereGeometry args={[0.035, 8, 6]} />
            <meshBasicMaterial color="#161412" />
          </mesh>
        ))}
        {[-0.17, 0.17].map((x) => (
          <mesh key={x} position={[x, 1.12, 0.24]}>
            <sphereGeometry args={[0.045, 8, 6]} />
            <meshBasicMaterial color="#f59ad3" transparent opacity={0.6} />
          </mesh>
        ))}
        <Limb name="armL" x={-0.3} y={0.92} len={0.4} r={0.065} color={color} end={SKIN} />
        <Limb name="armR" x={0.3} y={0.92} len={0.4} r={0.065} color={color} end={SKIN} />
      </group>
    </>
  )
}

function Skull() {
  return (
    <>
      <Limb name="legL" x={-0.12} y={0.45} len={0.42} r={0.035} color={BONE} end={BONE} />
      <Limb name="legR" x={0.12} y={0.45} len={0.42} r={0.035} color={BONE} end={BONE} />
      <group name="body">
        {/* 골반 + 척추 + 갈비뼈 */}
        <mesh position-y={0.48} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.12, 0.04, 8, 16]} />
          <meshStandardMaterial color={BONE} />
        </mesh>
        <mesh position-y={0.72}>
          <cylinderGeometry args={[0.035, 0.035, 0.5, 6]} />
          <meshStandardMaterial color={BONE} />
        </mesh>
        {[0.66, 0.76, 0.86].map((y, i) => (
          <mesh key={y} position-y={y} rotation={[Math.PI / 2, 0, -Math.PI / 2 - 0.9]}>
            <torusGeometry args={[0.2 - i * 0.02 + 0.03, 0.025, 6, 16, Math.PI * 1.6]} />
            <meshStandardMaterial color={BONE} />
          </mesh>
        ))}
        {/* 해골 머리 */}
        <mesh position-y={1.22}>
          <sphereGeometry args={[0.31, 20, 16]} />
          <meshStandardMaterial color={BONE} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.98, 0.08]}>
          <boxGeometry args={[0.32, 0.12, 0.26]} />
          <meshStandardMaterial color={BONE} />
        </mesh>
        {[-0.11, 0.11].map((x) => (
          <mesh key={x} position={[x, 1.24, 0.24]}>
            <sphereGeometry args={[0.085, 10, 8]} />
            <meshBasicMaterial color="#161412" />
          </mesh>
        ))}
        <mesh position={[0, 1.1, 0.29]} rotation-x={Math.PI}>
          <coneGeometry args={[0.04, 0.07, 3]} />
          <meshBasicMaterial color="#161412" />
        </mesh>
        {[-0.08, -0.03, 0.02, 0.07].map((x) => (
          <mesh key={x} position={[x + 0.005, 1.01, 0.215]}>
            <boxGeometry args={[0.035, 0.05, 0.01]} />
            <meshBasicMaterial color="#3a3530" />
          </mesh>
        ))}
        <Limb name="armL" x={-0.24} y={0.92} len={0.4} r={0.03} color={BONE} end={BONE} />
        <Limb name="armR" x={0.24} y={0.92} len={0.4} r={0.03} color={BONE} end={BONE} />
      </group>
    </>
  )
}

const MUD = '#8a7f66'
const MUD_DARK = '#5f574a'

function Mudskipper() {
  return (
    <group scale={1.25}>
      <group name="body">
        {/* 몸통은 뒤로 갈수록 가늘게, 머리는 크고 뭉툭하게 */}
        <mesh position={[0, 0.28, -0.1]} scale={[0.24, 0.22, 0.5]}>
          <sphereGeometry args={[1, 20, 14]} />
          <meshStandardMaterial color={MUD} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.32, 0.32]} scale={[0.3, 0.28, 0.3]}>
          <sphereGeometry args={[1, 20, 14]} />
          <meshStandardMaterial color={MUD} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.17, 0.25]} scale={[0.25, 0.1, 0.3]}>
          <sphereGeometry args={[1, 16, 10]} />
          <meshStandardMaterial color="#c9bc9c" />
        </mesh>
        {/* 꼬리 + 꼬리지느러미 */}
        <mesh position={[0, 0.27, -0.75]} rotation-x={-Math.PI / 2} scale={[0.8, 1, 0.9]}>
          <coneGeometry args={[0.16, 0.55, 10]} />
          <meshStandardMaterial color={MUD} />
        </mesh>
        <mesh position={[0, 0.28, -1.05]} scale={[0.03, 0.2, 0.16]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color={MUD_DARK} />
        </mesh>
        {/* 등지느러미 */}
        <mesh position={[0, 0.5, -0.25]} scale={[0.02, 0.14, 0.3]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color={MUD_DARK} />
        </mesh>
        {/* 파란 점박이 */}
        {[
          [0.22, 0.38, 0.2],
          [-0.24, 0.34, 0.05],
          [0.2, 0.3, -0.25],
          [-0.18, 0.42, -0.3],
          [0.1, 0.5, 0.1],
        ].map((p, i) => (
          <mesh key={i} position={p as [number, number, number]}>
            <sphereGeometry args={[0.035, 6, 6]} />
            <meshStandardMaterial color="#4fb3d9" emissive="#4fb3d9" emissiveIntensity={0.4} />
          </mesh>
        ))}
        {/* 머리 꼭대기 툭 튀어나온 눈 */}
        {[-0.1, 0.1].map((x) => (
          <group key={x} position={[x, 0.6, 0.4]}>
            <mesh>
              <sphereGeometry args={[0.1, 14, 10]} />
              <meshStandardMaterial color="#ebe4d0" />
            </mesh>
            <mesh position={[x * 0.25, 0.03, 0.07]}>
              <sphereGeometry args={[0.05, 10, 8]} />
              <meshBasicMaterial color="#161412" />
            </mesh>
          </group>
        ))}
        {/* 입 */}
        <mesh position={[0, 0.26, 0.6]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.08, 0.015, 6, 12, Math.PI]} />
          <meshBasicMaterial color="#3a3328" />
        </mesh>
        <group name="armL" />
        <group name="armR" />
      </group>
      {/* 가슴지느러미 = 짱뚱어의 '다리' (갯벌을 이걸로 기어 다님) */}
      {[-1, 1].map((side) => (
        <group key={side} name={side < 0 ? 'legL' : 'legR'} position={[side * 0.26, 0.15, 0.25]}>
          <mesh position={[side * 0.1, -0.05, 0]} scale={[0.14, 0.04, 0.1]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color={MUD_DARK} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

const SPEED = 3 // 초당 이동 거리

type Props = {
  kind: CharacterKind
  color: string
  name: string
  isMe?: boolean
  target: { x: number; z: number }
  start?: { x: number; z: number }
  emote: { type: Emote; at: number } | null
  drink?: string | null
  posRef?: React.RefObject<THREE.Vector3>
  hideLabel?: boolean // 캐릭터 고르기 미리보기에선 이름표 없이
}

export default function Avatar({ kind, color, name, isMe, target, start, emote, drink, posRef, hideLabel }: Props) {
  const root = useRef<THREE.Group>(null)
  const parts = useRef<Record<string, THREE.Object3D | undefined>>({})
  const phase = useRef(0)
  // 동작 말풍선은 3초 동안: 끝난 동작의 시각을 기억해서 숨김
  const [doneAt, setDoneAt] = useState(0)
  const showEmote = !!emote && emote.at !== doneAt
  useEffect(() => {
    if (!emote) return
    const timer = setTimeout(() => setDoneAt(emote.at), 3000)
    return () => clearTimeout(timer)
  }, [emote])

  useEffect(() => {
    const g = root.current
    if (!g) return
    parts.current = Object.fromEntries(['body', 'legL', 'legR', 'armL', 'armR'].map((n) => [n, g.getObjectByName(n)]))
  }, [kind])

  useFrame(({ clock }, dt) => {
    const g = root.current
    if (!g) return
    const t = clock.elapsedTime
    const { body, legL, legR, armL, armR } = parts.current

    // 목적지로 걷기
    const dx = target.x - g.position.x
    const dz = target.z - g.position.z
    const dist = Math.hypot(dx, dz)
    const moving = dist > 0.05
    if (moving) {
      const step = Math.min(dist, SPEED * dt)
      g.position.x += (dx / dist) * step
      g.position.z += (dz / dist) * step
      turnTo(g, Math.atan2(dx, dz), dt)
    }
    const sitting = !moving && nearFire(g.position.x, g.position.z)
    if (sitting) turnTo(g, Math.atan2(FIRE.x - g.position.x, FIRE.z - g.position.z), dt)
    posRef?.current?.copy(g.position)

    // 자세 초기화 후 상태별로
    const emoting = showEmote && emote ? emote.type : null
    phase.current += dt * (moving ? 10 : 2)
    const p = phase.current
    for (const part of [legL, legR, armL, armR]) part?.rotation.set(0, 0, 0)
    if (body) body.position.y = 0
    if (body) body.rotation.set(0, 0, 0)

    if (kind === 'mudskipper') {
      // 폴짝폴짝 + 지느러미 파닥
      if (moving) g.position.y = Math.abs(Math.sin(p * 0.6)) * 0.25
      else g.position.y += (0 - g.position.y) * 0.2
      const flap = moving ? Math.sin(p) * 0.6 : Math.sin(t * 2) * 0.15
      legL?.rotation.set(0, flap, 0)
      legR?.rotation.set(0, -flap, 0)
      if (emoting === 'dance' || emoting === 'clap') g.position.y = Math.abs(Math.sin(t * 8)) * 0.35
      if (emoting === 'wave' || emoting === 'cheers') body?.rotation.set(-0.4 + Math.sin(t * 10) * 0.15, 0, 0)
      if (emoting === 'dance') body?.rotation.set(0, 0, Math.sin(t * 8) * 0.4)
      return
    }

    if (moving) {
      const s = Math.sin(p)
      legL?.rotation.set(s * 0.7, 0, 0)
      legR?.rotation.set(-s * 0.7, 0, 0)
      armL?.rotation.set(-s * 0.5, 0, 0)
      armR?.rotation.set(s * 0.5, 0, 0)
      if (body) body.position.y = Math.abs(Math.cos(p)) * 0.05
    } else if (sitting) {
      if (body) body.position.y = -0.3
      legL?.rotation.set(-1.4, 0, 0)
      legR?.rotation.set(-1.4, 0, 0)
      g.position.y = 0
    } else if (body) {
      body.position.y = Math.sin(t * 2) * 0.01 // 숨쉬기
    }

    if (emoting === 'wave') armR?.rotation.set(0, 0, 2.6 + Math.sin(t * 12) * 0.35)
    if (emoting === 'cheers') armR?.rotation.set(-2.7, 0, 0.2)
    if (emoting === 'clap') {
      const c = Math.sin(t * 16) * 0.25
      armL?.rotation.set(-1.4, 0, -0.5 - c)
      armR?.rotation.set(-1.4, 0, 0.5 + c)
    }
    if (emoting === 'dance' && body) {
      body.position.y += Math.abs(Math.sin(t * 8)) * 0.12
      body.rotation.z = Math.sin(t * 8) * 0.2
      armL?.rotation.set(0, 0, -2.2 + Math.sin(t * 8) * 0.5)
      armR?.rotation.set(0, 0, 2.2 + Math.sin(t * 8) * 0.5)
    }
  })

  const s = start ?? target
  return (
    <group ref={root} position={[s.x, 0, s.z]}>
      {kind === 'human' && <Human color={color} />}
      {kind === 'skull' && <Skull />}
      {kind === 'mudskipper' && <Mudskipper />}
      {!hideLabel && (
      <Html position-y={kind === 'mudskipper' ? 1.2 : 1.85} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div className="flex flex-col items-center gap-1 whitespace-nowrap">
          {showEmote && emote && <span className="animate-bounce text-2xl">{EMOTE_ICON[emote.type]}</span>}
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold shadow ${isMe ? 'bg-butter text-ink' : 'bg-paper/90 text-ink'}`}
          >
            {isMe && <b className="mr-1 text-flare">나</b>}
            {drink && <span className="mr-0.5">{drink}</span>}
            {name}
          </span>
        </div>
      </Html>
      )}
    </group>
  )
}

// 바라보는 방향을 부드럽게 돌리기
function turnTo(g: THREE.Object3D, angle: number, dt: number) {
  let diff = angle - g.rotation.y
  diff = Math.atan2(Math.sin(diff), Math.cos(diff))
  g.rotation.y += diff * Math.min(1, dt * 10)
}
