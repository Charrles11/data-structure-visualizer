import { computed, onScopeDispose, readonly, ref, shallowRef, watch } from 'vue'
import type { Ref } from 'vue'

export interface StepMotion<Step> {
  readonly from: Step
  readonly to: Step
  readonly duration: number
  /** 产生这段过渡的运行标识。画布可据此丢弃过期动画。 */
  readonly run: number
}

/**
 * 一次「落定」的原因。
 * - step：上一步 / 下一步
 * - jump：跳到某步（关键步骤标记、拖动进度条松手、回到初始状态等）
 * - pause：播放中被暂停（暂停键、切后台、打开输入面板、卸载）
 * - finish：自动播放到达最后一步
 * - checkpoint：自动播放停在检查点上限，或上限下调把当前步压回上限
 * - restore：restore() 恢复到指定步
 * - reset：步骤重新生成后回到第 0 步（换输入）
 */
export type StepCommitReason =
  'step' | 'jump' | 'pause' | 'finish' | 'checkpoint' | 'restore' | 'reset'

export interface StepCommit {
  readonly index: number
  readonly reason: StepCommitReason
  readonly run: number
}

export interface StepPlaybackOptions {
  /** 检查点上限（含）。null / undefined 表示不限制。 */
  readonly limit?: Readonly<Ref<number | null | undefined>>
  /** 页面切到后台时停止播放。默认 true。 */
  readonly pauseWhenHidden?: boolean
}

