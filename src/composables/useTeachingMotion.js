import { watch } from 'vue'

// 画布 DOM 始终存放目标帧。旧动画在换帧、回退、关闭动画或卸载时统一取消。
export function useTeachingMotion(props, draw) {
  watch(
    [() => props.motion, () => props.state],
    ([motion], [previous], onCleanup) => {
      if (!motion || previous === motion || !props.change) return
      const animations = []
      onCleanup(() => animations.forEach((animation) => animation.cancel()))
      draw(props.change, (element, frames, options = {}) => {
        if (!element?.animate) return
        animations.push(
          element.animate(frames, { duration: motion.duration, easing: 'ease-in-out', ...options }),
        )
      })
    },
    { flush: 'post' },
  )
}
