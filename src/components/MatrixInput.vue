<script setup>
import { computed, ref, nextTick } from 'vue'
import { usePlayerStore } from '@/stores/player'
import { mapping, matrixPreset } from '@/data/algo/matrixMapping'
const props = defineProps({ kind: { type: String, required: true } })
const emit = defineEmits(['close'])
const player = usePlayerStore()
const store = props.kind === 'store'
const rows = store ? 3 : props.kind === 'band' ? 5 : 4
const cols = store ? 4 : rows
const start = store ? 0 : 1
const cells = Array.from({ length: rows * cols }, (_, k) => [
  Math.floor(k / cols) + start,
  (k % cols) + start,
])
const selected = ref([]),
  mode = ref(''),
  data = ref([]),
  error = ref('')
const editor = ref(null)
function load(values) {
  const [i, j, type, ...rest] = values.length ? values : matrixPreset(props.kind)
  selected.value = [i, j]
  mode.value = type
  data.value = rest.map(String)
  error.value = ''
}
load(player.values)
function position(i, j) {
  if (store) return { slot: mode.value === 'row' ? i * 4 + j : j * 3 + i }
  return mapping(mode.value, i, j)
}
const current = computed(() => position(...selected.value))
const hint = computed(() => {
  const { slot, k, shared } = current.value
  const [i, j] = selected.value
  if (store) {
    const addr = Number(data.value[0]) + slot * Number(data.value[1])
    return (
      'a[' +
      i +
      '][' +
      j +
      '] · 下标 ' +
      slot +
      (/^[0-9]{1,6}$/.test(data.value[0]) ? ' · 地址 ' + addr : '')
    )
  }
  if (slot < 0) return '带外 |' + i + ' − ' + j + '| > 1，固定为 0，不占存储位'
  return (
    'B[' +
    k +
    ']' +
    (shared
      ? ' · 所有常数格共用'
      : mode.value === 'sym' && i !== j
        ? ' · 与 a[' + j + '][' + i + '] 共用'
        : '') +
    ' · 整数 −99 至 99'
  )
})
function changeTriangle(e) {
  const next = e.target.value
  if (next === mode.value) return
  const values = [...data.value]
  for (const [i, j] of cells) {
    const t = mapping(next, i, j)
    if (!t.shared) values[t.slot] = data.value[position(j, i).slot]
  }
  mode.value = next
  data.value = values
  error.value = ''
}
function choose(i, j) {
  selected.value = [i, j]
  error.value = ''
}
function cancel() {
  load(player.values)
  emit('close')
}
async function apply() {
  const bad = data.value.findIndex((v, k) =>
    store
      ? k === 0 && !/^[0-9]{1,6}$/.test(v)
      : !/^[+-]?\d+$/.test(v.trim()) || Math.abs(Number(v)) > 99,
  )
  if (bad >= 0) {
    if (!store) selected.value = cells.find(([i, j]) => position(i, j).slot === bad)
    error.value = store
      ? '基址请输入 0–999999，最多 6 位。'
      : 'B[' + current.value.k + '] 需要 −99 至 99 的整数。'
    await nextTick()
    editor.value?.focus()
    return
  }
  const values = [...selected.value, mode.value, ...data.value.map(Number)]
  if (!player.load(player.algoKey, values)) {
    error.value = '请检查矩阵参数。'
    return
  }
  load(values)
  player.seek(1)
  emit('close')
}
</script>
<template>
  <form class="mat" @submit.prevent="apply" @focusin="player.pause()" @input="error = ''">
    <div
      class="grid"
      :style="{ gridTemplateColumns: 'repeat(' + cols + ',minmax(0,1fr))' }"
      role="group"
      aria-label="选择矩阵位置"
    >
      <button
        v-for="([i, j], index) in cells"
        :key="index"
        type="button"
        :aria-label="'a[' + i + '][' + j + ']'"
        :aria-pressed="selected[0] === i && selected[1] === j"
        :class="{
          dim: position(i, j).slot < 0 || position(i, j).shared,
          mirror: current.slot >= 0 && position(i, j).slot === current.slot,
        }"
        @click="choose(i, j)"
      >
        {{ store ? index : (data[position(i, j).slot] ?? 0) }}
      </button>
    </div>
    <div class="settings">
      <div class="fields">
        <template v-if="store">
          <label
            >基址<input ref="editor" v-model="data[0]" :aria-invalid="!!error" inputmode="numeric"
          /></label>
          <label
            >字节数<select v-model="data[1]" aria-label="字节数">
              <option v-for="w in [1, 2, 4, 8]" :key="w">{{ w }}</option>
            </select></label
          >
          <label
            >存储次序<select v-model="mode" aria-label="存储次序">
              <option value="row">行优先</option>
              <option value="column">列优先</option>
            </select></label
          >
        </template>
        <template v-else>
          <label v-if="kind === 'upper'"
            >有效区域<select aria-label="有效区域" :value="mode" @change="changeTriangle">
              <option value="upper">上三角</option>
              <option value="lower">下三角</option>
            </select></label
          >
          <label v-if="current.slot >= 0"
            >{{ current.shared ? '公共常数' : '元素值'
            }}<input
              ref="editor"
              v-model="data[current.slot]"
              :aria-invalid="!!error"
              @focus="$event.target.select()"
          /></label>
        </template>
      </div>
      <output>{{ hint }}</output>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="actions">
        <button class="btn btn--primary" type="submit">应用输入</button
        ><button class="btn" type="button" @click="load([])">填入示例</button
        ><button class="btn" type="button" @click="cancel">取消</button>
      </div>
    </div>
  </form>
</template>
<style scoped>
.mat {
  flex: none;
  display: grid;
  grid-template-columns: minmax(186px, 1fr) 1.4fr;
  align-items: center;
  gap: 12px;
  max-height: 49dvh;
  overflow: auto;
  min-width: 0;
  padding: 10px 12px;
  background: var(--bg1);
  border-top: 1px solid var(--border);
  font-size: 13px;
  color: var(--text1);
}
.grid {
  display: grid;
  gap: 4px;
}
.grid button,
input,
select {
  min-width: 0;
  width: 100%;
  border-radius: 5px;
  background: var(--bg2);
  border: 1px solid var(--border);
  height: 32px;
  color: var(--text1);
}
.grid button {
  font: 13px var(--font-mono);
}
.grid .dim {
  color: var(--text2);
  border-style: dashed;
}
.grid .mirror,
.grid button:not([aria-pressed='true']):hover {
  border-color: var(--primary);
  color: var(--primary);
}
.grid button[aria-pressed='true'] {
  background: var(--primary);
  color: var(--bg1);
  font-weight: 700;
}
.settings {
  display: grid;
  gap: 7px;
  min-width: 0;
}
.fields,
.actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
label {
  flex: 1 1 68px;
  min-width: 0;
  display: grid;
  gap: 3px;
}
input,
select {
  padding: 0 4px;
}
.actions button {
  padding: 4px 7px;
  font-size: 12px;
  min-height: 32px;
}
p {
  margin: 0;
  color: var(--error);
}
@media (max-width: 700px) {
  .mat {
    grid-template-columns: 1fr;
    gap: 6px;
  }
  .grid button {
    height: 30px;
  }
}
</style>
