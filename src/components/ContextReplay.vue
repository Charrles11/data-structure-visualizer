<script setup lang="ts">
import { computed, ref, onBeforeUnmount, watch } from 'vue'
import { History, Square } from 'lucide-vue-next'
const props = defineProps<{
  cursor: number
  last: number
  reduced: boolean
  speed: number
  track: unknown
  offset: number
}>()
const emit = defineEmits<{ pause: []; context: [number | null] }>()
const control = ref<HTMLButtonElement>()
const index = ref<number | null>(null)
const phase = computed(() =>
  index.value === null
    ? ''
    : index.value < props.cursor
      ? '上一步'
      : index.value === props.cursor
        ? '当前步'
        : '下一步',
)
const label = computed(() =>
  index.value === null
    ? '回看前后步骤'
    : props.reduced
      ? index.value === Math.min(props.last, props.cursor + 1)
        ? '返回原步'
        : '查看下一帧'
      : '停止回放',
)
let timer: number | undefined
function interrupt(event: Event) {
  if (
    event.target instanceof Node &&
    control.value?.contains(event.target) &&
    (!(event instanceof KeyboardEvent) || ['Enter', ' '].includes(event.key))
  )
    return
  cancel()
}
function cancel() {
  window.clearTimeout(timer)
  document.removeEventListener('pointerdown', interrupt, true)
  document.removeEventListener('keydown', interrupt, true)
  document.removeEventListener('visibilitychange', cancel)
  window.removeEventListener('tuzhan:inspect', cancel)
  if (index.value === null) return
  index.value = null
  emit('context', null)
}
function show(i: number) {
  if (i > Math.min(props.last, props.cursor + 1)) {
    cancel()
    return
  }
  index.value = i
  emit('context', i)
  // 减少动态效果时由用户逐帧查看，普通模式在中心帧多停留一会儿。
  if (!props.reduced) timer = window.setTimeout(() => show(i + 1), i === props.cursor ? 1550 : 1050)
}
function toggle() {
  if (index.value !== null) {
    if (props.reduced) show(index.value + 1)
    else cancel()
    return
  }
  emit('pause')
  document.addEventListener('pointerdown', interrupt, true)
  document.addEventListener('keydown', interrupt, true)
  document.addEventListener('visibilitychange', cancel)
  window.addEventListener('tuzhan:inspect', cancel)
  show(Math.max(0, props.cursor - 1))
}
watch(
  [() => props.track, () => props.cursor, () => props.last, () => props.speed, () => props.reduced],
  cancel,
  { flush: 'sync' },
)
onBeforeUnmount(cancel)
</script>
<template>
  <button
    ref="control"
    type="button"
    class="context-replay"
    :disabled="last < 1"
    :aria-label="label"
    :title="label"
    :class="{ running: index !== null }"
    @click="toggle"
  >
    <Square v-if="index !== null && !reduced" :size="15" /><History v-else :size="18" />
    <span v-if="index === null"
      ><span class="long">回看前后步骤</span><span class="short">回放</span></span
    >
    <span v-else role="status">{{ phase }} · {{ index + offset }}</span>
  </button>
</template>
<style scoped>
button.context-replay {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 42px;
  min-height: 40px;
  white-space: nowrap;
  padding: 0 9px;
  font-size: 13px;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
  background: var(--bg2);
  color: var(--text1);
  cursor: pointer;
}
button.context-replay:is(.running, :hover) {
  background: var(--primary-soft);
  color: var(--primary-deep);
  border-color: var(--primary-line);
}
button.context-replay:disabled {
  opacity: 0.5;
  cursor: default;
}
.short {
  display: none;
}
@media (max-width: 1100px) {
  button.context-replay {
    padding: 0 4px;
  }
  .long,
  button:not(.running) svg {
    display: none;
  }
  .short {
    display: inline;
  }
  button.running svg {
    display: none;
  }
  button.running span {
    font-size: 11px;
  }
}
</style>
