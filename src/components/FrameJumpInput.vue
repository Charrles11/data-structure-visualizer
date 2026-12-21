<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  cursor: { type: Number, required: true },
  max: { type: Number, required: true },
  offset: { type: Number, default: 0 },
  label: { type: String, default: '跳转到帧' },
})
const emit = defineEmits(['jump', 'pause'])
const draft = ref(String(props.cursor + props.offset))
const upper = computed(() => Math.max(0, props.max + props.offset))
const outside = computed(
  () => draft.value !== '' && (draft.value < props.offset || draft.value > upper.value),
)
function beginEdit(event) {
  emit('pause')
  event.target.select()
}
watch(
  () => [props.cursor, props.max, props.offset],
  () => {
    draft.value = String(props.cursor + props.offset)
  },
)
function clamp(value) {
  const raw = Number(value)
  if (value === '' || !Number.isFinite(raw)) return props.cursor + props.offset
  return Math.min(upper.value, Math.max(props.offset, Math.round(raw)))
}
function commit() {
  const displayed = clamp(draft.value)
  draft.value = String(displayed)
  if (displayed !== props.cursor + props.offset) emit('jump', displayed - props.offset)
}
function reset() {
  draft.value = String(props.cursor + props.offset)
}
</script>

<template>
  <div class="frame-jump" :style="{ '--digits': String(upper).length + 'ch' }">
    <input
      v-model="draft"
      type="number"
      inputmode="numeric"
      :min="offset"
      :max="upper"
      :aria-label="label"
      @focus="beginEdit"
      @change="commit"
      @keydown.enter.prevent="$event.target.blur()"
      @keydown.esc.stop.prevent="reset"
      @blur="reset"
    />
    <span v-if="outside" role="status" class="frame-range">
      可选范围 {{ offset }}–{{ upper }}，确认后取最近边界
    </span>
    <output :for="offset ? undefined : 'step-cursor'"
      ><span>{{ cursor + offset }}</span> / {{ upper }}</output
    >
  </div>
</template>

<style scoped>
/* 输入框和总数共用原计数区，位数只取决于轨迹长度。 */
.frame-jump {
  position: relative;
  flex: none;
  display: flex;
  align-items: center;
  font: 13px var(--font-mono);
  color: var(--text2);
  white-space: pre;
}
.frame-range {
  position: absolute;
  bottom: 100%;
  right: 0;
  z-index: 2;
  padding: 4px 8px;
  background: var(--bg1);
  border: 1px solid var(--border);
  border-radius: 4px;
  white-space: nowrap;
}
.frame-jump input {
  appearance: textfield;
  font: inherit;
  width: calc(var(--digits) + 1ch);
  min-width: 0;
  min-height: 32px;
  padding: 0;
  text-align: center;
  color: var(--text1);
  background: var(--bg1);
  border: 1px solid var(--border);
  border-radius: 4px;
}
.frame-jump input::-webkit-inner-spin-button,
.frame-jump input::-webkit-outer-spin-button {
  appearance: none;
  margin: 0;
}
.frame-jump input:focus-visible {
  outline: 2px solid var(--primary);
}
.frame-jump output {
  min-width: 0;
  white-space: nowrap;
}
.frame-jump output span {
  display: inline-block;
  width: 0;
  clip-path: inset(50%);
}
</style>
