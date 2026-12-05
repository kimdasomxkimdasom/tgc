import { useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CHARACTERS, randomName, SHIRT_COLORS, type CharacterKind, type Profile } from '../../lib/campProfile'
import Avatar from './Avatar'

// 고른 캐릭터를 빙글빙글 돌려서 보여줌
function Turntable({ kind, color }: { kind: CharacterKind; color: string }) {
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => g.current && (g.current.rotation.y += dt * 0.8))
  return (
    <group ref={g} position-y={-0.75}>
      <Avatar kind={kind} color={color} name="" target={{ x: 0, z: 0 }} emote={null} hideLabel />
    </group>
  )
}

type Props = {
  current: Profile | null
  onDone: (p: { name: string; kind: CharacterKind; color: string }) => void
  onCancel?: () => void
}

export default function CharacterSelect({ current, onDone, onCancel }: Props) {
  const [kind, setKind] = useState<CharacterKind>(current?.kind ?? 'human')
  const [name, setName] = useState(current?.name ?? randomName)
  const [color, setColor] = useState(current?.color ?? SHIRT_COLORS[0])

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-gradient-to-b from-[#1b2254] via-[#4a3f7c] to-sunset px-4 pb-[calc(4.75rem+env(safe-area-inset-bottom))] pt-6 text-paper">
      <p className="font-display text-sm tracking-[0.3em] text-butter">TGC ONLINE CAMP</p>
      <h1 className="mt-1 text-xl font-bold">어떤 모습으로 들어갈까요?</h1>

      <div className="relative min-h-0 flex-1">
        <Canvas camera={{ position: [0, 0.5, 4], fov: 35 }} flat>
          <ambientLight intensity={1.2} />
          <directionalLight position={[2, 3, 4]} intensity={2} />
          <pointLight position={[-2, 0, 2]} color="#ff8a3d" intensity={8} />
          <Turntable kind={kind} color={color} />
        </Canvas>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {CHARACTERS.map((c) => (
          <button
            key={c.kind}
            type="button"
            onClick={() => setKind(c.kind)}
            className={`rounded-2xl border-2 px-2 py-3 text-center transition ${
              kind === c.kind ? 'border-butter bg-paper text-ink' : 'border-paper/30 bg-ink/30'
            }`}
          >
            <span className="block text-2xl">{c.icon}</span>
            <span className="mt-1 block text-sm font-bold">{c.label}</span>
            <span className={`block text-[10px] ${kind === c.kind ? 'text-ink/60' : 'text-paper/60'}`}>{c.desc}</span>
          </button>
        ))}
      </div>

      {kind === 'human' && (
        <div className="mt-3 flex items-center gap-2">
          <span className="text-xs text-paper/70">옷 색</span>
          {SHIRT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`옷 색 ${c}`}
              onClick={() => setColor(c)}
              className={`size-7 rounded-full border-2 ${color === c ? 'border-paper' : 'border-transparent'}`}
              style={{ background: c }}
            />
          ))}
        </div>
      )}

      <label className="mt-3 flex items-center gap-2 rounded-2xl bg-ink/30 px-3 py-2">
        <span className="shrink-0 text-xs text-paper/70">이름</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={12}
          className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none"
        />
        <button type="button" onClick={() => setName(randomName())} className="text-xs text-butter">
          🎲 다시
        </button>
      </label>

      <div className="mt-3 flex gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-2xl border-2 border-paper/40 px-4 py-3 text-sm font-bold">
            취소
          </button>
        )}
        <button
          type="button"
          disabled={!name.trim()}
          onClick={() => onDone({ name: name.trim(), kind, color })}
          className="flex-1 rounded-2xl border-2 border-ink bg-butter py-3 text-sm font-bold text-ink shadow-[3px_3px_0_var(--color-ink)] disabled:opacity-40"
        >
          {current ? '이 모습으로 바꾸기' : '해변으로 들어가기 →'}
        </button>
      </div>
    </div>
  )
}
