// 3D 해변의 배치 (단위: 대략 1 = 1m)
// 바다(서쪽)가 화면 안쪽 -z 방향. 오른쪽 +x = 북쪽, 왼쪽 -x = 남쪽
export const SHORE_Z = -10 // 이보다 안쪽은 바다
export const FIRE = { x: 0, z: 0, radius: 1.6 }
export const BAR = { x: 7.5, z: -4 }
export const STAGE = { x: -8.5, z: -5 }

// 걸어 다닐 수 있는 모래사장 범위
export const BOUNDS = { minX: -22, maxX: 20, minZ: SHORE_Z + 0.5, maxZ: 14 }

// 처음 서는 자리: 모닥불 앞쪽 조금 떨어진 곳 (사람마다 살짝 다르게)
export function spawnPoint() {
  return { x: (Math.random() - 0.5) * 4, z: 4.5 + Math.random() * 1.5 }
}

// 걸어갈 수 있는 자리로 보정 (범위 밖 → 가장자리, 모닥불 안 → 불 둘레)
export function walkable(x: number, z: number) {
  x = Math.min(BOUNDS.maxX, Math.max(BOUNDS.minX, x))
  z = Math.min(BOUNDS.maxZ, Math.max(BOUNDS.minZ, z))
  const dx = x - FIRE.x
  const dz = z - FIRE.z
  const d = Math.hypot(dx, dz)
  if (d < FIRE.radius) {
    const k = FIRE.radius / (d || 1)
    return { x: FIRE.x + (d ? dx * k : 0), z: FIRE.z + (d ? dz * k : FIRE.radius) }
  }
  return { x, z }
}

// 모닥불 가까이(불멍 자리)에 멈추면 불을 보고 앉음
export const nearFire = (x: number, z: number) => Math.hypot(x - FIRE.x, z - FIRE.z) < 3.2

// 해의 방위각·고도 → 3D 방향 벡터
export function sunDirection(azimuth: number, altitude: number): [number, number, number] {
  const az = (azimuth * Math.PI) / 180
  const alt = (altitude * Math.PI) / 180
  return [Math.cos(alt) * Math.cos(az), Math.sin(alt), Math.cos(alt) * Math.sin(az)]
}
