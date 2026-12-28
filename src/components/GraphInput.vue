<script setup>
import { computed, ref, watch } from 'vue'
import { appliedGraphs, graphDraft } from '@/algorithms/graph-draft'
import { usePlayerStore } from '@/stores/player'
import { useUiStore } from '@/stores/ui'
import { encodeEdges, graphRules, parseNetwork } from '@/data/algo/graphInput'
const props = defineProps({ lesson: String, initial: Array, open: Boolean })
const emit = defineEmits(['close'])
const player = usePlayerStore()
const ui = useUiStore()
const rules = computed(() => graphRules(props.lesson))
const scroll = ref(null)
const draft = ref([...props.initial])
const from = ref(null),
  weight = ref('1'),
  issue = ref(''),
  remove = ref(false)
const ids = computed(() => draft.value[0].trim().split(/\s*[,，]\s*|\s+/))
const shared = computed(() => (props.lesson === 'kruskal' ? ui.lessonPositions.prim?.values : null))
const topoInput = computed(
  () => props.lesson === 'critical-path' && ui.lessonPositions.topological?.values,
)
function importTopo() {
  const { nodes, edges } = parseNetwork('topological', topoInput.value)
  replace([
    nodes.map((n) => n.id).join(','),
    encodeEdges(edges.map(([a, b]) => [a, b, 1])),
    nodes[0].id,
  ])
}
function importGraph(name) {
  const g = graphDraft(appliedGraphs.value[name])
  const values = [g.nodes, g.edges, g.start]
  try {
    parseNetwork(props.lesson, values)
    replace(values)
  } catch (e) {
    issue.value = e.message
  }
}
const preview = computed(() => {
  try {
    return parseNetwork(props.lesson, draft.value, true)
  } catch (e) {
    return { error: e.message }
  }
})
const error = computed(() => preview.value.error || issue.value)
function clearSelection() {
  issue.value = ''
  from.value = null
}
function clearEdges() {
  draft.value[1] = ''
  clearSelection()
}
function toggleRemoval() {
  remove.value = !remove.value
  clearSelection()
}
function replace(values) {
  draft.value = [...values]
  from.value = null
  issue.value = ''
  remove.value = false
  weight.value = '1'
}
watch(
  () => props.open,
  (open) => {
    if (open) {
      replace(player.values.length ? player.values : props.initial)
      if (scroll.value) scroll.value.scrollTop = 0
    }
  },
  { immediate: true },
)
function lookup(a, b) {
  return preview.value.edges.findIndex(
    ([u, v]) => (a === u && b === v) || (!rules.value.directed && a === v && b === u),
  )
}
function cell(a, b) {
  if (a === b) return 0
  const edge = preview.value.edges[lookup(a, b)]
  return edge ? (edge[2] ?? 1) : rules.value.weighted ? '∞' : 0
}
function change(a, b) {
  const edges = preview.value.edges.slice()
  const i = lookup(a, b)
  if (!rules.value.weighted ? i >= 0 : remove.value) {
    if (i < 0) {
      issue.value = '此处没有边可删除。'
      return
    }
    edges.splice(i, 1)
  } else {
    if (i < 0 && edges.length >= 12) {
      issue.value = '最多 12 条边，请先删边。'
      return
    }
    if (
      rules.value.weighted &&
      (!/^-?\d+$/.test(weight.value) || +weight.value < rules.value.min || +weight.value > 99)
    ) {
      issue.value = '请输入 ' + rules.value.min + ' 至 99 的整数。'
      return
    }
    const edge = i >= 0 ? edges[i].slice(0, 2) : [a, b]
    if (rules.value.weighted) edge.push(Number(weight.value))
    edges[i < 0 ? edges.length : i] = edge
  }
  draft.value[1] = encodeEdges(edges)
  from.value = null
  issue.value = ''
}
function pick(id) {
  if (from.value === null || from.value === id) {
    from.value = from.value === id ? null : id
    return
  }
  change(from.value, id)
}
function apply() {
  try {
    parseNetwork(props.lesson, draft.value)
  } catch (e) {
    issue.value = e.message
    return
  }
  if (!player.load(props.lesson, [...draft.value])) {
    issue.value = '未能生成演示，请检查输入。'
    return
  }
  emit('close')
}
const status = computed(() =>
  rules.value.weighted ? (remove.value ? '删除' : '写入权重 ' + weight.value) : '添加或删除',
)
const adjacency = computed(() =>
  ids.value
    .map(
      (id) =>
        id +
        '→' +
        preview.value.edges
          .filter(([a, b]) => a === id || b === id)
          .reverse()
          .map(([a, b, w]) => (id === a ? b : a) + '(' + w + ')')
          .join('→'),
    )
    .join('  '),
)
const lines = computed(() =>
  preview.value.edges.map(([a, b]) => {
    const u = preview.value.nodes.find((n) => n.id === a),
      v = preview.value.nodes.find((n) => n.id === b)
    const angle = Math.atan2((v.y - u.y) * 165, (v.x - u.x) * 250)
    const dx = Math.cos(angle),
      dy = Math.sin(angle)
    const off = rules.value.directed && lookup(b, a) >= 0 ? 5 : 0
    return {
      id: a + b,
      coords: {
        x1: u.x * 250 + dx * 15 - dy * off,
        y1: u.y * 165 + dy * 15 + dx * off,
        x2: v.x * 250 - dx * 17 - dy * off,
        y2: v.y * 165 - dy * 17 + dx * off,
      },
    }
  }),
)
</script>
<template>
  <form class="net" @submit.prevent="apply" @focusin="player.pause()" @input="clearSelection()">
    <div class="scroll" ref="scroll" @keydown.esc.prevent.stop="emit('close')">
      <div class="row">
        <label class="vertices"
          >顶点（{{ rules.count }}–6 个）<input
            aria-label="顶点"
            v-model="draft[0]"
            autocomplete="off"
        /></label>
        <label v-if="rules.source"
          >起点<select aria-label="起点" v-model="draft[2]">
            <option v-for="(id, i) in ids" :key="i">{{ id }}</option>
          </select></label
        >
        <button class="btn" v-if="shared?.length === 3" type="button" @click="replace(shared)">
          载入 Prim 的图
        </button>
        <button type="button" class="btn" v-if="topoInput?.length === 3" @click="importTopo">
          载入拓扑图（工期初值 1）
        </button>
        <template v-if="lesson === 'graph-matrix'">
          <button
            v-for="key in Object.keys(appliedGraphs)"
            :key="key"
            type="button"
            class="btn"
            @click="importGraph(key)"
          >
            载入 {{ key.toUpperCase() }} 图
          </button>
        </template>
      </div>
      <label
        >{{ rules.directed ? '有向边（从左到右）' : '无向边' }} · 最多 12 条，不含自环
        <textarea
          aria-label="边序列"
          v-model="draft[1]"
          rows="2"
          :placeholder="rules.weighted ? 'A-B:3, B-C:0' : 'A-B, B-C'"
          spellcheck="false"
        />
      </label>
      <div class="row">
        <button class="btn" type="button" @click="clearEdges()">清空边</button>
        <template v-if="rules.weighted">
          <label
            >{{ lesson === 'critical-path' ? '工期' : '权重' }}
            <input
              class="weight"
              aria-label="权重"
              v-model.trim="weight"
              :disabled="remove"
              inputmode="text"
          /></label>
          <button class="btn" type="button" :aria-pressed="remove" @click="toggleRemoval()">
            删边模式
          </button>
          <span>{{ rules.min }} 至 99 · ∞ 无边</span>
        </template>
      </div>

      <template v-if="preview.nodes">
        <p>
          {{ from ? '已选 ' + from + '，再点终点' : '点两个顶点或一个矩阵格' }} · {{ status }} ·
          行出列入
        </p>
        <div class="panels">
          <div class="sketch">
            <svg width="100%" height="100%" aria-hidden="true" viewBox="0 0 250 165">
              <defs>
                <marker
                  id="draft-end"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                  refX="5"
                  refY="3"
                >
                  <path d="M0 0L6 3L0 6Z" fill="currentColor" />
                </marker>
              </defs>
              <line
                v-for="e in lines"
                :key="e.id"
                v-bind="e.coords"
                :marker-end="rules.directed ? 'url(#draft-end)' : null"
                stroke="currentColor"
                stroke-width="1.6"
              />
            </svg>
            <button
              type="button"
              class="btn dot"
              v-for="n in preview.nodes"
              :key="n.id"
              :aria-label="'选端点 ' + n.id"
              :aria-pressed="from === n.id"
              @click="pick(n.id)"
              :style="{ left: n.x * 100 + '%', top: n.y * 100 + '%' }"
            >
              {{ n.id }}
            </button>
          </div>
          <div class="grid" :style="{ '--n': ids.length }">
            <span>↘</span><span v-for="id in ids" :key="id">{{ id }}</span>
            <template v-for="a in ids" :key="a">
              <span>{{ a }}</span>
              <button
                v-for="b in ids"
                :key="b"
                type="button"
                :aria-label="a + ' 到 ' + b"
                :disabled="a === b"
                :class="{ active: lookup(a, b) >= 0 }"
                @click="change(a, b)"
              >
                {{ cell(a, b) }}
              </button>
            </template>
          </div>
        </div>
        <p v-if="lesson === 'graph-link'">双向头插 · {{ adjacency }}</p>
        <p v-if="lesson === 'critical-path'">须为单源、单汇且无环的活动网络。</p>
      </template>
    </div>
    <div class="row actions">
      <div role="alert" v-if="error">{{ error }}</div>
      <button class="btn btn--primary" type="submit" :disabled="!!preview.error">应用输入</button>
      <button class="btn" type="button" @click="replace(initial)">填入示例</button>
      <button class="btn" type="button" @click="emit('close')">取消</button>
    </div>
  </form>
