<script setup>
import { computed, ref, shallowRef, useId } from 'vue'
import VisualCanvas from './VisualCanvas.vue'
import { compareSorts, sortCounts } from '@/workbench/sort-comparison'

const props = defineProps({ values: { type: Array, required: true } })
const emit = defineEmits(['inspect'])
const dialog = ref(null)
const trigger = ref(null)
const error = ref('')
const source = ref('')
const comparison = shallowRef(null)
const positions = ref([0, 0])
const active = computed(() => comparison.value?.runs ?? [])
const titleId = useId()

function apply() {
  const result = compareSorts(source.value)
  error.value = result.error || ''
  if (result.error) return
  comparison.value = result
  reset()
}

function open() {
  emit('inspect')
  source.value = props.values.join(',')
  comparison.value = null
  apply()
  dialog.value.showModal()
}
function close() {
  dialog.value?.close()
}
function setPreset(preset) {
  const values = comparison.value?.values ?? props.values
  const ordered = [...values].sort((left, right) => left - right)
  if (preset === 'reverse') ordered.reverse()
  if (preset === 'nearly') {
    const largest = ordered.at(-1)
    let before = ordered.length - 2
    while (before >= 0 && ordered[before] === largest) before--
    if (before >= 0) [ordered[before], ordered[before + 1]] = [ordered[before + 1], ordered[before]]
  }
  source.value = (preset === 'original' ? props.values : ordered).join(',')
  apply()
}
function move(index, direction) {
  const end = active.value[index].frames.length - 1
  positions.value[index] = Math.max(0, Math.min(end, positions.value[index] + direction))
}
function finish() {
  positions.value = active.value.map((run) => run.frames.length - 1)
}
function reset() {
  positions.value = [0, 0]
}
</script>

<template>
  <button ref="trigger" type="button" class="compare-trigger" @click="open">对比排序</button>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="sort-compare"
      :aria-labelledby="titleId"
      @close="trigger?.focus({ preventScroll: true })"
    >
      <div class="compare-header">
        <h2 :id="titleId">同一组数据，两种排序</h2>
        <button type="button" @click="close">关闭</button>
      </div>
      <form class="compare-form" @submit.prevent="apply">
        <label
          >对比输入<input
            v-model="source"
            :aria-invalid="!!error"
            :aria-describedby="error ? titleId + '-error' : undefined"
            @input="error = ''"
        /></label>
        <button type="submit">应用</button>
      </form>
      <div v-if="error" :id="titleId + '-error'" class="compare-error" role="alert">
        {{ error }}<span v-if="comparison"> · 仍显示上一次有效输入</span>
      </div>
      <div class="compare-controls" role="group" aria-label="对比设置">
        <button type="button" @click="setPreset('original')">课程输入</button>
        <button type="button" @click="setPreset('nearly')">近乎有序</button>
        <button type="button" @click="setPreset('reverse')">从大到小</button>
        <button v-if="active.length" type="button" @click="reset">回到开头</button>
        <button v-if="active.length" class="primary" type="button" @click="finish">
          查看最终结果
        </button>
      </div>
      <p v-if="comparison" class="compare-summary">
        正在对比 [{{
          comparison.values.join(', ')
        }}]。比较次数只计元素比较，交换次数只计不同下标互换。两边可分别单步。
      </p>
      <div class="compare-grid">
        <section v-for="(run, index) in active" :key="run.key" :aria-label="run.name">
          <h3>{{ run.name }}</h3>
          <div class="compare-figure" aria-hidden="true">
            <VisualCanvas kind="array" :state="run.frames[positions[index]].state" />
          </div>
          <div class="compare-state" aria-live="polite">
            <b>[{{ run.frames[positions[index]].state.arr.join(', ') }}]</b>
            <span
              >比较 {{ sortCounts(run, positions[index]).comparisons }} 次 · 交换
              {{ sortCounts(run, positions[index]).swaps }} 次</span
            >
          </div>
          <div class="compare-controls">
            <button type="button" :disabled="positions[index] === 0" @click="move(index, -1)">
              上一步
            </button>
            <button
              type="button"
              :disabled="positions[index] === run.frames.length - 1"
              @click="move(index, 1)"
            >
              下一步
            </button>
            <small>{{ positions[index] + 1 }} / {{ run.frames.length }} 帧</small>
          </div>
          <details class="compare-details">
            <summary>本步说明与代码</summary>
            <p>{{ run.frames[positions[index]].desc }}</p>
            <code v-if="run.code[run.frames[positions[index]].line]">{{
              run.code[run.frames[positions[index]].line].trim()
            }}</code>
          </details>
        </section>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.sort-compare {
  width: min(96vw, 900px);
  max-height: min(88dvh, 800px);
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--bg2);
  color: var(--text1);
}
.sort-compare::backdrop {
  background: rgb(9 10 32 / 0.56);
}
.compare-trigger,
.sort-compare button {
  padding: 6px 10px;
  min-height: 40px;
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text1);
  background: var(--bg2);
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
}
.sort-compare button:disabled {
  opacity: 0.5;
  cursor: default;
}
.sort-compare button.primary {
  color: var(--tab-on-fg);
  background: var(--tab-on-bg);
}
.compare-header,
.compare-form,
.compare-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.compare-header {
  justify-content: space-between;
  margin-bottom: 8px;
}
.compare-header h2 {
  font-size: 1.15rem;
  margin: 0;
}
.compare-form {
  margin-bottom: 8px;
}
.compare-form label {
  flex: 1;
  min-width: 9em;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.875rem;
}
.compare-form input {
  flex: 1;
  min-width: 0;
  padding: 6px;
  min-height: 40px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg1);
  color: var(--text1);
}
.compare-error,
.compare-summary {
  color: var(--text2);
  font-size: 0.82rem;
  margin-block: 8px;
  overflow-wrap: anywhere;
}
.compare-error {
  border-inline-start: 3px solid var(--error);
  padding-inline: 6px;
}
.compare-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.compare-grid section {
  min-width: 0;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg1);
}
.compare-grid h3 {
  margin: 0 0 4px;
  font-size: 1rem;
}
.compare-figure {
  height: 136px;
  border-radius: 9px;
  background: var(--am-bg);
  overflow: hidden;
}
.compare-state {
  display: grid;
  gap: 4px;
  margin-block: 8px;
  color: var(--text2);
  font-size: 0.81rem;
  overflow-wrap: anywhere;
}
.compare-state b {
  color: var(--text1);
}
.compare-details {
  margin-top: 6px;
  color: var(--text2);
  font-size: 0.81rem;
  overflow-wrap: anywhere;
}
.compare-details summary {
  min-height: 36px;
  display: list-item;
  cursor: pointer;
  padding-block: 7px;
}
.compare-details p {
  margin: 0 0 6px;
}
.compare-details code {
  display: block;
  white-space: pre-wrap;
  background: var(--primary-soft);
  border-radius: 5px;
  padding: 4px;
}
@media (max-width: 600px) {
  .sort-compare {
    padding: 10px;
  }
  .compare-grid {
    gap: 6px;
  }
  .compare-figure {
    height: 74px;
  }
  .compare-figure :deep(.cv__note) {
    display: none;
  }
  .compare-trigger,
  .sort-compare button {
    min-height: 44px;
    padding-inline: 6px;
  }
}
</style>
