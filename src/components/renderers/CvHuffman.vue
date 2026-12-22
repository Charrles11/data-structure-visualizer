<script setup>
import { computed, ref, watch } from 'vue'
import { useUiStore } from '@/stores/ui'
const props = defineProps({ state: { type: Object, required: true } })
const ui = useUiStore()
const view = ref('树图')
const picked = ref(null)
const leaves = computed(() => props.state.nodes.filter((n) => !n.left))
const ready = computed(() => leaves.value.every((n) => n.code))
watch(
  () => props.state,
  () => {
    picked.value = null
  },
)
function trace(n) {
  if (!ready.value || n.left) return
  picked.value = picked.value === n.id ? null : n.id
}
const active = computed(() => {
  if (!picked.value) return props.state.focus
  const ids = []
  for (let i = picked.value; i; i = props.state.nodes[i - 1].parent) ids.push(i)
  return ids
})
const current = computed(() => props.state.nodes[picked.value - 1])
const layout = computed(() => {
  const nodes = props.state.nodes
  const gap = Math.max(72, Math.max(...nodes.map((n) => String(n.w).length)) * 8 + 50)
  let count = 0,
    height = 0
  const points = [],
    edges = []
  function place(id, level) {
    const n = nodes[id - 1]
    const y = 24 + level * 58
    height = Math.max(height, y + 24)
    const children = n.left ? [place(n.left, level + 1), place(n.right, level + 1)] : []
    const x = n.left ? (children[0].x + children[1].x) / 2 : (count++ + 0.5) * gap
    for (const [bit, c] of children.entries()) edges.push({ x, y, c, bit, id })
    const point = { ...n, x, y }
    points.push(point)
    return point
  }
  nodes.filter((n) => !n.parent).forEach((n) => place(n.id, 0))
  return { points, edges, width: gap * count, height, gap }
})
</script>
<template>
  <section class="hf" :class="{ still: ui.reduceMotion }">
    <div class="bar">
      <button
        v-for="v in ['树图', '节点表', '编码表']"
        :key="v"
        type="button"
        :aria-pressed="view === v"
        @click="view = v"
      >
        {{ v }}
      </button>
      <strong>WPL {{ state.wpl }}</strong>
    </div>
    <div :key="view" class="scroll" tabindex="0" :aria-label="view + '，可滚动查看'" role="region">
      <svg
        v-if="view === '树图'"
        class="cv"
        :viewBox="`0 0 ${layout.width} ${layout.height}`"
        :style="{
          minWidth: layout.width + 'px',
          minHeight: layout.height + 'px',
          maxWidth: layout.width * 1.35 + 'px',
        }"
        aria-label="哈夫曼森林，左 0 右 1"
      >
        <g
          v-for="e in layout.edges"
          :key="e.c.id"
          :class="{ hot: active.includes(e.id) && active.includes(e.c.id) }"
        >
          <line :x1="e.x" :y1="e.y" :x2="e.c.x" :y2="e.c.y" />
          <text :x="(e.x + e.c.x) / 2" :y="e.y + 33" class="bit">{{ e.bit }}</text>
        </g>
        <g
          v-for="n in layout.points"
          :key="n.id"
          :class="{ hot: active.includes(n.id), leaf: ready && !n.left }"
          :transform="`translate(${n.x},${n.y})`"
          :role="ready && !n.left ? 'button' : undefined"
          :tabindex="ready && !n.left ? 0 : undefined"
          :aria-label="ready && !n.left ? '追踪 ' + n.label : undefined"
          :aria-pressed="ready && !n.left ? picked === n.id : undefined"
          @click="trace(n)"
          @keydown.enter.stop.prevent="trace(n)"
          @keydown.space.stop.prevent="trace(n)"
        >
          <rect
            :x="4 - layout.gap / 2"
            y="-15"
            :width="layout.gap - 8"
            height="30"
            :rx="n.left ? 15 : 5"
          />
          <text y="4">{{ n.label || '#' + n.id }} · {{ n.w }}</text>
        </g>
      </svg>
      <table v-else-if="view === '节点表'">
        <thead>
          <tr>
            <th v-for="h in ['编号', '字符', '权值', '父', '左', '右']" :key="h">{{ h }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="n in state.nodes" :key="n.id" :class="{ hot: active.includes(n.id) }">
            <td>{{ n.id }}</td>
            <td>{{ n.label || '—' }}</td>
            <td>{{ n.w }}</td>
            <td>{{ n.parent }}</td>
            <td>{{ n.left }}</td>
            <td>{{ n.right }}</td>
          </tr>
        </tbody>
      </table>
      <table v-else>
        <thead>
          <tr>
            <th v-for="h in ['字符', '权值', '编码', '码长', '权值 × 码长']" :key="h">{{ h }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="n in leaves" :key="n.id" :class="{ hot: active.includes(n.id) }">
            <td>{{ n.label }}</td>
            <td>{{ n.w }}</td>
            <td>{{ n.code || '待编码' }}</td>
            <td>{{ n.code.length || '—' }}</td>
            <td>{{ n.code ? n.w * n.code.length : '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="note" aria-live="polite">
      <template v-if="view === '节点表'">父、左、右均为节点编号，0 表示空。</template>
      <template v-else-if="view === '编码表'">{{
        ready
          ? '贡献合计 ' + leaves.reduce((s, n) => s + n.w * n.code.length, 0)
          : '合并结束后逐叶生成编码'
      }}</template>
      <template v-else-if="current"
        >{{ current.label }} → {{ current.code }} · 贡献 {{ current.w }} ×
        {{ current.code.length }} = {{ current.w * current.code.length }}</template
      >
      <template v-else
        >左 0 · 右 1 ｜ {{ ready ? '选择叶子查看路径' : '方框为叶子，圆角为合并节点' }}</template
      >
    </div>
  </section>
</template>
<style scoped>
.hf {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  color: var(--text1);
  font-size: 13px;
}
.bar {
  padding: 5px 46px 4px 6px;
  display: flex;
  align-items: center;
  gap: 3px;
  flex-wrap: wrap;
}
button {
  background: none;
  color: inherit;
  border: 0;
  padding: 7px;
  border-radius: 7px;
  cursor: pointer;
  font: inherit;
}
button[aria-pressed='true'],
tr.hot {
  background: var(--bg2);
  color: var(--primary-deep);
  font-weight: bold;
}
strong {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
.scroll {
  flex: 1;
  overflow: auto;
  scrollbar-width: thin;
}
svg.cv {
  display: block;
  width: 100%;
  height: 100%;
  margin: auto;
}
line,
rect {
  stroke: var(--cv-ink-75);
  stroke-width: 1.5;
}
rect {
  fill: var(--card);
}
text {
  text-anchor: middle;
  fill: var(--cv-ink);
  font-size: 12px;
  font-weight: 600;
}
.bit {
  stroke: var(--card);
  stroke-width: 5;
  paint-order: stroke;
}
.hot line,
.hot rect,
.leaf:hover rect {
  stroke: var(--primary-deep);
  stroke-width: 3;
}
.hot rect {
  fill: var(--bg2);
}
.leaf {
  cursor: pointer;
}
.note {
  text-align: center;
  font-size: 12px;
  padding: 3px;
  color: var(--text2);
}
table {
  width: 100%;
  text-align: center;
  border-collapse: collapse;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
th,
td {
  padding: 5px;
  border-bottom: 1px solid var(--border);
}
th {
  position: sticky;
  top: 0;
  background: var(--card);
}
@media (prefers-reduced-motion: no-preference) {
  .hf:not(.still) line {
    animation: connect 0.24s ease-out;
  }
}
@keyframes connect {
  from {
    opacity: 0;
  }
}
</style>
