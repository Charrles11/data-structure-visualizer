<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { parseBfsInput, createBfsSteps } from '../algorithms/bfs'
import type { BfsInput } from '../algorithms/bfs'
import { bfsGraphFrame } from '../algorithms/bfs-graph-frame'
import VisualCanvas from './VisualCanvas.vue'

const nodes = defineModel<string>('nodes', { required: true })
const edges = defineModel<string>('edges', { required: true })
const start = defineModel<string>('start', { required: true })
const parsed = computed(() =>
  parseBfsInput({ nodes: nodes.value, edges: edges.value, start: start.value }, 'asc'),
)
const graph = computed(() => ('input' in parsed.value ? parsed.value.input : null))
const frame = computed(
  () =>
    graph.value && bfsGraphFrame(graph.value, createBfsSteps(graph.value)[0], { compact: true }),
)
const selected = ref<string | null>(null)
const history = ref<BfsInput[]>([])
const feedback = ref('')
watch(graph, () => {
  selected.value = null
})
function apply(data: BfsInput, remember = true) {
  if (remember && graph.value) history.value.push(graph.value)
  nodes.value = data.nodes.join(' ')
  edges.value = data.edges.map((pair) => pair.join('-')).join(', ')
  start.value = data.start
  feedback.value = ''
}
function connect(id: string | null) {
  const g = graph.value
  const source = selected.value
  if (!g) return
  if (!source || !id || id === source) {
    selected.value = id
    return
  }
  const existing = g.edges.find((pair) => pair.includes(source) && pair.includes(id))
  if (!existing && g.edges.length >= 12) {
    feedback.value = '最多 12 条边，请先移除一条。'
    return
  }
  apply({
    ...g,
    edges: existing ? g.edges.filter((pair) => pair !== existing) : [...g.edges, [source, id]],
  })
  feedback.value = (existing ? '已移除 ' : '已连接 ') + source + '–' + id
}
function add() {
  const g = graph.value
  if (!g || g.nodes.length >= 8) return
  const id = [...'ABCDEFGHI'].find((x) => !g.nodes.includes(x))!
  apply({ ...g, nodes: [...g.nodes, id] })
  feedback.value = '已添加 ' + id
}
function remove() {
  const g = graph.value
  const id = selected.value
  if (!g || !id || g.nodes.length === 1) return
  const rest = g.nodes.filter((x) => x !== id)
  apply({
    ...g,
    nodes: rest,
    edges: g.edges.filter((pair) => !pair.includes(id)),
    start: g.start === id ? rest[0] : g.start,
  })
}
</script>
<template>
  <div v-if="graph" class="draft">
    <div class="preview">
      <VisualCanvas
        v-if="frame"
        kind="graph"
        :state="frame"
        :selection="selected"
        @select="connect"
      />
    </div>
    <div>
      <p>依次点两个节点来连接，再点同一对可断开。应用后才更新演示。</p>
      <div class="actions">
        <button type="button" :disabled="graph.nodes.length >= 8" @click="add">添加节点</button>
        <button
          type="button"
          :disabled="!selected"
          @click="selected && apply({ ...graph, start: selected })"
        >
          设为起点
        </button>
        <button type="button" :disabled="!selected || graph.nodes.length === 1" @click="remove">
          删除选中
        </button>
        <button type="button" :disabled="!history.length" @click="apply(history.pop()!, false)">
          撤销图操作
        </button>
      </div>
      <small role="status">{{ selected ? '已选 ' + selected + '，请选择另一端' : feedback }}</small>
    </div>
  </div>
  <p v-else>请先检查节点、边和起点的输入，修正后可在图上编辑。</p>
</template>
<style scoped>
.draft {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  align-items: center;
  margin-block: 10px;
}
.preview {
  height: 190px;
  background: var(--am-bg);
  border-radius: 12px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
@media (max-width: 640px) {
  .draft {
    grid-template-columns: 1fr;
  }
  .preview {
    height: 145px;
  }
}
</style>
