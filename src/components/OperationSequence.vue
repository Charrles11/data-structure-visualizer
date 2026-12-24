<script setup>
import { nextTick, ref, computed } from 'vue'
import { inserts, maxOperations } from '@/data/algo/operations'
import { usePlayerStore } from '@/stores/player'
const props = defineProps({
  config: { type: Object, required: true },
  sample: { type: Array, required: true },
})
import OperationJump from './OperationJump.vue'
defineEmits(['back', 'close'])
const player = usePlayerStore()
const draft = ref(typeof player.values[0] === 'string' ? [...player.values] : [])
const value = ref('')
const field = ref(null)
const strip = ref(null)
const error = ref('')
const problem = computed(() => (draft.value.length ? props.config.validate(draft.value) : ''))
const canRun = computed(
  () => draft.value.length > 0 && !problem.value && !error.value && !value.value,
)
function append(action) {
  const write = inserts(action)
  const next = [...draft.value, write ? action + ' ' + value.value.trim() : action]
  error.value = props.config.validate(next) || ''
  if (error.value) {
    if (write) field.value.focus()
    return
  }
  draft.value = next
  if (write) value.value = ''
  nextTick(() => {
    strip.value.scrollLeft = strip.value.scrollWidth
  })
}
function remove(i) {
  draft.value.splice(i, 1)
  error.value = ''
}
function replace(next) {
  draft.value = next
  error.value = ''
  value.value = ''
}
function run() {
  if (!canRun.value) return
  if (!player.load(player.algoKey, [...draft.value])) {
    error.value = '生成演示失败，请检查操作序列。'
    return
  }
  error.value = ''
  player.play()
}
</script>

<template>
  <div class="ops" @focusin="player.pause()">
    <div class="row">
      <input
        ref="field"
        v-model="value"
        placeholder="整数"
        aria-label="操作数值"
        :aria-invalid="!!error"
        @input="error = ''"
        @keydown.enter.prevent="!$event.isComposing && append(config.labels[0])"
      />
      <button
        v-for="name in config.labels"
        :key="name"
        :disabled="draft.length >= maxOperations"
        class="btn"
        @click="append(name)"
      >
        {{ name }}
      </button>
    </div>
    <div ref="strip" class="strip" aria-label="待执行操作">
      <OperationJump @close="$emit('close')" /><span v-if="!draft.length"
        >按顺序添加操作，再点击创建</span
      >
      <button
        v-for="(step, i) in draft"
        :key="i"
        :aria-label="'删除第' + (i + 1) + '步 ' + step"
        @click="remove(i)"
      >
        {{ i + 1 }}. {{ step }} ×
      </button>
    </div>
    <div class="row">
      <span class="count" aria-live="polite">{{ draft.length }}/{{ maxOperations }}</span>
      <button class="btn btn--primary" :disabled="!canRun" @click="run">创建</button>
      <button class="btn" @click="replace(config.sample(sample))">
        {{ config.kind === 'circular' ? '回绕示例' : '示例' }}
      </button>
      <button class="btn" @click="replace([])">清空</button>
      <button class="btn" @click="$emit('back')">数字输入</button>
    </div>
    <p v-if="problem || error" role="alert">{{ problem || error }}</p>
    <p v-else-if="draft.length && value" role="status">数值尚未添加，请添加操作或清空数值。</p>
  </div>
</template>
<style scoped>
.ops {
  display: grid;
  gap: 6px;
  width: 100%;
  min-width: 0;
  font-size: 13px;
}
.row,
.strip {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.strip {
  flex-wrap: nowrap;
  overflow-x: auto;
  min-height: 30px;
  white-space: nowrap;
  color: var(--text2);
}
.strip button {
  border-radius: 5px;
  padding: 5px 8px;
  background: var(--bg2);
  color: var(--text1);
}
.strip button:hover {
  color: var(--error);
}
.btn,
input {
  min-height: 32px;
  padding: 4px 9px;
  font-size: 13px;
}
input {
  flex: 1;
  min-width: 62px;
  width: 80px;
  background: var(--bg2);
  color: var(--text1);
  border: 1px solid var(--border);
  border-radius: 4px;
}
p {
  margin: 0;
  color: var(--error);
}
.count {
  color: var(--text2);
  font-variant-numeric: tabular-nums;
}
button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
@media (max-width: 900px) {
  .btn {
    padding: 4px 6px;
    font-size: 12px;
  }
  .row {
    gap: 4px;
  }
  .ops {
    font-size: 12px;
  }
}
</style>
