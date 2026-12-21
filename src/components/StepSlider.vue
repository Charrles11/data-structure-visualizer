<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{
  label: string
  cursor: number
  max: number
  offset: number
  format: (index: number) => string
}>()

const emit = defineEmits<{
  pause: []
  preview: [index: number]
  commit: [index: number]
  cancel: []
}>()

const draft = ref<number | null>(null)
const cancelled = ref(false)
const field = ref<HTMLInputElement>()
const bubble = ref<HTMLDivElement>()
const bubbleLeft = ref(0)

let rafId: number | null = null
let pendingPreview: number | null = null
let emittedPreview = false
let lastPreviewed: number | null = null
let releaseTimer: number | undefined

const clamp = (raw: number) =>
  Math.min(props.max, Math.max(0, Number.isFinite(raw) ? Math.round(raw) : props.cursor))

const value = computed(() => draft.value ?? props.cursor)
const text = computed(
  () =>
    '第 ' +
    (value.value + props.offset) +
    ' / ' +
    (props.max + props.offset) +
    (props.offset ? ' 帧 · ' : ' 步 · ') +
    props.format(value.value),
)
const bubbleStyle = computed(() => ({
  transform: `translateX(${bubbleLeft.value}px)`,
}))

function cancelRaf() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
  pendingPreview = null
}

function resetThumb() {
  draft.value = null
  if (field.value) field.value.value = String(props.cursor)
}

function positionBubble() {
  const input = field.value
  const tip = bubble.value
  if (!input || !tip || draft.value === null) return
  const track = input.getBoundingClientRect()
  const tipWidth = tip.offsetWidth
  const viewportWidth = window.innerWidth
  const margin = 8
  const halfThumb = 8
  const ratio = props.max > 0 ? draft.value / props.max : 0
  const thumbX = track.left + halfThumb + ratio * Math.max(0, track.width - halfThumb * 2)
  const desired = thumbX - tipWidth / 2
  const maxLeft = Math.max(margin, viewportWidth - margin - tipWidth)
  const clamped = Math.min(Math.max(margin, desired), maxLeft)
  bubbleLeft.value = Math.round(clamped - track.left)
}

function schedulePreview(next: number) {
  pendingPreview = next
  if (rafId !== null) return
  rafId = requestAnimationFrame(() => {
    rafId = null
    const target = pendingPreview
    pendingPreview = null
    if (target === null || cancelled.value || draft.value === null) return
    if (target === lastPreviewed) return
    lastPreviewed = target
    emittedPreview = true
    emit('preview', target)
  })
}

function abort(markCancelled: boolean) {
  const hadPreview = emittedPreview
  cancelRaf()
  if (markCancelled) cancelled.value = true
  emittedPreview = false
  lastPreviewed = null
  resetThumb()
  if (hadPreview) emit('cancel')
}

watch(
  [() => props.cursor, () => props.max],
  () => {
    abort(false)
  },
  { flush: 'post' },
)

watch(
  [draft, text],
  () => {
    if (draft.value !== null) {
      void nextTick(positionBubble)
    }
  },
  { flush: 'post' },
)

// 切后台可能没有 blur / pointercancel，不能让旧手势在返回时落盘。
function cancelHiddenPreview() {
  if (document.hidden && draft.value !== null) onPointerCancel()
}

onMounted(() => document.addEventListener('visibilitychange', cancelHiddenPreview))
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', cancelHiddenPreview)
  window.removeEventListener('pointerup', settleAfterRelease, true)
  clearTimeout(releaseTimer)
  abort(false)
})

function begin() {
  cancelled.value = false
  clearTimeout(releaseTimer)
  window.addEventListener('pointerup', settleAfterRelease, { capture: true, once: true })
  emit('pause')
}

// 拖回起始帧再松手时，浏览器不派发 change。等 change 的时机过去，仍在拖动就在这里收尾。
function settleAfterRelease() {
  releaseTimer = window.setTimeout(() => {
    if (draft.value !== null && !cancelled.value) commitAt(draft.value)
  })
}

function onInput(event: Event) {
  const el = event.target as HTMLInputElement
  if (cancelled.value) {
    el.value = String(props.cursor)
    return
  }
  const next = clamp(Number(el.value))
  if (el.value !== String(next)) el.value = String(next)
  draft.value = next
  schedulePreview(next)
}

function finish(event: Event) {
  const el = event.target as HTMLInputElement
  cancelRaf()
  if (cancelled.value) {
    emittedPreview = false
    lastPreviewed = null
    resetThumb()
    return
  }
  commitAt(clamp(Number(el.value)))
}

function commitAt(next: number) {
  cancelRaf()
  draft.value = null
  emittedPreview = false
  lastPreviewed = null
  if (field.value) field.value.value = String(next)
  emit('commit', next)
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && (draft.value !== null || emittedPreview || rafId !== null)) {
    event.preventDefault()
    event.stopPropagation()
    abort(true)
  } else if (event.key !== 'Escape') {
    cancelled.value = false
  }
}

function onBlur() {
  if (draft.value !== null || emittedPreview || rafId !== null) {
    abort(true)
  }
}

function onPointerCancel() {
  clearTimeout(releaseTimer)
  window.removeEventListener('pointerup', settleAfterRelease, true)
  abort(true)
}
</script>
<template>
  <div class="slider">
    <input
      ref="field"
      type="range"
      :aria-label="label"
      :id="offset ? undefined : 'step-cursor'"
      min="0"
      :max="max"
      :value="value"
      :disabled="max < 1"
      :aria-valuetext="text"
      @pointerdown="begin"
      @pointercancel="onPointerCancel"
      @keydown="onKey"
      @input="onInput"
      @change="finish"
      @blur="onBlur"
    />
    <div v-if="draft !== null" ref="bubble" class="preview" :style="bubbleStyle" aria-hidden="true">
      {{ text }}
    </div>
  </div>
</template>
<style scoped>
.slider {
  flex: 1;
  min-width: 0;
  width: 100%;
  position: relative;
}
.slider input {
  display: block;
  margin: 0;
  width: 100%;
  height: 36px;
  min-height: 36px;
  accent-color: var(--primary);
  touch-action: pan-y;
  cursor: pointer;
}
.slider input::-webkit-slider-runnable-track {
  height: 5px;
  border-radius: 999px;
}
.slider input::-webkit-slider-thumb {
  margin-top: -5.5px;
}
.slider input::-moz-range-track {
  height: 5px;
  border-radius: 999px;
}
.preview {
  position: absolute;
  z-index: 6;
  left: 0;
  bottom: calc(100% + 6px);
  padding: 6px 10px;
  width: max-content;
  max-width: min(20rem, calc(100vw - 16px));
  background: var(--bg2);
  border: 1px solid var(--primary-line);
  box-shadow: var(--shadow-lg);
  border-radius: 10px;
  color: var(--text1);
  overflow-wrap: anywhere;
  font: 12.5px/1.45 var(--font-sans);
  pointer-events: none;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  will-change: transform;
}
</style>