export function useStepPlayback<Step>(
  steps: Readonly<Ref<readonly Step[]>>,
  pacing: (step: Step) => { motion: number; reading: number },
  reducedMotion: Readonly<Ref<boolean>>,
  options: StepPlaybackOptions = {},
) {
  const cursor = ref(0)
  const playing = ref(false)
  const speed = ref(0.5)
  const motion = shallowRef<StepMotion<Step> | null>(null)
  const replaying = ref(false)
  const last = computed(() => steps.value.length - 1)
  /** 当前允许到达的最大步号：min(last, limit)。 */
  const reach = computed(() => {
    const limit = options.limit?.value
    if (limit === null || limit === undefined || !Number.isFinite(limit)) return last.value
    return Math.min(Math.max(Math.trunc(limit), 0), last.value)
  })
  const limited = computed(() => reach.value < last.value)
  const step = computed(() => steps.value[cursor.value])
  const previous = computed(() => steps.value[Math.max(0, cursor.value - 1)])

  let run = 0
  const runId = ref(0)
  let timer: number | undefined
  let motionEndsAt = 0
  let lastMoveAt = -Infinity
  let pendingRestore: number | null = null
  const listeners = new Set<(commit: StepCommit) => void>()

  function clamp(index: number) {
    const value = Number.isFinite(index) ? Math.trunc(index) : 0
    return Math.min(Math.max(value, 0), reach.value)
  }

  function commit(reason: StepCommitReason) {
    const event: StepCommit = { index: cursor.value, reason, run }
    for (const listener of [...listeners]) listener(event)
  }

  /** 开始新的运行：清掉计时器，旧回调凭旧标识被丢弃。 */
  function renew() {
    window.clearTimeout(timer)
    timer = undefined
    run += 1
    runId.value = run
  }

  /** 停下并换运行标识，不发落定事件。返回之前是否在播放。 */
  function halt() {
    const wasPlaying = playing.value
    renew()
    playing.value = false
    replaying.value = false
    motion.value = null
    motionEndsAt = 0
    return wasPlaying
  }

  function stop() {
    if (halt()) commit('pause')
  }

  function showMotion() {
    if (cursor.value === 0) return
    const duration = reducedMotion.value ? 0 : pacing(step.value).motion / Math.max(1, speed.value)
    motion.value = duration > 0 ? { from: previous.value, to: step.value, duration, run } : null
    motionEndsAt = performance.now() + duration
  }

  function jump(index: number, animate = false) {
    const before = cursor.value
    halt()
    cursor.value = clamp(index)
    if (animate && cursor.value === before + 1) showMotion()
    commit('jump')
  }

  /** 拖动进度条过程中预览，不发落定事件。松手时再调用 jump()。 */
  function preview(index: number) {
    halt()
    cursor.value = clamp(index)
  }

  function move(direction: -1 | 1) {
    const before = cursor.value
    const now = performance.now()
    const skipMotion = now < motionEndsAt || now - lastMoveAt < 180
    lastMoveAt = now
    halt()
    cursor.value = clamp(before + direction)
    if (cursor.value === before) return
    if (direction === 1 && !skipMotion) showMotion()
    commit('step')
  }

  function settle() {
    window.clearTimeout(timer)
    timer = undefined
    playing.value = false
    commit(cursor.value === last.value ? 'finish' : 'checkpoint')
  }

  function advance(id: number) {
    if (id !== run || !playing.value) return
    if (cursor.value >= reach.value) {
      settle()
      return
    }
    cursor.value += 1
    showMotion()
    if (cursor.value >= reach.value) {
      settle()
      return
    }
    scheduleNext(id)
  }
  function scheduleNext(id: number) {
    const { motion: duration, reading } = pacing(step.value)
    const delay =
      (reducedMotion.value ? 0 : duration / speed.value) + Math.max(180, reading / speed.value)
    timer = window.setTimeout(() => advance(id), delay)
  }
  watch(
    speed,
    () => {
      if (!playing.value) return
      renew()
      scheduleNext(run)
    },
    { flush: 'sync' },
  )

  // 阅读简介后先留出当前帧的阅读时间，避免关闭弹窗即跳步。
  function resume() {
    if (playing.value || cursor.value >= reach.value) return
    halt()
    playing.value = true
    scheduleNext(run)
  }

  function toggle() {
    if (playing.value) {
      stop()
      return
    }
    if (cursor.value >= reach.value) {
      // 停在检查点：解除上限前不能继续。真正的终点才是「重播」。
      if (limited.value) return
      halt()
      cursor.value = 0
    } else {
      halt()
    }
    playing.value = true
    advance(run)
  }

  function replay() {
    stop()
    if (cursor.value === 0 || pacing(step.value).motion === 0) return
    replaying.value = true
    showMotion()
  }

  function applyRestore(index: number) {
    halt()
    cursor.value = clamp(index)
    commit('restore')
  }

  /**
   * 恢复到第 index 步，恢复后一律暂停。
   * 同一轮同步代码里，无论先改输入还是先调 restore()，步骤重新生成都不会把它冲回第 0 步。
   */
  function restore(index: number) {
    pendingRestore = index
    queueMicrotask(() => {
      pendingRestore = null
    })
    applyRestore(index)
  }

  function onCommit(listener: (commit: StepCommit) => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  watch(
    steps,
    () => {
      if (pendingRestore !== null) {
        applyRestore(pendingRestore)
        return
      }
      halt()
      cursor.value = 0
      commit('reset')
    },
    { flush: 'sync' },
  )

  // 只处理上限下调；步骤重新生成由上面的 watch 负责。
  watch(
    reach,
    (value) => {
      if (options.limit?.value == null || cursor.value <= value) return
      halt()
      cursor.value = Math.max(value, 0)
      commit('checkpoint')
    },
    { flush: 'sync' },
  )

  if (options.pauseWhenHidden !== false && typeof document !== 'undefined') {
    const pauseWhenHidden = () => {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', pauseWhenHidden)
    onScopeDispose(() => document.removeEventListener('visibilitychange', pauseWhenHidden))
  }

  onScopeDispose(() => {
    stop()
    renew()
    listeners.clear()
  })

  return {
    cursor,
    step,
    previous,
    last,
    reach,
    limited,
    playing,
    speed,
    motion,
    replaying,
    runId: readonly(runId),
    stop,
    jump,
    preview,
    move,
    resume,
    toggle,
    replay,
    restore,
    onCommit,
  }
}
