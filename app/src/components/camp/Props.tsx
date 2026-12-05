import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { BAR, FIRE, STAGE } from '../../lib/campWorld'
import { tapHandler } from './tap'

// 간판 글씨: 캔버스에 그려서 그림(텍스처)으로 붙임 (폰트 파일 따로 안 받아도 됨)
function useSignTexture(lines: { text: string; size: number; color: string }[], bg: string, w = 512, h = 256) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [w, h])

  useEffect(() => {
    const draw = () => {
      const ctx = (texture.image as HTMLCanvasElement).getContext('2d')!
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const total = lines.reduce((s, l) => s + l.size * 1.1, 0)
      let y = (h - total) / 2
      for (const l of lines) {
        ctx.font = `${l.size}px Anton, sans-serif`
        ctx.fillStyle = l.color
        ctx.fillText(l.text, w / 2, y + (l.size * 1.1) / 2)
        y += l.size * 1.1
      }
      texture.needsUpdate = true
    }
    draw()
    // Anton 글꼴이 늦게 로드되면 한 번 더
    void document.fonts.load('40px Anton').then(draw)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texture])
  return texture
}

type TapProps = { onTap: (e: ThreeEvent<MouseEvent>) => void }

// ---------- 모닥불 (24시간 꺼지지 않음) ----------
// 불꽃 혀 여러 개 겹치기: [색, 반지름, 높이, x, z, 투명도] — 겹친 곳일수록 밝게 (가산 혼합)
const FLAMES: [string, number, number, number, number, number][] = [
  ['#e8352b', 0.42, 1.3, 0.12, 0.05, 0.75],
  ['#e8352b', 0.36, 1.1, -0.18, -0.08, 0.7],
  ['#e8352b', 0.3, 0.95, 0.05, -0.2, 0.7],
  ['#f6a04d', 0.3, 1.0, -0.05, 0.05, 0.8],
  ['#f6a04d', 0.22, 0.8, 0.15, -0.1, 0.8],
  ['#f8df8b', 0.18, 0.65, 0, 0, 0.9],
]

const newSparks = () =>
  Array.from({ length: 40 }, () => ({ x: 0, y: Math.random() * 3, z: 0, vx: 0, vz: 0, speed: 0.6 + Math.random() }))

