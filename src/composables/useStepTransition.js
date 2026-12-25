import { inject, watch } from 'vue'

export const stepTransition = Symbol('stepTransition')

// The DOM always holds the committed frame. Cancelling only removes the visual offset.
export function useStepTransition(source, render) {
  const step = inject(stepTransition, null)
  if (!step) return
  watch(
    [step, source],
    ([request, current], [previous, before], onCleanup) => {
      if (!request || request === previous) return
      const animations = []
      onCleanup(() => animations.forEach((a) => a.cancel()))
      function animate(el, keyframes) {
        if (!el?.getClientRects().length) return
        animations.push(el.animate(keyframes, { duration: request.duration, easing: 'ease-out' }))
      }
      render(
        current,
        before,
        (el, x, y) => {
          if (!x && !y) return
          animate(el, [
            { transform: 'translate(' + x + 'px,' + y + 'px)' },
            { transform: 'translate(0,0)' },
          ])
        },
        animate,
      )
    },
    { flush: 'post' },
  )
}
