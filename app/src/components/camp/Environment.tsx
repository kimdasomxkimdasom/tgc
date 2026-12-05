import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mix, type campScene } from '../../lib/campSky'
import { SHORE_Z, sunDirection } from '../../lib/campWorld'

type Scene = ReturnType<typeof campScene>

// 하늘: 큰 공 안쪽에 그라데이션 + 해. 색은 campSky.ts가 해 고도로 정해 줌
const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const skyFragment = /* glsl */ `
  uniform vec3 top;
  uniform vec3 mid;
  uniform vec3 horizon;
  uniform vec3 sunDir;
  uniform vec3 sunColor;
  uniform float golden;
  varying vec3 vDir;
  void main() {
    float h = vDir.y;
    vec3 c = mix(horizon, mid, smoothstep(0.0, 0.22, h));
    c = mix(c, top, smoothstep(0.22, 0.75, h));
    float d = max(dot(vDir, sunDir), 0.0);
    c += sunColor * (pow(d, 12.0) * (0.15 + golden * 0.45) + pow(d, 300.0) * 0.6);
    c = mix(c, sunColor, smoothstep(0.99955, 0.9997, d)); // 해 원반
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`

function Sky({ scene }: { scene: Scene }) {
  const uniforms = useMemo(
    () => ({
      top: { value: new THREE.Color() },
      mid: { value: new THREE.Color() },
      horizon: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3() },
      sunColor: { value: new THREE.Color() },
      golden: { value: 0 },
    }),
    [],
  )
  const material = useRef<THREE.ShaderMaterial>(null)
  useEffect(() => {
    const u = material.current?.uniforms
    if (!u) return
    u.top.value.set(scene.skyTop)
    u.mid.value.set(scene.skyMid)
    u.horizon.value.set(scene.skyHorizon)
    u.sunDir.value.set(...sunDirection(scene.azimuth, scene.altitude))
    u.sunColor.value.set(scene.sunColor)
    u.golden.value = scene.golden
  }, [scene])

  return (
    <mesh>
      <sphereGeometry args={[400, 32, 16]} />
      <shaderMaterial
        ref={material}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
        uniforms={uniforms}
        vertexShader={skyVertex}
        fragmentShader={skyFragment}
      />
    </mesh>
  )
}

// 별: 하늘 위쪽 반구에 점 뿌리기, 밤일수록 진하게
const starPositions = new Float32Array(900 * 3)
for (let i = 0; i < 900; i++) {
  const theta = Math.random() * Math.PI * 2
  const y = 0.05 + Math.random() * 0.95
  const r = Math.sqrt(1 - y * y)
  starPositions.set([Math.cos(theta) * r * 380, y * 380, Math.sin(theta) * r * 380], i * 3)
}

function Stars({ opacity }: { opacity: number }) {
  const positions = starPositions
  if (opacity <= 0) return null
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#fff6e8" size={1.4} sizeAttenuation={false} transparent opacity={opacity} fog={false} />
    </points>
  )
}

// 바다: 잔잔하게 출렁이는 큰 판 + 해안선 파도 거품
function Sea({ scene }: { scene: Scene }) {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(800, 400, 120, 60)
    g.rotateX(-Math.PI / 2)
    g.translate(0, 0, SHORE_Z - 200)
    return g
  }, [])
  const base = useMemo(() => geometry.attributes.position.array.slice(), [geometry])
  const sea = useRef<THREE.Mesh>(null)
  const foam = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const g = sea.current?.geometry
    if (!g) return
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3]
      const z = base[i * 3 + 2]
      pos.setY(i, Math.sin(x * 0.15 + t * 0.8) * 0.08 + Math.sin(z * 0.2 + t * 1.1) * 0.1 - 0.15)
    }
    pos.needsUpdate = true
    g.computeVertexNormals()
    // 파도가 밀려왔다 빠지기 (8초 주기)
    if (foam.current) foam.current.position.z = SHORE_Z + 0.6 + Math.sin(t * 0.78) * 0.6
  })

  return (
    <>
      <mesh ref={sea} geometry={geometry}>
        <meshStandardMaterial
          color={mix(scene.seaFar, scene.seaNear, 0.5)}
          emissive={scene.seaFar}
          emissiveIntensity={0.7}
          roughness={0.25}
          metalness={0}
        />
      </mesh>
      <mesh ref={foam} rotation-x={-Math.PI / 2} position={[0, 0.02, SHORE_Z]}>
        <planeGeometry args={[120, 0.5]} />
        <meshBasicMaterial color="#fff6e8" transparent opacity={0.35 + scene.light * 0.4} />
      </mesh>
    </>
  )
}

// 수평선의 섬들 (신안 다도해)
const islands: [number, number, number, number][] = [
  [-150, -260, 70, 14],
  [-60, -320, 50, 9],
  [70, -280, 80, 16],
  [190, -240, 60, 10],
  [-240, -200, 55, 12],
]

export default function Environment({ scene }: { scene: Scene }) {
  const dark = 1 - scene.light
  const sunDir = sunDirection(scene.azimuth, scene.altitude)
  const sunUp = Math.min(1, Math.max(0, scene.altitude / 8))
  const sand = mix('#f0d5a3', '#f4b98a', scene.golden * 0.5)

  return (
    <>
      <fog attach="fog" args={[scene.skyHorizon, 60, 320]} />
      <Sky scene={scene} />
      <Stars opacity={scene.stars} />

      {/* 빛: 해 + 하늘빛 + 밤엔 푸른 달빛 */}
      <directionalLight position={sunDir.map((v) => v * 60) as [number, number, number]} color={scene.sunColor} intensity={sunUp * 2.4} />
      <hemisphereLight args={[scene.skyMid, sand, 0.35 + scene.light * 1.1]} />
      <directionalLight position={[20, 40, 30]} color="#8fa6ff" intensity={dark * 0.5} />

      <Sea scene={scene} />

      {/* 모래사장 + 젖은 모래 */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 40]}>
        <planeGeometry args={[400, 100]} />
        <meshStandardMaterial color={sand} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, SHORE_Z + 1.5]}>
        <planeGeometry args={[400, 3]} />
        <meshStandardMaterial color={mix(sand, '#8a7a66', 0.4)} roughness={0.5} />
      </mesh>

      {islands.map(([x, z, w, h], i) => (
        <mesh key={i} position={[x, -2, z]} scale={[w, h, w * 0.4]}>
          <sphereGeometry args={[1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshBasicMaterial color={mix(scene.skyHorizon, '#1a1d36', 0.55)} fog={false} />
        </mesh>
      ))}
    </>
  )
}
