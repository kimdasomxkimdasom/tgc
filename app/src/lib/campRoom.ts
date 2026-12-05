import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { CharacterKind, Profile } from './campProfile'
import { supabase } from './supabase'

// 같이 접속한 사람들 — Supabase Realtime 사용 (DB 테이블 없이 메시지만 주고받음)
// - presence(접속 상태): 누가 들어와 있는지 + 마지막 위치. 새로 들어온 사람도 바로 볼 수 있음
// - broadcast(방송): 이동·동작·장작처럼 순간순간 일어나는 일을 다른 사람들에게 전달
export type Emote = 'wave' | 'dance' | 'cheers' | 'clap'
export const EMOTE_ICON: Record<Emote, string> = { wave: '👋', dance: '💃', cheers: '🍻', clap: '👏' }

export type Peer = {
  id: string
  name: string
  kind: CharacterKind
  color: string
  x: number
  z: number
  drink: string | null
  emote: { type: Emote; at: number } | null
}

type Meta = Omit<Peer, 'emote'>

const ROOM = 'camp:01'

export function useCampRoom(
  me: Profile | null,
  start: { x: number; z: number },
  events: { onFire: () => void; onWorry: () => void },
) {
  const [peers, setPeers] = useState<Record<string, Peer>>({})
  const [connected, setConnected] = useState(false)
  const channel = useRef<RealtimeChannel | null>(null)
  const mine = useRef<Meta | null>(null)
  const eventsRef = useRef(events)
  useEffect(() => {
    eventsRef.current = events
  })

  useEffect(() => {
    if (!me || !supabase) return
    mine.current = { id: me.id, name: me.name, kind: me.kind, color: me.color, x: start.x, z: start.z, drink: null }

    const ch = supabase.channel(ROOM, {
      config: { presence: { key: me.id }, broadcast: { self: false } },
    })
    const update = (id: string, change: Partial<Peer>) =>
      setPeers((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], ...change } } : prev))

    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState<Meta>()
      setPeers((prev) => {
        const next: Record<string, Peer> = {}
        for (const [id, metas] of Object.entries(state)) {
          if (id === me.id || !metas[0]) continue
          const m = metas[0]
          // 이미 보고 있던 사람은 지금 걷는 목적지를 유지
          next[id] = prev[id] ?? { ...m, emote: null }
          next[id] = { ...next[id], name: m.name, kind: m.kind, color: m.color, drink: m.drink }
        }
        return next
      })
    })
      .on('broadcast', { event: 'move' }, ({ payload }) => update(payload.id, { x: payload.x, z: payload.z }))
      .on('broadcast', { event: 'emote' }, ({ payload }) => update(payload.id, { emote: { type: payload.type, at: Date.now() } }))
      .on('broadcast', { event: 'fire' }, () => eventsRef.current.onFire())
      .on('broadcast', { event: 'worry' }, () => eventsRef.current.onWorry())
      .subscribe((status) => {
        setConnected(status === 'SUBSCRIBED')
        if (status === 'SUBSCRIBED' && mine.current) void ch.track(mine.current)
      })
    channel.current = ch

    return () => {
      channel.current = null
      setPeers({})
      void supabase?.removeChannel(ch)
    }
    // 캐릭터를 바꾸면 다시 접속
  }, [me, start.x, start.z])

  const send = (event: string, payload: Record<string, unknown> = {}) =>
    void channel.current?.send({ type: 'broadcast', event, payload: { id: me?.id, ...payload } })

  // 접속 상태(마지막 위치·음료)도 같이 갱신 → 나중에 들어온 사람에게 보임
  const retrack = (change: Partial<Meta>) => {
    if (!mine.current) return
    mine.current = { ...mine.current, ...change }
    void channel.current?.track(mine.current)
  }

  return {
    peers: Object.values(peers),
    connected,
    move(x: number, z: number) {
      send('move', { x, z })
      retrack({ x, z })
    },
    emote: (type: Emote) => send('emote', { type }),
    drink: (drink: string) => retrack({ drink }),
    fire: () => send('fire'),
    worry: () => send('worry'),
  }
}
