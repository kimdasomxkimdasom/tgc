import type { ThreeEvent } from '@react-three/fiber'

// 드래그(시점 돌리기)와 구분해서 '톡' 누른 것만
export function tapHandler(fn: (e: ThreeEvent<MouseEvent>) => void) {
  return (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return
    e.stopPropagation()
    fn(e)
  }
}
