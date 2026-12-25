<script setup>
import { onBeforeUnmount, ref } from 'vue'

const props = defineProps({
  min: { type: Number, default: 35 },
  max: { type: Number, default: 65 },
  resetValue: { type: Number, default: 55 },
  step: { type: Number, default: 2 },
  label: { type: String, default: '调整画布和代码宽度' },
  valueLabel: { type: String, default: '画布' },
  title: { type: String, default: '拖动或按左右键调整，双击或按 Enter 复位' },
  preserveFocus: { type: Boolean, default: false },
})

const emit = defineEmits(['drag-start', 'drag-end', 'change'])
const share = defineModel({ type: Number, required: true })
const dragging = ref(false)
const splitEl = ref(null)

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', resize)
  window.removeEventListener('pointerup', stop)
  window.removeEventListener('pointercancel', stop)
})

function clamp(value) {
  return Math.round(Math.max(props.min, Math.min(props.max, value)))
}

function update(value) {
  const next = clamp(value)
  if (next !== share.value) {
    share.value = next
    emit('change', next)
  }
}

function resize(event) {
  if (!dragging.value) return
  const handle = splitEl.value
  const parent = handle?.parentElement
  if (!parent) return
  const box = parent.getBoundingClientRect()
  const style = getComputedStyle(parent)
  const padLeft = parseFloat(style.paddingLeft) || 0
  const padRight = parseFloat(style.paddingRight) || 0
  const colGap = parseFloat(style.columnGap) || 0
  const handleWidth = handle.getBoundingClientRect().width
  const trackWidth = box.width - padLeft - padRight - handleWidth - colGap * 2
  if (trackWidth <= 0) return
  const originX = box.left + padLeft + colGap + handleWidth / 2
  update((100 * (event.clientX - originX)) / trackWidth)
}

function start(event) {
  if (event.button !== 0 || !event.isPrimary) return
  if (props.preserveFocus) event.preventDefault()
  try {
    event.currentTarget.setPointerCapture?.(event.pointerId)
  } catch {
    // 合成事件或无活动指针时退回全局监听
  }
  dragging.value = true
  window.addEventListener('pointermove', resize)
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
  emit('drag-start')
}

function stop() {
  if (!dragging.value) return
  dragging.value = false
  window.removeEventListener('pointermove', resize)
  window.removeEventListener('pointerup', stop)
  window.removeEventListener('pointercancel', stop)
  emit('drag-end')
}

function onMouseDown(event) {
  if (props.preserveFocus) event.preventDefault()
}

function reset() {
  update(props.resetValue)
}

function key(event) {
  const values = {
    ArrowLeft: share.value - props.step,
    ArrowRight: share.value + props.step,
    Home: props.min,
    End: props.max,
    Enter: props.resetValue,
  }
  const next = values[event.key]
  if (typeof next !== 'number') return
  event.preventDefault()
  event.stopPropagation()
  update(next)
}
</script>
<template>
  <div
    ref="splitEl"
    class="wb-split"
    role="separator"
    tabindex="0"
    aria-orientation="vertical"
    :aria-label="label"
    :title="title"
    :aria-valuemin="min"
    :aria-valuemax="max"
    :aria-valuenow="share"
    :aria-valuetext="valueLabel + ' ' + share + '%'"
    :class="{ dragging }"
    @mousedown="onMouseDown"
    @pointerdown="start"
    @pointermove="resize"
    @pointerup="stop"
    @pointercancel="stop"
    @lostpointercapture="stop"
    @dblclick="reset"
    @keydown="key"
  />
</template>
<style scoped>
.wb-split {
  cursor: col-resize;
  touch-action: none;
  display: grid;
  place-items: center;
  user-select: none;
  outline-offset: -2px;
  border-radius: 6px;
  transition: background-color 0.14s ease;
}
.wb-split:is(:hover, :focus-visible, .dragging) {
  background: var(--primary-soft);
}
.wb-split::after {
  content: '';
  width: 3px;
  height: 36px;
  border-radius: 4px;
  background: var(--text3);
  opacity: 0.5;
  transition:
    height 0.14s ease,
    background-color 0.14s ease,
    opacity 0.14s ease;
}
.wb-split:is(:hover, :focus-visible, .dragging)::after {
  background: var(--primary);
  opacity: 1;
  height: 58px;
}
</style>
