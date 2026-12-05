import { sunPosition } from './sun'

// 해 고도에 따라 하늘·바다·모래 색을 정함
// 고도별 기준 색을 정해 두고, 그 사이는 섞어서(보간) 자연스럽게 바뀌게
type Rgb = [number, number, number]

const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb
const toHex = (c: Rgb) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

export function mix(a: string, b: string, t: number) {
  const x = hex(a)
  const y = hex(b)
  return toHex(x.map((v, i) => v + (y[i] - v) * t) as Rgb)
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

// [고도, 하늘 위, 하늘 중간, 수평선 근처]
const SKY: [number, string, string, string][] = [
  [-18, '#05071a', '#0a0e26', '#141a3a'],
  [-10, '#0a1030', '#1a1f4a', '#2e2d60'],
  [-5, '#1b2254', '#4a3f7c', '#9a6590'],
  [-1, '#2f3f80', '#a0709e', '#f58e6a'],
  [2, '#4a68ad', '#e597b5', '#f6a04d'],
  [8, '#5f96cf', '#b9c7dd', '#f8d9a0'],
  [20, '#4a9ad4', '#8cc4e6', '#cfe7ef'],
  [60, '#3a8bcd', '#7fbfe6', '#cdeaf4'],
]

function skyAt(alt: number) {
  const a = Math.min(60, Math.max(-18, alt))
  const i = Math.max(0, SKY.findIndex(([h]) => h >= a) - 1)
  const [h0, ...c0] = SKY[i]
  const [h1, ...c1] = SKY[i + 1]
  const t = (a - h0) / (h1 - h0)
  return c0.map((c, k) => mix(c, c1[k], t)) as [string, string, string]
}

export function campScene(date: Date) {
  const { altitude, azimuth } = sunPosition(date)
  const [skyTop, skyMid, skyHorizon] = skyAt(altitude)

  // 0 = 깜깜한 밤, 1 = 환한 낮
  const light = clamp01((altitude + 8) / 20)
  // 노을빛: 해가 수평선 근처일 때 가장 진함
  const golden = clamp01(1 - Math.abs(altitude - 1) / 9)
  const morning = azimuth < 180

  return {
    altitude,
    azimuth,
    morning,
    light,
    golden,
    skyTop,
    skyMid,
    skyHorizon,
    stars: clamp01((-altitude - 3) / 9),
    sunColor: mix('#ff6a3d', '#fff4cc', clamp01(altitude / 15)),
    seaFar: mix(mix(skyHorizon, '#2b93b8', 0.45), '#0a1430', 1 - light),
    seaNear: mix('#3fc7b3', '#0b1a30', 1 - light),
    sand: mix(mix('#f0d5a3', '#f4b98a', golden * 0.5), '#2a2438', 1 - light),
    label: label(altitude, morning),
  }
}

function label(alt: number, morning: boolean) {
  if (alt > 8) return '맑은 낮'
  if (alt > 0) return morning ? '아침 햇살' : '노을 지는 중'
  if (alt > -6) return morning ? '여명' : '블루아워'
  return '별 보는 밤'
}
