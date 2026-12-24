<script setup>
import { computed, ref, nextTick } from 'vue'
import { usePlayerStore } from '@/stores/player'
import { appliedGraphs, graphDraft, parseGraphDraft, rememberGraph } from '@/algorithms/graph-draft'
import BfsDraft from './BfsDraft.vue'
const props = defineProps({ meta: { type: Object, required: true } })
const emit = defineEmits(['close'])
const player = usePlayerStore()
const matrix = props.meta.canvas === 'sparse'
const fields = ['节点', '无向边', '起点']
const draft = ref(player.values.map(String))
const root = ref(null)
const revision = ref(0)
const invalid = ref(-1)
const error = ref('')
const valid = (s) => /^[+-]?\d+$/.test(s.trim()) && Math.abs(Number(s)) <= 999
const triples = computed(() =>
  draft.value.flatMap((s, k) =>
    valid(s) && Number(s)
      ? ['(' + (Math.floor(k / 5) + 1) + ',' + ((k % 5) + 1) + ',' + Number(s) + ')']
      : [],
  ),
)
function reset(data) {
  revision.value++
  draft.value = data.map(String)
  invalid.value = -1
  error.value = ''
}
function cancel() {
  reset(player.values)
  emit('close')
}
function importBfs() {
  const g = graphDraft(appliedGraphs.value.bfs)
  reset([g.nodes, g.edges, g.start, g.order, draft.value[4]])
}
async function fail(i, message) {
  invalid.value = i
  error.value = message
  await nextTick()
  root.value.querySelector('[aria-invalid=true]')?.focus()
}
function apply() {
  const data = [...draft.value]
  let graph
  if (matrix) {
    const i = data.findIndex((s) => !valid(s))
    if (i >= 0)
      return fail(
        i,
        '第 ' + (Math.floor(i / 5) + 1) + ' 行第 ' + ((i % 5) + 1) + ' 列需要 −999 至 999 的整数。',
      )
  } else {
    const [nodes, edges, start, order] = data
    const result = parseGraphDraft({ nodes, edges, start, order })
    if (result.errors) {
      const i = ['nodes', 'edges', 'start'].findIndex((key) => result.errors[key])
      return fail(i, Object.values(result.errors)[0])
    }
    graph = result.input
  }
  const values = matrix ? data.map(Number) : data
  if (!player.load(player.algoKey, values)) return fail(0, '无法生成演示，请检查输入。')
  if (graph) rememberGraph('dfs', graph)
  reset(values)
  emit('close')
}
</script>
<template>
  <form
    ref="root"
    class="canvas-draft"
    @submit.prevent="apply"
    @input="invalid = -1"
    @focusin="player.pause()"
  >
    <template v-if="matrix">
      <div class="matrix-edit">
        <div class="grid">
          <input
            v-for="(_, i) in draft"
            :key="i"
            v-model="draft[i]"
            :class="{ lit: valid(draft[i]) && Number(draft[i]) }"
            :aria-label="'第 ' + (Math.floor(i / 5) + 1) + ' 行第 ' + ((i % 5) + 1) + ' 列'"
            :aria-invalid="invalid === i"
            @focus="$event.target.select()"
          />
        </div>
        <div>
          <b>三元组 · {{ triples.length }}</b>
          <p>点格改值，填 0 删除。范围 −999 至 999。</p>
          <output>{{ triples.join(' ') || '空表' }}</output>
        </div>
      </div>
    </template>
    <template v-else>
      <div class="fields">
        <label v-for="(name, i) in fields" :key="name"
          >{{ name
          }}<input
            v-model="draft[i]"
            :aria-invalid="invalid === i"
            :placeholder="['A B C', 'A-B, A-C', 'A'][i]"
            autocapitalize="off"
            spellcheck="false"
        /></label>
        <label
          >邻接顺序<select aria-label="邻接顺序" v-model="draft[3]">
            <option value="asc">升序</option>
            <option value="desc">降序</option>
          </select></label
        >
        <label
          >遍历范围<select aria-label="遍历范围" v-model="draft[4]">
            <option value="reachable">起点可达</option>
            <option value="all">遍历全图</option>
          </select></label
        >
      </div>
    </template>
    <div class="buttons">
      <button class="btn btn--primary" type="submit">应用输入</button>
      <button v-if="matrix" type="button" class="btn" @click="reset(Array(20).fill(0))">
        全部置零
      </button>
      <button v-else-if="appliedGraphs.bfs" type="button" class="btn" @click="importBfs">
        载入 BFS 图
      </button>
      <button type="button" class="btn" @click="reset(meta.def)">填入示例</button>
      <button type="button" class="btn" @click="cancel">取消</button>
    </div>
    <p v-if="invalid >= 0" role="alert">{{ error }}</p>
    <BfsDraft
      :key="revision"
      v-if="!matrix"
      v-model:nodes="draft[0]"
      v-model:edges="draft[1]"
      v-model:start="draft[2]"
      @update:nodes="invalid = -1"
    />
  </form>
</template>
<style scoped>
.canvas-draft {
  flex: none;
  min-width: 0;
  max-height: 49dvh;
  overscroll-behavior: contain;
  overflow: auto;
  background: var(--bg1);
  border-top: 1px solid var(--border);
  padding: 10px 12px;
  color: var(--text1);
  font-size: 13px;
}
.matrix-edit {
  display: grid;
  grid-template-columns: minmax(236px, 1fr) 1fr;
  gap: 12px;
  align-items: center;
}
.grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 4px;
}
.grid input {
  text-align: center;
  font-family: var(--font-mono);
  padding: 0;
}
.fields,
.buttons {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: wrap;
}
.buttons {
  margin-top: 8px;
  position: sticky;
  top: -10px;
  z-index: 1;
  background: var(--bg1);
  padding: 3px 0;
}
.fields label {
  display: grid;
  min-width: 0;
  flex: 1 1 88px;
}
.fields label:nth-child(2) {
  flex-basis: 150px;
}
input,
select {
  width: 100%;
  min-width: 0;
  height: 32px;
  padding: 0 5px;
  background: var(--bg2);
  border: 1px solid var(--border);
  border-radius: 5px;
  color: var(--text1);
}
input.lit {
  color: var(--primary);
  font-weight: bold;
}
input:focus {
  outline: 2px solid var(--primary);
}
input[aria-invalid='true'] {
  border-color: var(--error);
}
[role='alert'] {
  color: var(--error);
  position: sticky;
  bottom: 0;
  background: var(--bg1);
}
p {
  margin: 4px 0;
}
output {
  font-family: var(--font-mono);
  display: block;
  max-height: 92px;
  overflow: auto;
}
.canvas-draft :deep(button) {
  font-size: 13px;
  min-height: 32px;
  padding: 4px 7px;
}
.canvas-draft :deep(.actions button) {
  background: var(--bg2);
  border: 1px solid var(--border);
  border-radius: 5px;
}
.canvas-draft :deep(.actions button:disabled) {
  opacity: 0.45;
}
@media (max-width: 700px) {
  .matrix-edit {
    grid-template-columns: 1fr;
    gap: 4px;
  }
  .fields label:nth-child(2) {
    flex-basis: 108px;
  }
  output {
    white-space: nowrap;
  }
  .matrix-edit > div {
    min-width: 0;
  }
  .canvas-draft :deep(button) {
    font-size: 12px;
  }
}
</style>
