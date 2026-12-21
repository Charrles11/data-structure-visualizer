<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  cursor: { type: Number, required: true },
  max: { type: Number, required: true },
  offset: { type: Number, default: 0 },
  label: { type: String, default: '跳转到帧' },
})
const emit = defineEmits(['jump'])
const draft = ref(String(props.cursor + props.offset))
const upper = computed(() => Math.max(0, props.max + props.offset))
watch(
  () => [props.cursor, props.max, props.offset],
  () => {
    draft.value = String(props.cursor + props.offset)
  },
)
function clamp(value) {
  const raw = Number(value)
  if (!Number.isFinite(raw)) return props.cursor + props.offset
  return Math.min(upper.value, Math.max(props.offset, Math.round(raw)))
}
function commit() {
  const displayed = clamp(draft.value)
  draft.value = String(displayed)
  emit('jump', displayed - props.offset)
}
function reset() {
  draft.value = String(props.cursor + props.offset)
}
</script>

<template>
  <label class="frame-jump">
    <span class="sr-only">{{ label }}</span>
    <input
      v-model="draft"
      type="number"
      inputmode="numeric"
      :min="offset"
      :max="upper"
      :aria-label="label"
      @change="commit"
      @keydown.enter.prevent="commit"
      @blur="reset"
    />
  </label>
</template>

<style scoped>
.frame-jump {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
}
.frame-jump input {
  width: 4.5ch;
  min-width: 4.5ch;
  min-height: 30px;
  padding: 0 0.25rem;
  border: 1px solid var(--border);
  border-radius: 0.35rem;
  background: var(--bg1);
  color: var(--text1);
  font: 13px var(--font-mono);
  text-align: center;
}
.frame-jump input:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
@media (max-width: 560px) {
  .frame-jump input {
    min-height: 34px;
  }
}
</style>
