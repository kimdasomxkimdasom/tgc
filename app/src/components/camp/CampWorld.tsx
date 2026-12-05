import { useEffect, useRef, useState } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { Profile } from '../../lib/campProfile'
import type { Emote, Peer } from '../../lib/campRoom'
import type { campScene } from '../../lib/campSky'
import { BAR, FIRE, STAGE, walkable } from '../../lib/campWorld'
import Avatar from './Avatar'
import Environment from './Environment'
import { Bar, Campfire, Stage } from './Props'
import { tapHandler } from './tap'

type Spot = { x: number; z: number }

type Props = {
  scene: ReturnType<typeof campScene>
  fire: number
  me: Profile
  myTarget: Spot
  myStart: Spot
  myEmote: { type: Emote; at: number } | null
  myDrink: string | null
  peers: Peer[]
  onWalk: (spot: Spot) => void
  onFire: () => void
  onBar: () => void
  onStage: () => void
}

// 내 캐릭터를 따라다니는 카메라: 드래그로 돌리기, 핀치·휠로 확대/축소
function CameraRig({ follow }: { follow: React.RefObject<THREE.Vector3> }) {
  const controls = useRef<OrbitControlsImpl>(null)
  const { camera } = useThree()
  const last = useRef(new THREE.Vector3())

  useEffect(() => {
    last.current.copy(follow.current)
    // 캐릭터 뒤 위쪽에서 바다 쪽을 내려다봄
    camera.position.set(follow.current.x, 5.5, follow.current.z + 11)
    controls.current?.target.set(follow.current.x, 1.2, follow.current.z)
  }, [camera, follow])

  useFrame(() => {
    const c = controls.current
    if (!c) return
    // 캐릭터가 움직인 만큼 카메라도 같이 이동 (돌려 놓은 각도는 유지)
    const delta = follow.current.clone().sub(last.current)
    last.current.copy(follow.current)
    camera.position.add(delta)
    c.target.add(delta)
    c.update()
  })

  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      minDistance={3.5}
      maxDistance={26}
      maxPolarAngle={1.45}
      enableDamping
    />
  )
}

// 누른 자리에 잠깐 보이는 동그라미
function WalkMarker({ spot }: { spot: Spot & { at: number } }) {
  const ring = useRef<THREE.Mesh>(null)
  useFrame(() => {
    if (!ring.current) return
    const age = (performance.now() - spot.at) / 1000
    ring.current.visible = age < 0.8
    ring.current.scale.setScalar(1 + age)
    ;(ring.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 - age)
  })
  return (
    <mesh ref={ring} rotation-x={-Math.PI / 2} position={[spot.x, 0.03, spot.z]}>
      <ringGeometry args={[0.25, 0.35, 24]} />
      <meshBasicMaterial color="#fff6e8" transparent />
    </mesh>
  )
}

// 캠프 스태프(컴퓨터가 움직이는 캐릭터): 혼자 들어와도 해변이 비어 보이지 않게
const STAFF: { name: string; kind: Profile['kind']; color: string; spots: Spot[] }[] = [
  {
    name: '스태프 소라',
    kind: 'human',
    color: '#3fc7b3',
    spots: [{ x: BAR.x - 1, z: BAR.z + 2.2 }, { x: BAR.x + 1.5, z: BAR.z + 2.4 }, { x: 6, z: 2 }],
  },
  {
    name: '스태프 뼈철이',
    kind: 'skull',
    color: '#fff',
    spots: [{ x: STAGE.x + 4, z: STAGE.z + 4 }, { x: STAGE.x + 6, z: STAGE.z + 2 }, { x: FIRE.x - 2.4, z: FIRE.z + 1 }],
  },
  {
    name: '스태프 뚱이',
    kind: 'mudskipper',
    color: '#fff',
    spots: [{ x: -4, z: -8.6 }, { x: 3, z: -8.8 }, { x: 1.8, z: 2 }],
  },
]
const EMOTES: Emote[] = ['wave', 'dance', 'cheers', 'clap']

function Staff({ index }: { index: number }) {
  const s = STAFF[index]
  const [target, setTarget] = useState(s.spots[0])
  const [emote, setEmote] = useState<{ type: Emote; at: number } | null>(null)

  useEffect(() => {
    const timer = setInterval(
      () => {
        if (Math.random() < 0.4) setEmote({ type: EMOTES[Math.floor(Math.random() * EMOTES.length)], at: Date.now() })
        else setTarget(s.spots[Math.floor(Math.random() * s.spots.length)])
      },
      6000 + index * 1700,
    )
    return () => clearInterval(timer)
  }, [s, index])

  return <Avatar kind={s.kind} color={s.color} name={s.name} target={target} emote={emote} />
}

export default function CampWorld(p: Props) {
  const dark = 1 - p.scene.light
  const myPos = useRef(new THREE.Vector3(p.myStart.x, 0, p.myStart.z))
  const [marker, setMarker] = useState<(Spot & { at: number }) | null>(null)

  const walk = (e: ThreeEvent<MouseEvent>) => {
    const spot = walkable(e.point.x, e.point.z)
    setMarker({ ...spot, at: performance.now() })
    p.onWalk(spot)
  }

  return (
    <>
      <Environment scene={p.scene} />
      <CameraRig follow={myPos} />

      {/* 바닥 어디든 누르면 그쪽으로 걸어감 (보이지 않는 판) */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.02} onClick={tapHandler(walk)}>
        <planeGeometry args={[200, 200]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {marker && <WalkMarker spot={marker} />}

      <Campfire fire={p.fire} dark={dark} onTap={p.onFire} />
      <Bar dark={dark} onTap={p.onBar} />
      <Stage dark={dark} onTap={p.onStage} />

      <Avatar
        kind={p.me.kind}
        color={p.me.color}
        name={p.me.name}
        isMe
        target={p.myTarget}
        start={p.myStart}
        emote={p.myEmote}
        drink={p.myDrink}
        posRef={myPos}
      />
      {p.peers.map((peer) => (
        <Avatar
          key={peer.id}
          kind={peer.kind}
          color={peer.color}
          name={peer.name}
          target={{ x: peer.x, z: peer.z }}
          emote={peer.emote}
          drink={peer.drink}
        />
      ))}
      {STAFF.map((_, i) => (
        <Staff key={i} index={i} />
      ))}
    </>
  )
}
