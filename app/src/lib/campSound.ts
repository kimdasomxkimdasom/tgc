// 파도 소리 + 장작 타는 소리를 음원 파일 없이 브라우저에서 직접 만듦 (Web Audio)
// 둘 다 '잡음(노이즈)'이 재료: 낮은 소리만 남기고 크기를 천천히 키웠다 줄이면 파도,
// 높은 소리만 남겨 아주 짧게 '틱' 내면 장작 튀는 소리
export function createCampSound() {
  const ctx = new AudioContext()

  // 2초짜리 잡음을 만들어 반복 재생
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)

  // 파도: 잡음 → 낮은 소리만 → 8초 주기로 크게·작게
  const waves = ctx.createBufferSource()
  waves.buffer = noise
  waves.loop = true
  const lowpass = ctx.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 500
  const swell = ctx.createGain()
  swell.gain.value = 0.25
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 1 / 8
  const lfoDepth = ctx.createGain()
  lfoDepth.gain.value = 0.2
  lfo.connect(lfoDepth).connect(swell.gain)
  waves.connect(lowpass).connect(swell).connect(master)
  waves.start()
  lfo.start()

  // 장작: 랜덤한 간격으로 '틱'
  let crackleTimer = 0
  let crackleLevel = 1
  function crackle() {
    const src = ctx.createBufferSource()
    src.buffer = noise
    const highpass = ctx.createBiquadFilter()
    highpass.type = 'highpass'
    highpass.frequency.value = 1500 + Math.random() * 2500
    const env = ctx.createGain()
    const now = ctx.currentTime
    env.gain.setValueAtTime(0.25 * crackleLevel * Math.random(), now)
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.02 + Math.random() * 0.05)
    src.connect(highpass).connect(env).connect(master)
    src.start(now, Math.random() * 1.5, 0.1)
    crackleTimer = window.setTimeout(crackle, (40 + Math.random() * 400) / crackleLevel)
  }
  crackle()

  return {
    start() {
      void ctx.resume()
      master.gain.setTargetAtTime(0.8, ctx.currentTime, 0.5)
    },
    stop() {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.3)
    },
    // 장작을 넣으면 잠깐 더 자주·크게 탐
    setFire(level: number) {
      crackleLevel = level
    },
    close() {
      clearTimeout(crackleTimer)
      void ctx.close()
    },
  }
}

export type CampSound = ReturnType<typeof createCampSound>
