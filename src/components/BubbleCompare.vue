<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import { describeFrameChange } from '@/algorithms/frame-change'

const props = defineProps({
  frames: { type: Array, required: true },
  cursor: { type: Number, required: true },
})
const before = computed(() => props.frames[props.cursor - 1]?.state)
const after = computed(() => props.frames[props.cursor]?.state)
// 用元素身份追踪交换，两个相同的数可能来自不同位置。
const moves = computed(() => describeFrameChange(before.value, after.value)?.moves ?? [])
const active = computed(() => {
  if (moves.value.length) return moves.value.map(({ to }) => to)
  if (after.value.compare.length) return after.value.compare
  return after.value.sorted.filter((i) => !before.value?.sorted.includes(i))
})
const summary = computed(() => {
  if (!before.value) return '初始数组'
  if (moves.value.length) return '交换位置'
  const { arr, compare } = after.value
  if (compare.length) {
    const [a, b] = compare.map((i) => arr[i])
    if (a === b) return '相等，保持原顺序'
    return a > b ? '左值较大，等待交换' : '顺序正确，无需交换'
  }
  return after.value.note
})
const rows = computed(() => {
  const current = { state: after.value, number: props.cursor + 1 }
  return before.value ? [{ state: before.value, number: props.cursor }, current] : [current]
})

const viewport = ref(null)
// 大整数可能超出一屏。只移动对照表，保持两帧同列，避免带动外层工作台滚动。
watch(
  [after, viewport],
  () => {
    const el = viewport.value
    if (!el || el.scrollWidth <= el.clientWidth) return
    const marked = el.querySelectorAll('thead .active')
    if (!marked.length) return
    const left = marked[0].offsetLeft
    const last = marked[marked.length - 1]
    const right = last.offsetLeft + last.offsetWidth
    const label = el.querySelector('thead th').offsetWidth
    if (left < el.scrollLeft + label || right > el.scrollLeft + el.clientWidth) {
      el.scrollLeft = (left + right - label - el.clientWidth) / 2
    }
  },
  { flush: 'post' },
)
</script>

<template>
  <section v-if="after?.arr" class="bubble-compare" aria-label="前后对照">
    <header>
      <h2>前后对照</h2>
      <span>{{ summary }}</span>
    </header>
    <div ref="viewport" class="comparison-scroll" tabindex="0" role="region" aria-label="数组快照">
      <table>
        <thead>
          <tr>
            <th scope="col">下标</th>
            <th
              v-for="(_, i) in after.arr"
              :key="i"
              scope="col"
              :class="{ active: active.includes(i) }"
            >
              {{ i }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.number">
            <th scope="row">第 {{ row.number }} 帧</th>
            <td
              v-for="(value, i) in row.state.arr"
              :key="i"
              :class="{ active: active.includes(i) }"
              :data-element="row.state.elementIds[i]"
            >
              {{ value }}
              <small v-if="after.arr.indexOf(value) !== after.arr.lastIndexOf(value)"
                >原{{ row.state.elementIds[i] }}</small
              >
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <ul v-if="moves.length" aria-label="元素去向">
      <li v-for="move in moves" :key="move.id">
        <strong>{{ move.value }}</strong>
        <span>下标 {{ move.from }}</span>
        <ArrowRight :size="16" aria-label="移至" />
        <span>{{ move.to }}</span>
      </li>
    </ul>
    <p v-else-if="!before">单步后可对照相邻两帧。</p>
    <p v-else>这一帧没有改变元素的位置。</p>
  </section>
</template>

<style scoped>
.bubble-compare {
  flex: 1;
  min-width: 0;
  min-height: 0;
  padding: clamp(12px, 4%, 24px);
  overflow: auto;
  color: var(--text1);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  line-height: 1.5;
}
header,
ul,
li {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
}
header {
  justify-content: space-between;
  gap: 4px 12px;
  color: var(--text2);
}
h2 {
  margin: 0;
  color: var(--text1);
  font-size: 16px;
  font-weight: 600;
}
.comparison-scroll {
  position: relative;
  margin-block: 14px;
  overflow-x: auto;
  scrollbar-width: thin;
}
.comparison-scroll:focus-visible {
  outline: 2px solid var(--primary-deep);
  outline-offset: 2px;
}
table {
  width: 100%;
  border-spacing: 2px 4px;
  white-space: nowrap;
}
th,
td {
  padding: 6px 4px;
  border-radius: 5px;
  color: var(--text2);
  text-align: center;
}
th,
small {
  font-size: 12px;
  font-weight: 400;
}
th:first-child {
  position: sticky;
  left: 0;
  width: 1%;
  text-align: left;
  background: var(--bg2);
}
td {
  min-width: 28px;
  background: var(--bg1);
  font-weight: 500;
}
small {
  display: block;
}
tbody tr:last-child td {
  color: var(--text1);
  font-weight: 650;
}
thead th.active {
  font-weight: 700;
}
tbody tr td.active {
  color: var(--studio-warm);
  background: var(--studio-warm-soft);
}
tbody tr:last-child td.active {
  color: var(--studio-warm);
  box-shadow: inset 0 0 0 1px currentColor;
}
ul,
p {
  padding: 12px 0 0;
  margin: 0;
  border-top: 1px solid var(--border);
  color: var(--text2);
}
ul {
  list-style: none;
  gap: 8px 24px;
}
li {
  gap: 6px;
}
strong {
  color: var(--studio-warm);
}
</style>
