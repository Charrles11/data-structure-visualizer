<script setup>
import { ref, computed, nextTick } from 'vue'
import { splitIntegerInput } from '@/algorithms/integer-input'
import { splitOptions } from '@/data/algo/sequenceEditor'
import { usePlayerStore } from '@/stores/player'
const props = defineProps({
  config: { type: Object, required: true },
  initial: String,
  parse: { type: Function, required: true },
})
const emit = defineEmits(['cancel', 'apply'])
const player = usePlayerStore()
const key = player.algoKey
const huff = key === 'tree-huffman'
const saved = splitOptions(key, player.values)
const rows = ref([])
const selected = ref(0)
const error = ref('')
const target = ref(saved.target ?? '')
const next = ref('')
const grid = ref(null)
let serial = 0
const cell = (v, label = '') => ({ id: ++serial, v: String(v), label })
function replace(values, labels = []) {
  rows.value = values.map((v, i) => cell(v, labels[i]))
  selected.value = 0
  next.value = ''
  error.value = ''
}
replace(splitIntegerInput(props.initial) ?? [props.initial], saved.labels)
const count = computed(() => rows.value.length)
const full = computed(() => count.value >= props.config.max)
const heap = computed(() =>
  rows.value.map((r, i) => {
    const depth = Math.floor(Math.log2(i + 1))
    const width = 2 ** depth
    return {
      x: (100 * (i + 1.5 - width)) / width,
      y: 20 + depth * 48,
      parent: Math.floor((i - 1) / 2),
      ...r,
    }
  }),
)
const heapWidth = computed(() =>
  Math.max(308, ...rows.value.map((r) => 8 * (Math.min(11, r.v.length) * 9 + 22))),
)
function focus(i) {
  selected.value = i
  nextTick(() => grid.value.querySelectorAll('.number')[i]?.focus())
}
function append() {
  if (full.value) return
  const v = next.value.trim()
  if (!/^[+-]?\d+$/.test(v)) {
    error.value = '请先填写一个整数。'
    return
  }
  const parsed = props.parse([...rows.value.map((r) => r.v), v].join(','))
  if (count.value + 1 >= props.config.min && parsed.error) {
    error.value = parsed.error
    return
  }
  rows.value.push(cell(v))
  next.value = ''
  selected.value = count.value - 1
  error.value = ''
}
function remove(i) {
  rows.value.splice(i, 1)
  selected.value = Math.max(0, Math.min(i, count.value - 1))
  error.value = ''
}
function move(offset) {
  const i = selected.value
  const to = i + offset
  rows.value.splice(to, 0, ...rows.value.splice(i, 1))
  focus(to)
}
function apply() {
  if (next.value.trim()) {
    error.value = '请先追加新值，或清空追加框。'
    return
  }
  const cells = rows.value.map((r) => r.v.trim())
  const invalid = cells.findIndex((v) => !/^[+-]?\d+$/.test(v))
  if (invalid >= 0) {
    error.value = '每格需要一个整数。'
    focus(invalid)
    return
  }
  const parsed = props.parse(cells.join(','))
  if (parsed.error) {
    error.value = parsed.error
    return
  }
  const values = [...parsed.values]
  if (key === 'tree-bst' && String(target.value).trim())
    values.unshift('查找 ' + String(target.value).trim())
  if (huff && rows.value.some((r) => r.label)) {
    if (rows.value.some((r) => Array.from(r.label).length !== 1)) {
      error.value = '每格填写一个字符，或全部留空。'
      return
    }
    values.unshift('字符 ' + rows.value.map((r) => r.label).join(''))
  }
  try {
    splitOptions(key, values)
  } catch (e) {
    error.value = e.message
    return
  }
  if (!player.load(key, values)) {
    error.value = '无法生成演示，请检查输入。'
    return
  }
  emit('apply', parsed.values.join(','))
}
</script>
<template>
  <div class="sequence-grid" @input="error = ''" @focusin="player.pause()">
    <div ref="grid" class="scroll">
      <div class="row">
        <strong
          >{{ huff ? '字符与权值' : config.tree ? '插入顺序' : '原始数组' }} · {{ count }}/{{
            config.max
          }}</strong
        >
        <button
          v-for="(values, name) in config.samples"
          :key="name"
          class="btn"
          @click="replace(values)"
        >
          {{ name }}
        </button>
      </div>
      <p v-if="huff">字符可全部留空，默认从 a 开始。等权时编号小的优先。</p>
      <div v-if="key === 'heap-sort' && count" class="heap" aria-label="初始堆位置">
        <div :style="{ minWidth: heapWidth + 'px', height: heap.at(-1).y + 20 + 'px' }">
          <svg width="100%" height="100%" aria-hidden="true">
            <line
              v-for="r in heap.slice(1)"
              :key="r.id"
              :x1="heap[r.parent].x + '%'"
              :y1="heap[r.parent].y"
              :x2="r.x + '%'"
              :y2="r.y"
              stroke="var(--text2)"
            />
          </svg>
          <button
            v-for="(r, i) in heap"
            :key="r.id"
            :style="{ left: r.x + '%', top: r.y + 'px' }"
            :aria-label="'堆位置' + i"
            :aria-pressed="selected === i"
            @click="focus(i)"
          >
            {{ r.v || '?' }}
          </button>
        </div>
      </div>
      <div class="row">
        <div
          v-for="(r, i) in rows"
          :key="r.id"
          class="cell"
          :class="{ active: selected === i }"
          @focusin="selected = i"
        >
          <small
            >{{ config.tree ? '#' + (i + 1) : 'A[' + i + ']'
            }}{{ key === 'quick-sort-lomuto' && i === count - 1 ? ' 基准' : '' }}</small
          >
          <input
            v-if="huff"
            v-model="r.label"
            :placeholder="String.fromCharCode(97 + i)"
            :aria-label="'字符' + (i + 1)"
          />
          <input
            v-model="r.v"
            class="number"
            :style="{ width: Math.max(76, r.v.length * 9 + 18) + 'px', maxWidth: '60vw' }"
            :aria-label="'第' + (i + 1) + '项'"
          />
        </div>
      </div>
      <div class="row">
        <button class="btn" :disabled="!selected" @click="move(-1)">左移</button>
        <button class="btn" :disabled="selected >= count - 1" @click="move(1)">右移</button>
        <button class="btn" :disabled="!count" @click="remove(selected)">删除选中项</button>
        <button v-if="config.tree" class="btn" :disabled="!count" @click="remove(count - 1)">
          撤回末项
        </button>
      </div>
      <div class="row">
        <input
          v-model="next"
          aria-label="追加数值"
          :placeholder="huff ? '新权值' : config.tree ? '新键' : '新值'"
          :disabled="full"
          @keydown.enter.prevent="append"
        />
        <button class="btn" :disabled="full" @click="append">追加</button>
        <label v-if="key === 'tree-bst'"
          >查找目标 <input v-model="target" aria-label="查找目标" placeholder="选填"
        /></label>
      </div>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="row foot">
      <button class="btn" @click="emit('cancel')">取消</button>
      <button
        class="btn btn--primary"
        :disabled="count < config.min || count > config.max"
        @click="apply"
      >
        应用输入
      </button>
    </div>
  </div>
