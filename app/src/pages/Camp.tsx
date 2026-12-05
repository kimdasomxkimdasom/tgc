import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Link } from 'react-router-dom'
import BottomSheet from '../components/BottomSheet'
import CampWorld from '../components/camp/CampWorld'
import CharacterSelect from '../components/camp/CharacterSelect'
import { readProfile, saveProfile, type Profile } from '../lib/campProfile'
import { EMOTE_ICON, useCampRoom, type Emote } from '../lib/campRoom'
import { campScene } from '../lib/campSky'
import { createCampSound, type CampSound } from '../lib/campSound'
import { readCampStats, saveCampStats } from '../lib/campStats'
import { BAR, STAGE, spawnPoint, walkable } from '../lib/campWorld'
import { kstDayStart, sunTimes } from '../lib/sun'

// 온라인 캠프: 지금 이 시각 짱뚱어해수욕장의 하늘 아래, 24시간 꺼지지 않는 모닥불
// 3D 해변에서 내 캐릭터로 돌아다니고, 같이 접속한 사람들이 실시간으로 보임
const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const hm = (d: Date | null) => (d ? clock.format(d) : '--:--')

function until(from: Date, to: Date) {
  const min = Math.max(0, Math.round((to.valueOf() - from.valueOf()) / 60_000))
  const h = Math.floor(min / 60)
  return h ? `${h}시간 ${min % 60}분` : `${min}분`
}

// 다음에 올 일출 또는 일몰
function nextEvent(date: Date, today: ReturnType<typeof sunTimes>) {
  if (today.sunrise && date < today.sunrise) return `일출까지 ${until(date, today.sunrise)}`
  if (today.sunset && date < today.sunset) return `일몰까지 ${until(date, today.sunset)}`
  const tomorrow = sunTimes(new Date(date.valueOf() + 86_400_000)).sunrise
  return tomorrow ? `일출까지 ${until(date, tomorrow)}` : ''
}

const drinks = [
  { icon: '🍺', name: '시원한 생맥주', desc: '파도 소리엔 역시' },
  { icon: '🍹', name: '노을 에이드', desc: '오렌지·자몽, 노을 색 그대로' },
  { icon: '🥃', name: '하이볼', desc: '모닥불 앞 한 잔' },
  { icon: '☕', name: '따뜻한 코코아', desc: '새벽 바닷바람엔 이거' },
]

const emoteButtons: { type: Emote; label: string }[] = [
  { type: 'wave', label: '인사' },
  { type: 'dance', label: '춤' },
  { type: 'cheers', label: '건배' },
  { type: 'clap', label: '박수' },
]

type Sheet = 'stage' | 'bar' | 'worry' | 'character' | null

