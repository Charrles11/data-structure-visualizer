<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  state: { type: Object, required: true },
  cells: { type: Array, required: true },
  width: { type: Number, required: true },
  motion: Object,
  selection: Number,
})
const emit = defineEmits(['pick'])
const surface = ref(null)
const comparison = computed(() => props.state.comparison)
const nodeWidth = computed(() => Math.max(94, props.state.heapDigits * 22 + 24))
// 位置属于下标，元素身份随值移动。已归位的槽不再连入有效堆。
const slots = computed(() =>
  props.cells.map((c) => {
    const level = Math.floor(Math.log2(c.i + 1))
    const count = 2 ** level
    const rank = c.i + 1 - count
    const x = ((rank + 0.5) * props.width) / count
    const y = -320 + level * (props.cells.length === 8 ? 106 : 145)
    return { ...c, x, y }
  }),
)
const edges = computed(() =>
  slots.value.slice(1, props.state.heapSize).map((child) => ({
    parent: slots.value[Math.floor((child.i - 1) / 2)],
    child,
  })),
)
const caption = computed(() => {
  const c = comparison.value
  if (c && props.state.held)
    return `${c.childValue} > ${c.temp} · ${c.childValue} 上移到 ${c.parent}`
  if (c) return `A[${c.child}] = ${c.childValue} ≤ ${c.temp} · 停止下沉`
  return props.state.note
})

watch(
  [() => props.motion, () => props.state],
  ([motion], [previous], cleanup) => {
    if (!motion?.moves || motion === previous || !surface.value) return
    const animations = []
    for (const { from, to, id } of motion.moves) {
      const node = surface.value.querySelector(`[data-heap-id="${id}"]`)
      if (!node?.animate) continue
      const a = slots.value[from],
        b = slots.value[to]
      const dx = a.x - b.x,
        dy = a.y - b.y
      const length = Math.hypot(dx, dy)
      const arc = motion.moves.length === 2 ? (motion.reverse ? -1 : 1) * 64 : 0
      const transform = (x, y) => `translate(${x}px, ${y}px)`
      animations.push(
        node.animate(
          [
            { transform: transform(dx, dy) },
            { transform: transform(dx / 2 - (arc * dy) / length, dy / 2 + (arc * dx) / length) },
            { transform: transform(0, 0) },
          ],
          { duration: motion.duration, easing: 'ease-in-out' },
        ),
      )
    }
    cleanup(() => animations.forEach((a) => a.cancel()))
  },
  { flush: 'post' },
)
</script>

