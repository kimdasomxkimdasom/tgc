// 온라인 캠프에서 쓰는 내 캐릭터 (이 기기 localStorage에만 저장)
export type CharacterKind = 'human' | 'skull' | 'mudskipper'

export const CHARACTERS: { kind: CharacterKind; label: string; icon: string; desc: string }[] = [
  { kind: 'human', label: '사람', icon: '🧑', desc: '캠핑 온 평범한 사람' },
  { kind: 'skull', label: '해골', icon: '💀', desc: '밤새 노는 뼈다귀' },
  { kind: 'mudskipper', label: '짱뚱어', icon: '🐟', desc: '갯벌 토박이' },
]

export type Profile = { id: string; name: string; kind: CharacterKind; color: string }

const KEY = 'tgc:camp-profile'

const ADJ = ['잔잔한', '따뜻한', '반짝이는', '느긋한', '수줍은', '신나는', '졸린', '용감한', '말랑한', '조용한']
const NOUN = ['파도', '장작', '노을', '모래', '갈매기', '불꽃', '조개', '별빛', '바닷바람', '마시멜로']
// 사람 캐릭터 옷 색 (사이트 팔레트)
export const SHIRT_COLORS = ['#f59ad3', '#3fc7b3', '#f6a04d', '#f8df8b', '#2b93b8']

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]

export const randomName = () => `${pick(ADJ)} ${pick(NOUN)}`

export function readProfile(): Profile | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Profile | null
    if (p && p.id && p.name && CHARACTERS.some((c) => c.kind === p.kind)) return p
  } catch {
    // 시크릿 모드 등
  }
  return null
}

export function saveProfile(p: Omit<Profile, 'id' | 'color'> & Partial<Profile>): Profile {
  const profile: Profile = {
    id: p.id ?? crypto.randomUUID(),
    color: p.color ?? pick(SHIRT_COLORS),
    name: p.name,
    kind: p.kind,
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(profile))
  } catch {
    // 저장 실패해도 이번 접속 동안은 사용
  }
  return profile
}
