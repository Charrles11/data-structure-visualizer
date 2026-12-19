<script setup lang="ts">
import { computed, ref, watch } from 'vue'
const props = defineProps<{
  label: string
  cursor: number
  max: number
  offset: number
  format: (index: number) => string
}>()
const emit = defineEmits<{ pause: []; commit: [index: number] }>()
const draft = ref<number | null>(null)
const cancelled = ref(false)
const field = ref<HTMLInputElement>()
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
watch(
  [() => props.cursor, () => props.max],
  () => {
    resetThumb()
  },
  { flush: 'post' },
)
function resetThumb() {
  draft.value = null
  if (field.value) field.value.value = String(props.cursor)
}
function begin() {
  cancelled.value = false
  emit('pause')
}
function preview(event: Event) {
  const el = event.target as HTMLInputElement
  if (cancelled.value) {
    el.value = String(props.cursor)
    return
  }
  draft.value = Math.min(props.max, Math.max(0, Number(el.value)))
}
function finish(event: Event) {
  preview(event)
  if (!cancelled.value && draft.value !== null) emit('commit', draft.value)
  draft.value = null
}
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && draft.value !== null) {
    event.preventDefault()
    event.stopPropagation()
    cancel()
  } else if (event.key !== 'Escape') {
    cancelled.value = false
  }
}
function cancel() {
  cancelled.value = true
  resetThumb()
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
      @pointercancel="cancel"
      @keydown="onKey"
      @input="preview"
      @change="finish"
      @blur="cancel()"
      @focus="cancelled = false"
    />
    <div v-if="draft !== null" class="preview" aria-hidden="true">{{ text }}</div>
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
  min-height: 34px;
  accent-color: var(--primary);
  cursor: pointer;
}
.preview {
  position: absolute;
  z-index: 5;
  inset-inline-start: 0;
  bottom: 100%;
  padding: 9px 12px;
  width: min(28rem, 100%);
  background: var(--bg2);
  border: 1px solid var(--primary-line);
  box-shadow: var(--shadow-lg);
  border-radius: 12px;
  color: var(--text1);
  overflow-wrap: anywhere;
  font: 13px/1.55 var(--font-sans);
  pointer-events: none;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
