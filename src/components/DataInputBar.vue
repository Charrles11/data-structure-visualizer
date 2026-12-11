<script setup>
/**
 * 数据输入区 —— 对齐图码：输入框 + 创建 / 随机 / 清空
 * 部分算法（图、矩阵压缩、串）不接受自定义数据，此时整块隐藏。
 */
import { computed, ref, watch } from 'vue'
import { Shuffle, Trash2, Play } from 'lucide-vue-next'
import { usePlayerStore } from '@/stores/player'
import { demoMeta } from '@/data/algo'
import { parseNums } from '@/data/algo/_util'

const player = usePlayerStore()
const text = ref('')
const error = ref('')
const dataInput = ref(null)

const meta = computed(() => demoMeta(player.algoKey))
const hidden = computed(() => !meta.value || meta.value.noInput)

watch(
  () => player.algoKey,
  () => {
    error.value = ''
    text.value = meta.value?.input || (meta.value?.def || []).join(',')
  },
  { immediate: true }
)

function apply() {
  const parsed = meta.value?.parseInput?.(text.value)
  if (parsed?.error) {
    error.value = parsed.error
    dataInput.value?.focus()
    return
  }
  error.value = ''
  const nums = parsed?.values ?? parseNums(text.value, meta.value?.def || [])
  text.value = nums.join(',')
  player.load(player.algoKey, nums)
  /* 点「创建」的意图是「跑给我看」，只重建不播等于没反应 */
  player.play()
}

function randomize() {
  error.value = ''
  const n = 6 + Math.floor(Math.random() * 3)
  const nums = Array.from({ length: n }, () => Math.floor(Math.random() * 90) + 10)
  text.value = nums.join(',')
  player.load(player.algoKey, nums)
  player.play()
}

function clear() {
  error.value = ''
  text.value = ''
  player.load(player.algoKey, [])
}

function onKey(e) {
  if (e.key === 'Enter') apply()
}
</script>

<template>
  <div v-if="!hidden" class="di" :class="{ 'di--invalid': error }">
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
    <button class="di__btn di__btn--main" title="用这组数据重新生成演示" @click="apply">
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
    <p v-if="error" id="demo-data-error" class="di__error" role="alert">{{ error }}</p>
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
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.di--invalid { flex-wrap: wrap; }
.di__input[aria-invalid='true'] { border-color: var(--error); }
.di__error { flex: 1 0 100%; margin: 0; color: var(--error); font-size: 13px; }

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
  transition: all 0.2s ease;
}

.di__btn:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.di__btn--main {
  border-color: var(--primary);
  background: var(--primary);
  color: #fff;
}

.di__btn--main:hover {
  opacity: 0.9;
  color: #fff;
}

@media (max-width: 900px) {
  .di__btn {
    padding: 0 9px;
    font-size: 12px;
  }
}
</style>
