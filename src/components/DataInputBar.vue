<script setup>
/**
 * 数据输入区 —— 对齐图码：输入框 + 创建 / 随机 / 清空
 * 树与排序可切换到逐项编辑，图、矩阵、字符串由各自的专用面板处理。
 */
import { computed, nextTick, ref, watch } from 'vue'
import ListSequence from './ListSequence.vue'
import SequenceGrid from './SequenceGrid.vue'
import { sequenceEditors, splitOptions } from '@/data/algo/sequenceEditor'
import OperationSequence from './OperationSequence.vue'
import { Shuffle, Trash2, Play } from 'lucide-vue-next'
import { usePlayerStore } from '@/stores/player'
import { demoMeta } from '@/data/algo'

const player = usePlayerStore()
const text = ref('')
const sequence = ref(false)
const error = ref('')
const dataInput = ref(null)
const errorMessage = ref(null)

const emit = defineEmits(['close'])
const gridOpen = ref(false)
const config = computed(() => sequenceEditors[player.algoKey])
function showGrid() {
  player.pause()
  error.value = ''
  gridOpen.value = true
}
function finishGrid(source) {
  if (source !== undefined) text.value = source
  gridOpen.value = false
  emit('close')
}

const meta = computed(() => demoMeta(player.algoKey))
const editable = computed(() => !meta.value?.noInput && Boolean(meta.value?.parseInput))

watch(
  () => player.algoKey,
  () => {
    error.value = ''
    gridOpen.value = false
    sequence.value =
      !!(meta.value?.operations || meta.value?.listMode) && typeof player.values[0] === 'string'
    text.value = sequence.value
      ? meta.value.input
      : player.algoKey === 'quick-sort-lomuto' ||
          (editable.value &&
            player.values.length &&
            JSON.stringify(player.values) !== JSON.stringify(meta.value.def))
        ? splitOptions(player.algoKey, player.values).numbers.join(',')
        : meta.value?.input || (meta.value?.def || []).join(',')
  },
  { immediate: true },
)

function apply(source = text.value) {
  const parsed = meta.value?.parseInput?.(source)
  error.value = parsed?.error ?? ''
  // 数字框只编辑键或权值，树编辑附加的目标和字符仍属于当前输入。
  const saved = splitOptions(player.algoKey, player.values)
  const values = parsed?.values
  if (values && !error.value) {
    if (saved.labels && saved.labels.length !== values.length) {
      error.value = '权值数量与已保存的字符数不同，请在树编辑中一起调整。'
    } else if (saved.labels || saved.target != null) {
      values.unshift(player.values[0])
    }
  }
  if (!error.value && (!values || !player.load(player.algoKey, values))) {
    error.value = '无法用这组数据生成演示。'
  }
  if (error.value) {
    dataInput.value?.focus()
    nextTick(() => errorMessage.value?.scrollIntoView({ block: 'nearest' }))
    return false
  }
  player.play()
  return true
}

defineExpose({
  replaceValues(source) {
    gridOpen.value = false
    sequence.value = false
    text.value = source
    return apply()
  },
})

function randomize() {
  // Use the course's known valid sample length. Draw without replacement for tree keys.
  const pool = Array.from({ length: 90 }, (_, index) => index + 10)
  const values = Array.from(
    { length: splitOptions(player.algoKey, player.values).labels?.length ?? meta.value.def.length },
    () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0],
  )
  const source = values.join(',')
  if (apply(source)) text.value = source
}

function openSequence() {
  player.pause()
  error.value = ''
  sequence.value = true
}
function clear() {
  error.value = ''
  text.value = ''
  dataInput.value?.focus()
}

function onKey(e) {
  if (e.key === 'Enter' && !e.isComposing) apply()
}
</script>

<template>
  <div
    v-if="editable"
    class="di"
    :class="{
      'di--invalid': error,
      'di--list': gridOpen || (sequence && meta.listMode),
      'di--actions': config || meta.listMode,
    }"
  >
    <ListSequence
      v-if="sequence && meta.listMode"
      :key="player.algoKey"
      :mode="meta.listMode"
      :initial="text"
      @back="sequence = false"
      @close="$emit('close')"
    />
    <OperationSequence
      @close="$emit('close')"
      v-if="meta.operations"
      v-show="sequence"
      :key="player.algoKey"
      :config="meta.operations"
      :sample="meta.def"
      @back="sequence = false"
    />
    <SequenceGrid
      v-if="gridOpen"
      :config="config"
      :parse="meta.parseInput"
      :initial="text"
      @cancel="finishGrid()"
      @apply="finishGrid"
    />
    <template v-if="!sequence && !gridOpen">
      <input
        ref="dataInput"
        v-model="text"
        class="di__input"
        type="text"
        placeholder="请输入数据，以逗号隔开"
        aria-label="输入演示数据"
        :aria-invalid="Boolean(error)"
        :aria-describedby="error ? 'demo-data-error' : undefined"
        @input="error = ''"
        @keyup="onKey"
      />
      <button class="di__btn di__btn--main" title="用这组数据重新生成演示" @click="apply()">
        <Play :size="13" />
        创建
      </button>
      <button class="di__btn" title="随机生成一组" @click="randomize">
        <Shuffle :size="13" />
        随机
      </button>
      <button class="di__btn" title="清空输入" @click="clear">
        <Trash2 :size="13" />
        清空
      </button>
      <button v-if="config" class="di__btn" @click="showGrid">
        {{ config.tree ? '树编辑' : '数组编辑' }}
      </button>
      <button v-if="meta.operations || meta.listMode" class="di__btn" @click="openSequence">
        操作序列
      </button>
      <p v-if="error" ref="errorMessage" id="demo-data-error" class="di__error" role="alert">
        {{ error }}
      </p>
    </template>
  </div>
</template>

<style scoped>
.di {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-top: 1px solid var(--border);
  background: var(--bg1);
  flex: none;
}

.di.di--list {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: block;
  padding: 10px;
  overflow: hidden;
}
.di--actions {
  flex-wrap: wrap;
}
.di--actions .di__input {
  flex-basis: 115px;
}
.di__input {
  flex: 1;
  min-width: 0;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--bg2);
  font-family: var(--font-mono);
  font-size: 13px;
  outline: none;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.di--invalid {
  flex-wrap: wrap;
}
.di__input[aria-invalid='true'] {
  border-color: var(--error);
}
.di__error {
  flex: 1 0 100%;
  margin: 0;
  color: var(--error);
  font-size: 13px;
}

.di__input:focus {
  background: var(--bg1);
  border-color: var(--primary);
}

.di__btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 4px;
  font-size: 13px;
  color: var(--text1);
  white-space: nowrap;
  transition:
    color 120ms ease-out,
    background-color 120ms ease-out,
    border-color 120ms ease-out;
}

.di__btn:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.di__btn--main {
  border-color: var(--primary);
  background: var(--primary);
  color: var(--on-primary);
}

.di__btn--main:hover {
  background: var(--primary-deep);
  color: var(--on-primary);
}

@media (max-width: 900px) {
  .di:has(.ops) {
    flex-wrap: wrap;
    gap: 5px;
  }
  .di--actions .di__input,
  .di:has(.ops) .di__input {
    flex-basis: 100%;
  }
  .di__btn {
    padding: 0 9px;
    font-size: 12px;
  }
}
</style>
