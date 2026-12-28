<script setup>
import { computed, ref, watch } from 'vue'
import { Play } from 'lucide-vue-next'
import { parseLinkedInsertInput } from '@/algorithms/linked-list-insert'
import { buildLinkedInsertTrack } from '@/algorithms/linked-list-workbench'
import { usePlayerStore } from '@/stores/player'

const player = usePlayerStore()
const emit = defineEmits(['applied'])
const props = defineProps({ initial: { type: Object, required: true } })
const mode = ref(props.initial.mode)
let currentInput = props.initial.input
const draft = ref({
  values: currentInput.values.join(', '),
  index: String(currentInput.index),
  value: String(currentInput.value),
})
const fields = [
  { id: 'values', label: '初始链表', placeholder: '逗号分隔，空表留空' },
  { id: 'index', label: '插入下标（从 0 开始）' },
  { id: 'value', label: '新节点值' },
]
const errors = ref({})

const gaps = computed(
  () => parseLinkedInsertInput({ ...draft.value, index: '0', value: '0' }).input?.values,
)
const gapRow = ref(null)
watch(
  () => [draft.value.index, gaps.value],
  () =>
    gapRow.value
      ?.querySelector('[aria-pressed=true]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' }),
  { flush: 'post' },
)
function choose(i) {
  draft.value.index = String(i)
  delete errors.value.index
}
function loadTrack(nextMode, input) {
  const { frames, code } = buildLinkedInsertTrack(nextMode, input)
  player.loadFrames(frames, code, player.algoKey)
  emit('applied', { mode: nextMode, input: currentInput })
}

function loadCorrect() {
  const result = parseLinkedInsertInput(draft.value)
  errors.value = result.errors ?? {}
  if (!result.input) return
  currentInput = result.input
  loadTrack('correct', currentInput)
}

function changeMode(event) {
  mode.value = event.target.value
  errors.value = {}
  if (mode.value === 'wrong-order') {
    loadTrack('wrong-order')
  } else {
    loadTrack('correct', currentInput)
  }
}
</script>

<template>
  <form class="linked-input" @submit.prevent="loadCorrect">
    <label class="linked-input__mode">
      插入方式
      <select :value="mode" @change="changeMode">
        <option value="correct">正确插入</option>
        <option value="wrong-order">错误顺序（固定样例）</option>
      </select>
    </label>

    <template v-if="mode === 'correct'">
      <label
        v-for="field in fields"
        :key="field.id"
        class="linked-input__field"
        :class="{ 'linked-input__field--values': field.id === 'values' }"
      >
        {{ field.label }}
        <input
          v-model="draft[field.id]"
          type="text"
          :placeholder="field.placeholder"
          :inputmode="field.id === 'index' ? 'numeric' : 'text'"
          :aria-invalid="Boolean(errors[field.id])"
          :aria-describedby="errors[field.id] ? 'linked-error-' + field.id : undefined"
          @input="delete errors[field.id]"
        />
        <span
          v-if="errors[field.id]"
          :id="'linked-error-' + field.id"
          class="linked-input__error"
          role="alert"
        >
          {{ errors[field.id] }}
        </span>
      </label>
      <div v-if="gaps" ref="gapRow" class="gaps" role="group" aria-label="点选插入位置">
        <template v-for="(_, i) in gaps.length + 1" :key="i">
          <button
            type="button"
            :aria-label="'插入下标 ' + i"
            :aria-pressed="draft.index.trim() !== '' && Number(draft.index) === i"
            @click="choose(i)"
          >
            ＋{{ i }}
          </button>
          <span v-if="i < gaps.length">{{ gaps[i] }}</span> </template
        ><span>NULL</span>
      </div>
      <button type="submit" class="btn btn--primary">
        <Play :size="13" aria-hidden="true" />
        创建
      </button>
    </template>
    <p v-else>在 10 → 20 → 40 的下标 2 插入 30，观察先改前驱指针的后果。</p>
  </form>
</template>

<style scoped>
.gaps {
  order: 2;
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1 1 100%;
  min-width: 0;
  overflow: auto;
  font: 13px var(--font-mono);
  color: var(--text1);
}
.gaps button {
  flex: none;
  border: 1px dashed var(--border);
  border-radius: 6px;
  min-width: 36px;
  height: 34px;
  color: var(--text2);
}
.gaps button[aria-pressed='true'] {
  background: var(--primary);
  border-style: solid;
  color: var(--on-primary);
}
.gaps button:hover {
  border-color: var(--primary);
}
.linked-input {
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  border-top: 1px solid var(--border);
  background: var(--bg1);
  flex: none;
}

.linked-input label {
  display: grid;
  align-self: start;
  flex: 1 1 105px;
  gap: 3px;
  color: var(--text2);
  font-size: 12px;
}

.linked-input .linked-input__mode,
.linked-input .linked-input__field--values {
  flex-basis: 140px;
}

.linked-input :is(input, select) {
  min-width: 0;
  height: 32px;
  padding: 0 8px;
  border: 1px solid var(--border);
  border-radius: 4px;
  color: var(--text1);
  background: var(--bg2);
  font-size: 13px;
}

.linked-input [aria-invalid='true'] {
  border-color: var(--error);
}
.linked-input__error {
  color: var(--error);
}
.linked-input p {
  margin: 0;
  flex: 3 1 220px;
  color: var(--text2);
  font-size: 13px;
}

@media (max-width: 600px) {
  .linked-input label {
    flex: 1 1 26%;
  }
  .linked-input .linked-input__mode,
  .linked-input .linked-input__field--values {
    flex-basis: 44%;
  }
  .linked-input :is(input, select) {
    font-size: 16px;
  }
}
</style>
