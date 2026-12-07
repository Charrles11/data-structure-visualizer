import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import type { Ref } from 'vue'

export interface StepMotion<Step> {
  readonly from: Step
  readonly to: Step
  readonly duration: number
}

export function useStepPlayback<Step>(
  steps: Readonly<Ref<readonly Step[]>>,
  pacing: (step: Step) => { motion: number; reading: number },
  reducedMotion: Readonly<Ref<boolean>>,
) {
  const cursor = ref(0)
  const playing = ref(false)
  const speed = ref(1)
  const motion = shallowRef<StepMotion<Step> | null>(null)
  const replaying = ref(false)
  const last = computed(() => steps.value.length - 1)
  const step = computed(() => steps.value[cursor.value])
  const previous = computed(() => steps.value[Math.max(0, cursor.value - 1)])
  let timer: number | undefined

  function stop() {
    window.clearTimeout(timer)
    playing.value = false
    replaying.value = false
    motion.value = null
  }

  function showMotion() {
    if (cursor.value === 0) return
    const duration = reducedMotion.value ? 0 : pacing(step.value).motion / speed.value
    motion.value = duration > 0 ? { from: previous.value, to: step.value, duration } : null
  }

  function jump(index: number, animate = false) {
    const before = cursor.value
    stop()
    cursor.value = Math.min(Math.max(index, 0), last.value)
    if (animate && cursor.value === before + 1) showMotion()
  }

  function next() {
    if (!playing.value || cursor.value >= last.value) return
    cursor.value += 1
    showMotion()
    if (cursor.value === last.value) {
      playing.value = false
      return
    }
    const { motion: duration, reading } = pacing(step.value)
    timer = window.setTimeout(next, (reducedMotion.value ? 0 : duration / speed.value) + Math.max(180, reading / speed.value))
  }

  function toggle() {
    if (playing.value) {
      stop()
      return
    }
    if (cursor.value === last.value) jump(0)
    else stop()
    playing.value = true
    next()
  }

  function replay() {
    stop()
    if (cursor.value === 0 || pacing(step.value).motion === 0) return
    replaying.value = true
    showMotion()
  }

  watch(steps, () => jump(0), { flush: 'sync' })
  onScopeDispose(stop)

  return { cursor, step, previous, last, playing, speed, motion, replaying, stop, jump, toggle, replay }
}
