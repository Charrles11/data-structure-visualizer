<script setup>
import { computed, ref, watch } from 'vue'
import { usePlayerStore } from '@/stores/player'
import { demoMeta } from '@/data/algo'
import { objectEvents, temporaryLocation } from '@/workbench/inspection'

const props = defineProps({
  cursor: { type: Number, required: true },
  target: { type: Object, required: true },
})
const emit = defineEmits(['close', 'edit', 'code'])
const player = usePlayerStore()
const showAll = ref(false)
const allEvents = computed(() => objectEvents(player.frames, props.target))
const title = computed(() => {
  const { array, name, id } = props.target
  if (!array || id == null) return name
  const state = player.frames[props.cursor]?.state
  const originalIndex = player.frames[0]?.state.elementIds?.indexOf(id) ?? -1
  if (originalIndex >= 0) {
    const location = temporaryLocation(state, id)
    return name + ' · 原下标 ' + originalIndex + (location ? ' · ' + location : '')
  }
  const first = allEvents.value[0]
  if (first == null) return name
  const slot = state?.elementIds?.indexOf(id) ?? -1
  if (props.cursor < first) return name + ' · 尚未插入'
  return name + ' · 第 ' + (first + 1) + ' 帧插入' + (slot >= 0 ? ' · 当前下标 ' + slot : '')
})
const entries = computed(() =>
  showAll.value ? allEvents.value : allEvents.value.filter((i) => i <= props.target.origin),
)
const original = computed(() => {
  if (!props.target.array || !demoMeta(player.algoKey)?.parseInput) return -1
  const state = player.frames[0]?.state
  const i = state?.elementIds?.indexOf(props.target.id) ?? props.target.index
  if (
    i < 0 ||
    state?.arr?.length !== player.values.length ||
    !state.arr.every((v, k) => v === player.values[k])
  )
    return -1
  return i
})
const value = ref('')
watch(
  () => props.target,
  () => {
    showAll.value = false
    value.value = String(player.values[original.value] ?? '')
  },
  { immediate: true },
)
function apply() {
  const draft = [...player.values]
  draft[original.value] = value.value
  emit('edit', draft.join(','))
}
</script>
<template>
  <section class="history" aria-label="对象历史">
    <b>{{ title }}</b>
    <select
      aria-label="跳转到对象变化"
      :value="cursor"
      @change="player.seek(Number($event.target.value))"
    >
      <option v-if="!entries.includes(cursor)" :value="cursor" disabled>
        查看 {{ entries.length }} 次变化
      </option>
      <option v-for="i in entries" :key="i" :value="i">
        第 {{ i + 1 }} 帧 · {{ player.frames[i].desc }}
      </option>
    </select>
    <button
      v-if="allEvents.at(-1) > target.origin"
      type="button"
      :aria-pressed="showAll"
      @click="showAll = !showAll"
    >
      {{ showAll ? '隐藏后续' : '查看后续' }}
    </button>
    <button v-if="player.frames[cursor]?.line >= 0" type="button" @click="$emit('code')">
      看本步代码
    </button>
    <button type="button" @click="$emit('close')">返回第 {{ target.origin + 1 }} 帧</button>
    <form v-if="original >= 0" @submit.prevent="apply">
      <label
        >原输入 [{{ original }}]
        <input v-model="value" inputmode="numeric" pattern="-?[0-9]+" required
      /></label>
      <button type="submit">修改并重跑</button>
    </form>
  </section>
</template>
<style scoped>
.history,
form {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.history {
  flex: none;
  color: var(--text1);
  background: var(--bg2);
  padding: 8px 12px;
  font-size: 13px;
}
button,
input,
select {
  padding: 6px;
  border: 1px solid var(--border);
  border-radius: 8px;
  color: inherit;
  background: var(--bg1);
  font: inherit;
  min-height: 34px;
}
input {
  width: 7em;
}
select {
  flex: 1 1 10rem;
  min-width: 0;
  max-width: 100%;
}
@media (max-width: 720px) {
  button,
  input,
  select {
    min-height: 44px;
  }
}
</style>