<template>
  <g ref="surface" class="heap-tree" :class="{ 'long-values': state.heapDigits > 3 }">
    <text x="40" y="-410" class="heap-size">有效堆 {{ state.heapSize }} / {{ cells.length }}</text>
    <text :x="width - 44" y="-410" text-anchor="end" class="heap-fixed"
      >已归位 {{ state.sorted.length }}</text
    >
    <g v-if="state.held" :class="{ 'held-selected': selection === -1 }" class="held">
      <text :x="width / 2" y="-410" text-anchor="middle" class="cv__ghostText">{{
        state.ghostText
      }}</text>
      <text
        v-if="cells.some((c) => !c.blank && c.v === state.held.value)"
        :x="width / 2 + 105 + state.heapDigits * 10"
        y="-410"
        class="cv__origin"
        >原{{ state.held.id }}</text
      >
    </g>
    <line
      v-for="{ parent, child } in edges"
      :key="child.i"
      class="heap-edge"
      :class="{ 'is-compared': comparison?.child === child.i }"
      :x1="parent.x"
      :y1="parent.y"
      :x2="child.x"
      :y2="child.y"
    />
    <g
      v-for="c in slots"
      :key="c.id ?? 'empty'"
      :data-heap-index="c.i"
      :data-heap-id="c.id"
      class="heap-node"
      :class="{
        'is-fixed': c.done,
        'is-empty': c.blank,
        'is-active': c.on,
        'is-compared': comparison?.child === c.i || comparison?.parent === c.i,
      }"
      role="button"
      :tabindex="c.blank ? -1 : 0"
      :aria-disabled="c.blank || undefined"
      :aria-pressed="selection === c.i"
      :aria-label="`树中下标 ${c.i}，${c.blank ? '空位' : '值 ' + c.v + '，原下标 ' + c.id}${c.done ? '，已归位' : ''}`"
      @click="!c.blank && emit('pick', c.i, $event.currentTarget)"
      @keydown.enter.prevent="!c.blank && emit('pick', c.i, $event.currentTarget)"
      @keydown.space.prevent.stop="!c.blank && emit('pick', c.i, $event.currentTarget)"
    >
      <rect :x="c.x - nodeWidth / 2" :y="c.y - 40" :width="nodeWidth" height="80" rx="39" />
      <text :x="c.x" :y="c.y + 12" class="heap-value">{{ c.blank ? '空' : c.v }}</text>
    </g>
    <text
      v-for="c in slots"
      :key="'index-' + c.i"
      :x="c.x + nodeWidth / 2 + 8"
      :y="c.y - 18"
      class="heap-index"
      >{{ c.i }}</text
    >
    <line x1="35" y1="66" :x2="width - 35" y2="66" class="divider" />
    <text x="40" y="111" class="array-label">数组 A</text>
    <text :x="width - 40" y="111" text-anchor="end" class="heap-caption cv__note">{{
      caption
    }}</text>
  </g>
</template>
<style scoped>
.heap-tree {
  font: 600 31px var(--font-sans);
  fill: var(--cv-ink-90);
}
.heap-size,
.array-label {
  fill: var(--cv-cyan);
}
.heap-fixed {
  fill: var(--cv-green);
}
.held,
.heap-caption {
  fill: var(--cv-amber);
}
.held-selected {
  fill: var(--cv-cyan);
  text-decoration: underline;
}
.heap-edge,
.divider {
  stroke: var(--cv-ink-40);
  stroke-width: 3;
}
.divider {
  stroke-width: 2;
}
.heap-edge.is-compared {
  stroke: var(--cv-amber);
  stroke-width: 7;
}
.heap-node {
  cursor: pointer;
  outline: none;
}
.heap-node rect {
  fill: var(--am-bg);
  stroke: var(--cv-ink-70);
  stroke-width: 3;
}
.heap-value {
  font: 700 36px var(--font-mono);
  text-anchor: middle;
}
.heap-index {
  pointer-events: none;
  paint-order: stroke;
  stroke: var(--am-bg);
  stroke-width: 5;
  font: 600 26px var(--font-mono);
  fill: var(--cv-ink-70);
}
.heap-node.is-active rect {
  fill: var(--cv-amber);
  stroke: var(--cv-amber);
}
.heap-node.is-active .heap-value {
  fill: var(--cv-amber-ink);
}
.heap-node.is-compared rect {
  stroke: var(--cv-amber);
  stroke-width: 5;
}
.heap-node.is-empty rect {
  fill: var(--am-bg);
  stroke-dasharray: 9 6;
}
.heap-node.is-empty .heap-value {
  fill: var(--cv-amber);
}
.heap-node.is-fixed rect {
  fill: var(--am-bg);
  stroke: var(--cv-green);
  stroke-dasharray: 6 5;
}
.heap-node.is-fixed .heap-value {
  fill: var(--cv-ink-70);
}
.heap-node[aria-pressed='true'] rect,
.heap-node:focus-visible rect,
.heap-node:hover rect {
  stroke: var(--cv-cyan);
  stroke-width: 7;
  stroke-dasharray: none;
}
@media (max-width: 900px) {
  .heap-index {
    font-size: 42px;
  }
  .heap-tree {
    font-size: 37px;
  }
  .heap-tree:not(.long-values) .heap-value {
    font-size: 42px;
  }
}
</style>
