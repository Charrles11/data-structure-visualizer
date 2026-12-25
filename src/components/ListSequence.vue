<script setup>
import { computed, ref, watch, nextTick } from 'vue'
import { usePlayerStore } from '@/stores/player'
import { listProgram } from '@/data/algo/listActions'
import { maxOperations } from '@/data/algo/operations'
import OperationJump from './OperationJump.vue'
const props = defineProps({
  mode: { type: Object, required: true },
  initial: { type: String, required: true },
})
const emit = defineEmits(['close', 'back'])
const player = usePlayerStore()
const saved = typeof player.values[0] === 'string'
const seed = ref(saved ? player.values[0].slice(3) : props.mode.build ? '' : props.initial)
const steps = ref(saved ? player.values.slice(1) : [])
const action = ref(props.mode.actions[0])
const pos = ref(1)
const value = ref('')
const error = ref('')
const tokens = computed(() => ['初始 ' + seed.value, ...steps.value])
const preview = computed(() => {
  try {
    return listProgram(player.algoKey, tokens.value)
  } catch (e) {
    return { error: e.message, items: [] }
  }
})
const items = computed(() => preview.value.items)
const slots = computed(() => preview.value.frames?.at(-1)?.state.live)
const predecessor = props.mode.double && !props.mode.ring
const min = predecessor && !props.mode.head ? 2 : 1
const deleting = computed(() => action.value === '删除')
const fixed = computed(() => action.value !== '插入' && !deleting.value)
const end = computed(() => items.value.length + Number(!deleting.value))
const invalidPosition = computed(
  () =>
    !fixed.value &&
    end.value > 0 &&
    (!Number.isInteger(pos.value) || pos.value < min || pos.value > end.value),
)
const pending = computed(() => {
  if (invalidPosition.value) return '逻辑位置需为 ' + min + ' 至 ' + end.value + ' 的整数。'
  if (deleting.value && value.value) return '还有未添加的新值，请先切回插入操作处理或清空。'
  if (value.value) return '新值尚未添加，请添加操作或清空新值。'
  return ''
})
const canApply = computed(
  () => steps.value.length > 0 && !preview.value.error && !error.value && !pending.value,
)
watch(
  [action, items],
  () => {
    pos.value = action.value === '尾插' ? end.value : min
    error.value = ''
  },
  { immediate: true },
)
watch(pos, () => {
  error.value = ''
})
function append() {
  if (deleting.value && value.value) return
  const token = [action.value, pos.value, ...(deleting.value ? [] : [value.value.trim()])].join(' ')
  try {
    listProgram(player.algoKey, [...tokens.value, token])
    error.value = ''
    steps.value.push(token)
    value.value = ''
  } catch (e) {
    error.value = e.message
  }
}
async function undo() {
  const [name, index, original] = steps.value.pop().split(' ')
  action.value = name
  await nextTick()
  pos.value = Number(index)
  value.value = original ?? ''
}
function apply() {
  if (!canApply.value) return
  if (!player.load(player.algoKey, tokens.value)) {
    error.value = '无法生成演示，请检查操作。'
    return
  }
  emit('close')
}
function cancel() {
  emit('back')
  emit('close')
}
</script>
<template>
  <div class="list-ops" @focusin="player.pause()">
    <div class="scroll">
      <div class="row">
        <button class="btn" @click="emit('back')">数字输入</button>
        <OperationJump @close="emit('close')" />
        <label v-if="!mode.build" class="seed"
          >初始表 <input v-model="seed" aria-label="初始表" placeholder="逗号分隔，留空为空表"
        /></label>
        <span v-else>从空表开始 · {{ mode.head ? '带头结点 Ø' : '无头结点' }}</span>
      </div>
      <div class="row">
        <button
          v-for="name in mode.actions"
          :key="name"
          class="btn"
          :aria-pressed="action === name"
          @click="action = name"
        >
          {{ name }}
        </button>
        <span
          >{{
            deleting
              ? '点选待删结点'
              : predecessor
                ? '点选前驱'
                : fixed
                  ? '预览建表顺序'
                  : '点 + 选择插入位置'
          }}
          · {{ items.length }}/{{ mode.limit }}</span
        >
      </div>
      <div class="row" aria-label="操作预览">
        <span v-if="mode.head && !predecessor">Ø</span>
        <template v-for="i in items.length + 1" :key="i">
          <button
            v-if="!fixed && !deleting && i >= min"
            class="chip"
            :aria-label="(predecessor ? '前驱' : '间隙') + (predecessor ? i - 1 : i)"
            :aria-pressed="pos === i"
            @click="pos = i"
          >
            {{ predecessor ? (i === 1 ? 'Ø' : items[i - 2]) : '+' }}
          </button>
          <template v-if="i <= items.length && !predecessor">
            <button
              v-if="deleting"
              class="chip"
              :aria-label="'删除位置' + i"
              :aria-pressed="pos === i"
              @click="pos = i"
            >
              {{ items[i - 1] }} <small v-if="slots">槽{{ slots[i - 1] }}</small>
            </button>
            <span v-else
              >{{ items[i - 1] }} <small v-if="slots">槽{{ slots[i - 1] }}</small></span
            >
          </template>
        </template>
      </div>
      <form class="row" @submit.prevent="append">
        <label v-if="!fixed"
          >逻辑位置
          <input
            v-model.number="pos"
            type="number"
            :min="min"
            :max="end"
            :disabled="!end"
            required
            aria-label="逻辑位置"
        /></label>
        <input
          v-if="!deleting"
          v-model="value"
          aria-label="新值"
          placeholder="新值（整数）"
          required
          @input="error = ''"
        />
        <button
          class="btn"
          :disabled="
            !!preview.error || steps.length >= maxOperations || !end || !!(deleting && value)
          "
        >
          添加操作
        </button>
      </form>
      <div class="row">
        <span>{{ steps.length }}/{{ maxOperations }}</span>
        <button class="btn" :disabled="!steps.length" @click="undo">撤销上一步</button>
        <span v-if="steps.length">{{ steps.join(' → ') }}</span>
      </div>
    </div>
    <p v-if="preview.error || error" role="alert">{{ preview.error || error }}</p>
    <p v-else-if="pending && (steps.length || deleting)" role="status">{{ pending }}</p>
    <div class="row footer">
      <button class="btn" @click="cancel">取消</button>
      <button class="btn btn--primary" :disabled="!canApply" @click="apply">应用输入</button>
    </div>
  </div>
</template>
<style scoped>
.list-ops {
  height: 100%;
  display: flex;
  flex-direction: column;
  font-size: 13px;
  color: var(--text1);
}
.scroll {
  flex: 1;
  overflow: auto;
  min-height: 0;
}
.row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin: 4px 2px 10px;
  overflow-wrap: anywhere;
}
.seed {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1 1 210px;
}
.seed input {
  flex: 1;
  min-width: 0;
}
input,
.chip {
  background: var(--bg2);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 6px;
  color: inherit;
  min-height: 34px;
}
input {
  width: 122px;
}
input[type='number'] {
  width: 66px;
}
.chip {
  min-width: 34px;
}
[aria-pressed='true'],
.chip:hover {
  color: var(--primary);
  border-color: var(--primary);
  background: var(--primary-soft);
}
.footer {
  justify-content: flex-end;
  margin-bottom: 0;
}
p {
  color: var(--error);
  margin: 3px;
}
</style>
