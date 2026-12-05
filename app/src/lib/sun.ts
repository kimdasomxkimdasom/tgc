// 해 위치·일출·일몰 계산 (외부 API 없이 천문 공식으로)
// 공식 출처: suncalc (https://github.com/mourner/suncalc) 를 필요한 부분만 옮김
// 기준 위치: 신안 짱뚱어해수욕장 (증도)
export const JJANG_DDUNG_EO = { lat: 34.995, lng: 126.143 }

const rad = Math.PI / 180
const DAY_MS = 86_400_000
const J1970 = 2440588
const J2000 = 2451545
const OBLIQUITY = rad * 23.4397 // 지구 자전축 기울기
// 해의 윗부분이 수평선에 닿는 고도 (대기 굴절 + 해 반지름 보정)
const HORIZON = -0.833

const toDays = (date: Date) => date.valueOf() / DAY_MS - 0.5 + J1970 - J2000

// 고도(altitude): 수평선 위 각도. 0 = 수평선, 음수 = 해가 진 상태
// 방위각(azimuth): 북 0° · 동 90° · 남 180° · 서 270°
export function sunPosition(date: Date, { lat, lng } = JJANG_DDUNG_EO) {
  const d = toDays(date)
  const M = rad * (357.5291 + 0.98560028 * d)
  const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M))
  const L = M + C + rad * 102.9372 + Math.PI

  const dec = Math.asin(Math.sin(OBLIQUITY) * Math.sin(L))
  const ra = Math.atan2(Math.sin(L) * Math.cos(OBLIQUITY), Math.cos(L))

  const phi = rad * lat
  const H = rad * (280.16 + 360.9856235 * d) + rad * lng - ra

  const altitude = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H))
  // 공식 결과는 남쪽 기준이라 180°를 더해 북쪽 기준으로
  const azimuth = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) + Math.PI

  return { altitude: altitude / rad, azimuth: azimuth / rad }
}

// 한국 시간 기준 그날 0시
export function kstDayStart(date: Date) {
  const KST = 9 * 3_600_000
  return new Date(Math.floor((date.valueOf() + KST) / DAY_MS) * DAY_MS - KST)
}

// 그날의 일출·일몰: 10분 간격으로 훑어서 해가 수평선을 넘는 구간을 찾고, 그 안에서 반씩 좁혀 분 단위까지
export function sunTimes(date: Date) {
  const start = kstDayStart(date).valueOf()
  const above = (t: number) => sunPosition(new Date(t)).altitude > HORIZON
  const STEP = 10 * 60_000

  let sunrise: Date | null = null
  let sunset: Date | null = null
  for (let t = start; t < start + DAY_MS; t += STEP) {
    const a = above(t)
    if (a === above(t + STEP)) continue

    let lo = t
    let hi = t + STEP
    while (hi - lo > 30_000) {
      const mid = (lo + hi) / 2
      if (above(mid) === a) lo = mid
      else hi = mid
    }
    if (a) sunset = new Date(hi)
    else sunrise = new Date(hi)
  }
  return { sunrise, sunset }
}
