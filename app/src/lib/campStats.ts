// 온라인 캠프 기록: 오늘 넣은 장작 수, 지금까지 태운 고민 수
// 이 기기(localStorage)에만 저장. 고민 내용은 저장하지 않고 개수만
const KEY = 'tgc:camp'

type Stats = { day: string; logs: number; worries: number }

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })

export function readCampStats(): Stats {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Stats | null
    if (s && typeof s.logs === 'number' && typeof s.worries === 'number') {
      // 장작은 날마다 새로, 태운 고민은 계속 쌓임
      return s.day === today() ? s : { day: today(), logs: 0, worries: s.worries }
    }
  } catch {
    // 시크릿 모드 등
  }
  return { day: today(), logs: 0, worries: 0 }
}

export function saveCampStats(stats: Stats) {
  try {
    localStorage.setItem(KEY, JSON.stringify(stats))
  } catch {
    // 저장 실패해도 이번 접속 동안은 화면에 반영
  }
}