export default function Camp() {
  const [profile, setProfile] = useState<Profile | null>(readProfile)
  const [now, setNow] = useState(() => new Date())
  // 시간 여행: null이면 지금 시각, 숫자면 오늘 0시부터 몇 분째인지
  const [travel, setTravel] = useState<number | null>(null)
  const [fire, setFire] = useState(1)
  const [start] = useState(spawnPoint)
  const [target, setTarget] = useState(start)
  const [emote, setEmote] = useState<{ type: Emote; at: number } | null>(null)
  const [drink, setDrink] = useState<string | null>(null)
  const [sheet, setSheet] = useState<Sheet>(null)
  const [worry, setWorry] = useState('')
  const [stats, setStats] = useState(readCampStats)
  const [message, setMessage] = useState<string | null>(null)
  const [soundOn, setSoundOn] = useState(false)
  const sound = useRef<CampSound | null>(null)
  const [startedAt] = useState(() => Date.now())

  const room = useCampRoom(profile, start, {
    onFire: () => {
      setFire((f) => Math.min(1.7, f + 0.18))
      setMessage('누군가 장작을 넣었어요 🪵')
    },
    onWorry: () => {
      setFire(1.6)
      setMessage('누군가 고민을 태웠어요 🔥')
    },
  })

  // 하늘은 천천히 바뀌니까 20초마다 다시 계산
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 20_000)
    return () => clearInterval(timer)
  }, [])

  // 장작을 넣어 커진 불은 서서히 원래 크기로
  const burning = fire > 1
  useEffect(() => {
    if (!burning) return
    const timer = setInterval(() => setFire((f) => Math.max(1, f - 0.02)), 500)
    return () => clearInterval(timer)
  }, [burning])

  useEffect(() => {
    sound.current?.setFire(fire)
  }, [fire])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), 2600)
    return () => clearTimeout(timer)
  }, [message])

  useEffect(() => () => sound.current?.close(), [])

  const date = travel === null ? now : new Date(kstDayStart(now).valueOf() + travel * 60_000)
  const scene = campScene(date)
  const dayKey = kstDayStart(date).valueOf()
  const times = useMemo(() => sunTimes(new Date(dayKey)), [dayKey])
  const bulmeong = Math.max(0, Math.floor((now.valueOf() - startedAt) / 60_000))

  function updateStats(change: Partial<typeof stats>) {
    const next = { ...stats, ...change }
    setStats(next)
    saveCampStats(next)
  }

  function walkTo(spot: { x: number; z: number }) {
    const s = walkable(spot.x, spot.z)
    setTarget(s)
    room.move(s.x, s.z)
  }

  function doEmote(type: Emote) {
    setEmote({ type, at: Date.now() })
    room.emote(type)
  }

  function addLog() {
    setFire((f) => Math.min(1.7, f + 0.18))
    room.fire()
    updateStats({ logs: stats.logs + 1 })
    setMessage(`장작 하나 더 · 오늘 ${stats.logs + 1}개째`)
  }

  function burnWorry() {
    setSheet(null)
    setWorry('') // 고민 내용은 어디에도 남기지 않음 (다른 사람에겐 '태웠다'는 사실만 전달)
    setFire(1.7)
    room.worry()
    setMessage('훨훨 타서 날아갔어요 🔥')
    updateStats({ worries: stats.worries + 1 })
  }

  function toggleSound() {
    if (!sound.current) sound.current = createCampSound()
    if (soundOn) sound.current.stop()
    else sound.current.start()
    setSoundOn(!soundOn)
  }

  function toggleTravel() {
    setTravel(travel === null ? Math.floor((now.valueOf() - kstDayStart(now).valueOf()) / 60_000) : null)
  }

  return (
    // 화면 전체를 채우고 하단 탭바 뒤까지 풍경이 이어지게 (Layout의 탭바 여백을 상쇄)
    <div className="relative -mb-[calc(4rem+env(safe-area-inset-bottom))] h-dvh touch-none overflow-hidden bg-ink text-paper">
      {profile && (
        <Canvas flat dpr={[1, 2]} camera={{ fov: 62, near: 0.1, far: 1000 }}>
          <CampWorld
            scene={scene}
            fire={fire}
            me={profile}
            myStart={start}
            myTarget={target}
            myEmote={emote}
            myDrink={drink}
            peers={room.peers}
            onWalk={walkTo}
            onFire={addLog}
            onBar={() => {
              walkTo({ x: BAR.x - 1 + Math.random() * 2, z: BAR.z + 3 })
              setSheet('bar')
            }}
            onStage={() => {
              walkTo({ x: STAGE.x + 5 + Math.random() * 2, z: STAGE.z + 4 })
              setSheet('stage')
            }}
          />
        </Canvas>
      )}

      {/* 위: 지금 시각 · 일출 · 일몰 */}
      <header className="pointer-events-none absolute inset-x-3 top-3 rounded-2xl bg-ink/35 px-4 py-3 backdrop-blur-md">
        <div className="pointer-events-auto flex items-center gap-2">
          <h1 className="font-display text-lg uppercase tracking-wide">Online Camp</h1>
          <span className="rounded-full bg-paper/15 px-2 py-0.5 text-[11px] font-semibold">{scene.label}</span>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundOn ? '소리 끄기' : '파도·장작 소리 켜기'}
            className="ml-auto grid size-8 place-items-center rounded-full bg-paper/15 text-sm active:bg-paper/30"
          >
            {soundOn ? '🔊' : '🔈'}
          </button>
          <button
            type="button"
            onClick={toggleTravel}
            aria-label={travel === null ? '다른 시간 미리 보기' : '지금 시각으로 돌아가기'}
            className={`grid size-8 place-items-center rounded-full text-sm ${travel === null ? 'bg-paper/15' : 'bg-butter text-ink'}`}
          >
            🕰️
          </button>
          <button
            type="button"
            onClick={() => setSheet('character')}
            aria-label="캐릭터 바꾸기"
            className="grid size-8 place-items-center rounded-full bg-paper/15 text-sm active:bg-paper/30"
          >
            👤
          </button>
        </div>
        <p className="mt-1 flex items-baseline gap-2 text-xs text-paper/80">
          <span className="font-display text-2xl tracking-wide text-paper">{hm(date)}</span>
          <span>
            일출 {hm(times.sunrise)} · 일몰 {hm(times.sunset)}
          </span>
        </p>
        <p className="flex items-center gap-2 text-[11px] text-paper/70">
          <span>신안 짱뚱어해수욕장 · {nextEvent(date, times)}</span>
          <span className="ml-auto flex items-center gap-1 font-semibold text-paper">
            <span className={`size-1.5 rounded-full ${room.connected ? 'bg-teal' : 'bg-paper/40'}`} />
            {room.connected ? `${room.peers.length + 1}명 접속 중` : '혼자 보는 중'}
          </span>
        </p>
        {travel !== null && (
          <div className="pointer-events-auto mt-2">
            <input
              type="range"
              min={0}
              max={1439}
              value={travel}
              onChange={(e) => setTravel(Number(e.target.value))}
              aria-label="시간 선택"
              className="w-full accent-butter"
            />
            <div className="flex justify-between text-[10px] text-paper/60">
              <span>00:00</span>
              <span>밀어서 하루를 미리 보기</span>
              <span>24:00</span>
            </div>
          </div>
        )}
      </header>

      {message && (
        <p
          role="status"
          className="pointer-events-none absolute inset-x-0 top-[38%] mx-auto w-fit rounded-full bg-ink/70 px-4 py-2 text-sm font-semibold text-butter backdrop-blur"
        >
          {message}
        </p>
      )}

      {/* 아래: 동작 + 모닥불 버튼 */}
      <div className="absolute inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))]">
        <p className="mx-auto mb-2 w-fit rounded-full bg-ink/40 px-3 py-1 text-[11px] text-paper/90 backdrop-blur">
          바닥을 눌러 이동 · 드래그로 둘러보기 · 불멍 {bulmeong}분째
        </p>
        <div className="mb-2 grid grid-cols-4 gap-2">
          {emoteButtons.map((b) => (
            <button
              key={b.type}
              type="button"
              onClick={() => doEmote(b.type)}
              className="rounded-2xl bg-ink/45 py-2 text-xs font-semibold backdrop-blur active:bg-ink/70"
            >
              <span className="block text-lg">{EMOTE_ICON[b.type]}</span>
              {b.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={addLog}
            className="rounded-2xl border-2 border-ink bg-sunset py-3 text-sm font-bold text-ink shadow-[3px_3px_0_var(--color-ink)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            🪵 장작 넣기 <span className="text-xs font-semibold text-ink/60">오늘 {stats.logs}</span>
          </button>
          <button
            type="button"
            onClick={() => setSheet('worry')}
            className="rounded-2xl border-2 border-ink bg-paper py-3 text-sm font-bold text-ink shadow-[3px_3px_0_var(--color-ink)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            📝 고민 태우기 <span className="text-xs font-semibold text-ink/60">{stats.worries}</span>
          </button>
        </div>
      </div>

      {/* 처음 들어오면 캐릭터부터 */}
      {(!profile || sheet === 'character') && (
        <CharacterSelect
          current={profile}
          onCancel={profile ? () => setSheet(null) : undefined}
          onDone={(p) => {
            setProfile(saveProfile({ ...profile, ...p }))
            setSheet(null)
          }}
        />
      )}

      {sheet === 'worry' && (
        <BottomSheet onClose={() => setSheet(null)}>
          <h2 className="font-display text-2xl uppercase text-ink">Burn it</h2>
          <p className="mt-1 text-sm text-ink/70">
            털어버리고 싶은 걸 적어 모닥불에 던져요. 적은 내용은 어디에도 저장되지 않고, 다른 사람에게도 보이지 않아요.
          </p>
          <textarea
            value={worry}
            onChange={(e) => setWorry(e.target.value)}
            maxLength={200}
            rows={4}
            placeholder="예) 월요일 출근하기 싫다"
            className="mt-3 w-full resize-none rounded-xl border-2 border-ink bg-white/60 p-3 text-sm text-ink outline-none focus:bg-white"
          />
          <button
            type="button"
            onClick={burnWorry}
            disabled={!worry.trim()}
            className="mt-3 w-full rounded-2xl border-2 border-ink bg-flare py-3 text-sm font-bold text-paper disabled:opacity-40"
          >
            🔥 모닥불에 던지기
          </button>
        </BottomSheet>
      )}

      {sheet === 'bar' && (
        <BottomSheet onClose={() => setSheet(null)}>
          <h2 className="font-display text-2xl uppercase text-ink">Beach Bar</h2>
          <p className="mt-1 text-sm text-ink/70">24시간 열려 있어요. 한 잔 들고 모닥불 앞으로.</p>
          <ul className="mt-3 divide-y divide-ink/10">
            {drinks.map((d) => (
              <li key={d.name}>
                <button
                  type="button"
                  onClick={() => {
                    setDrink(d.icon)
                    room.drink(d.icon)
                    setSheet(null)
                    setMessage(`${d.icon} ${d.name} 받았어요`)
                  }}
                  className="flex w-full items-center gap-3 py-3 text-left text-ink active:bg-butter/40"
                >
                  <span className="text-2xl">{d.icon}</span>
                  <span>
                    <span className="block text-sm font-bold">{d.name}</span>
                    <span className="block text-xs text-ink/55">{d.desc}</span>
                  </span>
                  {drink === d.icon && <span className="ml-auto text-xs font-bold text-teal">마시는 중</span>}
                </button>
              </li>
            ))}
          </ul>
        </BottomSheet>
      )}

      {sheet === 'stage' && (
        <BottomSheet onClose={() => setSheet(null)}>
          <h2 className="font-display text-2xl uppercase text-ink">Beach Stage</h2>
          <p className="mt-1 text-sm text-ink/70">모래사장 한쪽의 무대. 해가 지면 조명이 켜지고 공연이 시작돼요.</p>
          <Link
            to="/timetable"
            className="mt-4 block rounded-2xl border-2 border-ink bg-pink py-3 text-center text-sm font-bold text-ink shadow-[3px_3px_0_var(--color-ink)]"
          >
            타임테이블 보기 →
          </Link>
        </BottomSheet>
      )}
    </div>
  )
}
