<script setup>
import { ref } from 'vue'

const share = defineModel({ type: Number, required: true })
const dragging = ref(false)
function resize(event) {
  if (!dragging.value) return
  const box = event.currentTarget.parentElement.getBoundingClientRect()
  share.value = Math.round(
    Math.max(35, Math.min(65, (100 * (event.clientX - box.left)) / box.width)),
  )
}
function start(event) {
  if (event.button !== 0 || !event.isPrimary) return
  event.currentTarget.setPointerCapture(event.pointerId)
  dragging.value = true
}
function key(event) {
  const values = {
    ArrowLeft: share.value - 2,
    ArrowRight: share.value + 2,
    Home: 35,
    End: 65,
    Enter: 55,
  }
  const next = values[event.key]
  if (typeof next !== 'number') return
  event.preventDefault()
  event.stopPropagation()
  share.value = Math.max(35, Math.min(65, next))
}
</script>
<template>
  <div
    class="wb-split"
    role="separator"
    tabindex="0"
    aria-orientation="vertical"
    aria-label="调整画布和代码宽度"
    title="拖动或按左右键调整，双击或按 Enter 复位"
    aria-valuemin="35"
    aria-valuemax="65"
    :aria-valuenow="share"
    :aria-valuetext="'画布 ' + share + '%'"
    :class="{ dragging }"
    @pointerdown="start"
    @pointermove="resize"
    @lostpointercapture="dragging = false"
    @dblclick="share = 55"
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
}
.wb-split::after {
  content: '';
  width: 3px;
  height: 36px;
  border-radius: 4px;
  background: var(--text3);
  opacity: 0.5;
}
.wb-split:is(:hover, :focus-visible, .dragging)::after {
  background: var(--primary);
  opacity: 1;
  height: 58px;
}
</style>