</template>
<style scoped>
.net {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  font-size: 12px;
  background: var(--bg2);
  border-radius: 8px;
}
.scroll {
  display: grid;
  align-content: start;
  grid-template-columns: minmax(0, 1fr);
  flex: 1;
  min-height: 0;
  gap: 7px;

  overflow: auto;
  overscroll-behavior: contain;
  padding: 6px;
  font-size: 12px;
}
.net p {
  margin: 0;
}
.row,
.panels {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.panels {
  justify-content: space-evenly;
}
.vertices {
  flex: 1;
  min-width: 120px;
}
.net :is(input, textarea, select) {
  display: block;
  width: 100%;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg2);
  color: inherit;
  font-size: 16px;
  padding: 5px;
}
.net .weight {
  display: inline;
  width: 60px;
}
.btn {
  font-size: 12px;
  padding: 7px;
}
.net [aria-pressed='true'] {
  background: var(--primary);
  color: var(--on-primary);
}
.sketch {
  width: 250px;
  height: 165px;
  position: relative;
}
.dot {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--card);
  border: 1px solid var(--primary);
  padding: 0;
}
.grid {
  display: grid;
  grid-template-columns: repeat(calc(var(--n) + 1), 34px);
  align-items: center;
  text-align: center;
  gap: 2px;
}
.grid button {
  height: 31px;
  border-radius: 5px;
  background: var(--bg2);
  color: inherit;
  border: 1px solid var(--border);
  font-size: 13px;
  padding: 0;
}
.grid button.active {
  background: var(--primary-soft);
  color: var(--primary-deep);
}
.grid button:disabled {
  opacity: 0.45;
}
.net button:not(:disabled):hover {
  outline: 1px solid var(--primary);
}
.actions {
  flex: none;
  padding: 5px 7px;
  background: var(--card);
}
[role='alert'] {
  width: 100%;
  color: var(--danger, #da5151);
}
</style>