export function Campfire({ fire, dark, onTap }: { fire: number; dark: number } & TapProps) {
  const flames = useRef<THREE.Group>(null)
  const light = useRef<THREE.PointLight>(null)
  const sparks = useRef<THREE.Points>(null)
  const sparkData = useMemo(() => newSparks(), [])
  const sparkPos = useMemo(() => new Float32Array(sparkData.length * 3), [sparkData])
  const scale = useRef(1)

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    scale.current += (fire - scale.current) * Math.min(1, dt * 3)
    const s = scale.current
    flames.current?.children.forEach((f, i) => {
      f.scale.set(s * (1 + Math.sin(t * (9 + i * 3) + i) * 0.08), s * (1 + Math.sin(t * (13 + i * 2)) * 0.15), s)
      f.rotation.y = t * (0.6 + i * 0.4)
    })
    if (light.current) light.current.intensity = (1.5 + dark * 9) * s * (0.85 + Math.sin(t * 17) * 0.08 + Math.sin(t * 7.3) * 0.07)
    sparkData.forEach((p, i) => {
      p.y += dt * p.speed * s
      p.x += p.vx * dt
      p.z += p.vz * dt
      if (p.y > 3.2 * s) {
        p.y = 0.4
        p.x = (Math.random() - 0.5) * 0.4
        p.z = (Math.random() - 0.5) * 0.4
        p.vx = (Math.random() - 0.5) * 0.5
        p.vz = (Math.random() - 0.5) * 0.5
      }
      sparkPos.set([p.x, p.y, p.z], i * 3)
    })
    if (sparks.current) sparks.current.geometry.attributes.position.needsUpdate = true
  })

  return (
    <group position={[FIRE.x, 0, FIRE.z]} onClick={tapHandler(onTap)}>
      {/* 누르기 쉽게 투명한 큰 판정 영역 */}
      <mesh position-y={0.8} visible={false}>
        <cylinderGeometry args={[1.4, 1.4, 1.8]} />
      </mesh>
      {/* 돌 */}
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 0.85, 0.1, Math.sin(a) * 0.85]} scale={[0.22, 0.16, 0.2]}>
            <dodecahedronGeometry />
            <meshStandardMaterial color="#7a716c" roughness={1} />
          </mesh>
        )
      })}
      {/* 장작 */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position-y={0.15} rotation={[0, (i * Math.PI) / 3, Math.PI / 2.3]}>
          <cylinderGeometry args={[0.09, 0.11, 1.3, 7]} />
          <meshStandardMaterial color="#5a3a22" roughness={1} />
        </mesh>
      ))}
      {/* 불꽃: 바깥 빨강 → 안쪽 노랑 */}
      <group ref={flames} position-y={0.15}>
        {FLAMES.map(([color, r, h, x, z, opacity], i) => (
          <mesh key={i} position={[x, h / 2, z]}>
            <coneGeometry args={[r, h, 7]} />
            <meshBasicMaterial
              color={color}
              transparent
              opacity={opacity}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
      {/* 불 주변 은은한 빛무리 */}
      <mesh position-y={0.9}>
        <sphereGeometry args={[1.1, 16, 12]} />
        <meshBasicMaterial color="#ff8a3d" transparent opacity={0.08 + dark * 0.08} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <pointLight ref={light} position-y={1.2} color="#ff8a3d" distance={22} decay={1.4} />
      <points ref={sparks}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[sparkPos, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#ffd27a" size={0.07} transparent opacity={0.9} />
      </points>
      {/* 둘레 통나무 의자 */}
      {[0.6, 2.2, 3.8, 5.2].map((a, i) => (
        <mesh key={i} position={[Math.cos(a) * 2.6, 0.2, Math.sin(a) * 2.6]} rotation={[Math.PI / 2, 0, -a + Math.PI / 2]}>
          <cylinderGeometry args={[0.22, 0.22, 1.5, 10]} />
          <meshStandardMaterial color="#7a5232" roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

// ---------- 비치사이드 바 ----------
export function Bar({ dark, onTap }: { dark: number } & TapProps) {
  const sign = useSignTexture([{ text: 'BEACH BAR', size: 120, color: '#f8df8b' }], '#161412', 512, 160)
  const bulbs = useMemo(() => {
    // 바 지붕 → 모닥불 쪽 기둥까지 늘어진 줄 전구
    const from = new THREE.Vector3(BAR.x - 2.6, 2.6, BAR.z + 1.2)
    const to = new THREE.Vector3(3, 2.9, -2.5)
    const mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, -0.9, 0))
    const curve = new THREE.QuadraticBezierCurve3(from, mid, to)
    return { curve, points: curve.getPoints(14) }
  }, [])
  const glow = 0.4 + dark * 2.6

  return (
    <>
      <group position={[BAR.x, 0, BAR.z]} rotation-y={-0.75} onClick={tapHandler(onTap)}>
        {/* 기둥 4개 */}
        {[
          [-2.6, -1.4],
          [2.6, -1.4],
          [-2.6, 1.4],
          [2.6, 1.4],
        ].map(([x, z]) => (
          <mesh key={`${x}${z}`} position={[x, 1.3, z]}>
            <cylinderGeometry args={[0.1, 0.12, 2.6, 6]} />
            <meshStandardMaterial color="#7a5232" />
          </mesh>
        ))}
        {/* 초가 지붕 */}
        <mesh position-y={3.15} rotation-y={Math.PI / 4}>
          <coneGeometry args={[4.2, 1.5, 4]} />
          <meshStandardMaterial color="#d4a356" roughness={1} flatShading />
        </mesh>
        {/* 뒤쪽 선반 + 병 */}
        <mesh position={[0, 1.4, -1.2]}>
          <boxGeometry args={[4.6, 1.6, 0.3]} />
          <meshStandardMaterial color="#e9c98f" />
        </mesh>
        {['#3fc7b3', '#e8352b', '#f6a04d', '#2b93b8', '#3fc7b3', '#f59ad3', '#f6a04d'].map((c, i) => (
          <mesh key={i} position={[-1.8 + i * 0.6, 1.75, -1.0]}>
            <cylinderGeometry args={[0.07, 0.08, 0.38, 8]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={dark * 0.6} />
          </mesh>
        ))}
        {/* 카운터 */}
        <mesh position={[0, 0.55, 0.9]}>
          <boxGeometry args={[4.8, 1.1, 0.7]} />
          <meshStandardMaterial color="#9a6538" />
        </mesh>
        <mesh position={[0, 1.13, 0.9]}>
          <boxGeometry args={[5.1, 0.08, 0.9]} />
          <meshStandardMaterial color="#6e4526" />
        </mesh>
        <mesh position={[0, 0.6, 1.26]}>
          <planeGeometry args={[2.4, 0.75]} />
          <meshBasicMaterial map={sign} toneMapped={false} />
        </mesh>
        {/* 바 안쪽 따뜻한 불빛 */}
        <pointLight position={[0, 2.2, 0]} color="#ffb347" intensity={dark * 14} distance={9} />
        {/* 스툴 */}
        {[-1.6, 0, 1.6].map((x) => (
          <mesh key={x} position={[x, 0.4, 1.8]}>
            <cylinderGeometry args={[0.25, 0.18, 0.8, 8]} />
            <meshStandardMaterial color="#6e4526" />
          </mesh>
        ))}
      </group>

      {/* 줄 전구 */}
      <mesh position={[3, 1.45, -2.5]}>
        <cylinderGeometry args={[0.06, 0.06, 2.9]} />
        <meshStandardMaterial color="#6e4526" />
      </mesh>
      <mesh>
        <tubeGeometry args={[bulbs.curve, 20, 0.012, 4]} />
        <meshBasicMaterial color="#2a2430" />
      </mesh>
      {bulbs.points.slice(1, -1).map((p, i) => (
        <mesh key={i} position={[p.x, p.y - 0.08, p.z]}>
          <sphereGeometry args={[0.07, 8, 6]} />
          <meshStandardMaterial color="#ffe7a8" emissive="#ffd27a" emissiveIntensity={glow} toneMapped={false} />
        </mesh>
      ))}
    </>
  )
}

// ---------- 무대 ----------
const BEAMS = ['#f59ad3', '#3fc7b3', '#f8df8b', '#f59ad3']

export function Stage({ dark, onTap }: { dark: number } & TapProps) {
  const sign = useSignTexture(
    [
      { text: 'TGC', size: 150, color: '#f59ad3' },
      { text: 'BEACH STAGE', size: 52, color: '#f8df8b' },
    ],
    '#231d33',
  )
  const beams = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    beams.current?.children.forEach((b, i) => {
      b.rotation.z = Math.sin(t * 0.8 + i * 1.3) * 0.45
      b.rotation.x = Math.cos(t * 0.6 + i) * 0.2
    })
  })

  return (
    // 무대는 모닥불 쪽(오른쪽 앞)을 바라봄
    <group position={[STAGE.x, 0, STAGE.z]} rotation-y={0.75} onClick={tapHandler(onTap)}>
      <mesh position-y={0.5}>
        <boxGeometry args={[7, 1, 4]} />
        <meshStandardMaterial color="#3b3240" />
      </mesh>
      {/* 뒷벽 간판 */}
      <mesh position={[0, 2.9, -1.9]}>
        <boxGeometry args={[6.6, 3.8, 0.2]} />
        <meshStandardMaterial color="#231d33" />
      </mesh>
      <mesh position={[0, 3.1, -1.78]}>
        <planeGeometry args={[4.4, 2.2]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>
      {/* 트러스 기둥 + 지붕 */}
      {[-3.4, 3.4].map((x) =>
        [-1.9, 1.9].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 2.75, z]}>
            <boxGeometry args={[0.25, 5.5, 0.25]} />
            <meshStandardMaterial color="#4d4560" />
          </mesh>
        )),
      )}
      <mesh position-y={5.5}>
        <boxGeometry args={[7.2, 0.35, 4.2]} />
        <meshStandardMaterial color="#2a2430" />
      </mesh>
      {/* 스피커 */}
      {[-4.1, 4.1].map((x) => (
        <mesh key={x} position={[x, 1.1, 1.2]}>
          <boxGeometry args={[0.9, 2.2, 0.9]} />
          <meshStandardMaterial color="#1a1620" />
        </mesh>
      ))}
      {/* 조명: 어두워지면 켜져서 하늘로 쏘아 올림 */}
      <group ref={beams} position-y={5.4}>
        {BEAMS.map((c, i) => (
          <group key={i} position-x={-2.6 + i * 1.75}>
            {/* 원뿔을 뒤집어서 조명 쪽이 좁고 하늘 쪽이 넓게 */}
            <mesh position-y={9} rotation-x={Math.PI}>
              <coneGeometry args={[1.6, 18, 16, 1, true]} />
              <meshBasicMaterial
                color={c}
                transparent
                opacity={0.04 + dark * 0.22}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}
      </group>
      <pointLight position={[0, 4, 2]} color="#f59ad3" intensity={dark * 20} distance={12} />
    </group>
  )
}