</template>
<style scoped>
.sequence-grid {
  display: flex;
  flex-direction: column;
  height: 100%;
  font-size: 13px;
  color: var(--text1);
}
.scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.row {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  align-items: center;
  margin: 6px 2px;
}
.foot {
  justify-content: flex-end;
}
.cell {
  display: grid;
  gap: 3px;
  border-radius: 7px;
  border: 1px solid var(--border);
  padding: 5px;
  text-align: center;
}
.active,
.heap button[aria-pressed='true'] {
  border-color: var(--primary);
  color: var(--primary);
  background: color-mix(in srgb, var(--primary) 12%, var(--bg2));
}
input,
.heap button {
  width: 102px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--bg2);
  color: var(--text1);
  padding: 6px;
  min-height: 32px;
}
.cell input {
  width: 76px;
  text-align: center;
}
.cell input:focus {
  outline: 2px solid var(--primary);
}
.heap {
  overflow-x: auto;
}
.heap > div {
  position: relative;
}
.heap button {
  position: absolute;
  transform: translate(-50%, -50%);
  width: auto;
  min-width: 36px;
  max-width: 12.4%;
  overflow: hidden;
  text-overflow: ellipsis;
}
p {
  margin: 2px;
}
[role='alert'] {
  color: var(--error);
}
</style>
