<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import cppSource from '../../examples/bfs.cpp?raw'
import { adjacencyList, createBfsSteps, parseBfsInput } from '../algorithms/bfs'
import type { BfsInput, BfsInputErrors, NeighborOrder } from '../algorithms/bfs'
import { bfsPresets } from '../algorithms/bfs-presets'
import BfsGraph from './BfsGraph.vue'

const code = [
  { anchor: 'init', text: '创建队列、距离表和父节点表' },
  { anchor: 'enqueue', text: '标记起点，距离设为 0，然后入队' },
  { anchor: 'dequeue', text: '  u = 队首出队' },
  { anchor: 'check', text: '  依次检查 u 的邻居 v' },
  { anchor: 'skip', text: '    若 v 已发现，跳过' },
  { anchor: 'discover', text: '    记录 v 的距离和父节点，v 入队' },
  { anchor: 'processed', text: '  标记 u 处理完成，继续直到队列为空' },
  { anchor: 'finish', text: '返回遍历结果' },
]

const firstPreset = bfsPresets[0]
const input = ref<BfsInput>({ ...firstPreset, order: 'asc' })
const presetId = ref<string>(firstPreset.id)
const steps = computed(() => createBfsSteps(input.value))
const cursor = ref(0)
const step = computed(() => steps.value[cursor.value])
const last = computed(() => steps.value.length - 1)
const playing = ref(false)
const speed = ref(1)
let timer: number | undefined

const editing = ref(false)
const inputButton = ref<HTMLButtonElement>()
const draftNodes = ref('')
const draftEdges = ref('')
const draftStart = ref('')
const nodesField = ref<HTMLInputElement>()
const edgesField = ref<HTMLInputElement>()
const startField = ref<HTMLInputElement>()
const errors = ref<BfsInputErrors>({})
const copyStatus = ref('')
const codeLine = computed(() => code.find((line) => step.value.codeAnchors.includes('bfs.' + line.anchor)))
const adjacency = computed(() => adjacencyList(input.value))
const previousQueue = computed(() => steps.value[Math.max(0, cursor.value - 1)].snapshot.queue)
const actionLabel = computed(() => {
  const action = step.value.action
  switch (action.kind) {
    case 'init': return '初始状态'
    case 'enqueue':
    case 'discover': return `${action.node} 入队`
    case 'dequeue': return `${action.node} 出队`
    case 'check': return `检查 ${action.from}–${action.node}`
    case 'skip': return `跳过 ${action.node}`
    case 'processed': return `${action.node} 处理完成`
    case 'finish': return '遍历完成'
  }
})

function pause() {
  playing.value = false
  window.clearTimeout(timer)
}

function jump(index: number) {
  pause()
  cursor.value = Math.min(Math.max(index, 0), last.value)
}

function tick() {
  if (!playing.value) return
  cursor.value += 1
  if (cursor.value === last.value) pause()
  else timer = window.setTimeout(tick, 850 / speed.value)
}

function togglePlayback() {
  if (playing.value) {
    pause()
    return
  }
  if (cursor.value === last.value) cursor.value = 0
  playing.value = true
  tick()
}

function loadPreset(event: Event) {
  const id = (event.target as HTMLSelectElement).value
  const preset = bfsPresets.find((item) => item.id === id)
  if (!preset) return
  jump(0)
  presetId.value = preset.id
  input.value = { ...preset, order: input.value.order }
  editing.value = false
}

function updateOrder(event: Event) {
  jump(0)
  input.value = { ...input.value, order: (event.target as HTMLSelectElement).value as NeighborOrder }
}

async function openEditor() {
  if (editing.value) {
    closeEditor()
    return
  }
  pause()
  draftNodes.value = input.value.nodes.join(' ')
  draftEdges.value = input.value.edges.map((edge) => edge.join('-')).join(', ')
  draftStart.value = input.value.start
  errors.value = {}
  editing.value = true
  await nextTick()
  nodesField.value?.focus()
}

async function closeEditor() {
  editing.value = false
  await nextTick()
  inputButton.value?.focus()
}

async function submitInput() {
  const result = parseBfsInput({ nodes: draftNodes.value, edges: draftEdges.value, start: draftStart.value }, input.value.order)
  if ('errors' in result) {
    errors.value = result.errors
    await nextTick()
    const field = result.errors.nodes ? nodesField : result.errors.edges ? edgesField : startField
    field.value?.focus()
    return
  }
  jump(0)
  presetId.value = ''
  input.value = result.input
  await closeEditor()
}

function useShortcuts(event: KeyboardEvent) {
  if (event.target !== event.currentTarget || event.altKey || event.metaKey || event.ctrlKey) return
  if (event.key === ' ') togglePlayback()
  else if (event.key === 'ArrowLeft') jump(cursor.value - 1)
  else if (event.key === 'ArrowRight') jump(cursor.value + 1)
  else return
  event.preventDefault()
}

function pauseWhenHidden() {
  if (document.hidden) pause()
}

async function copyCpp() {
  try {
    await navigator.clipboard.writeText(cppSource)
    copyStatus.value = '已复制 C++17 示例。'
  } catch {
    copyStatus.value = '复制失败，可以选中下方代码手动复制。'
  }
}

onMounted(() => document.addEventListener('visibilitychange', pauseWhenHidden))
onUnmounted(() => {
  pause()
  document.removeEventListener('visibilitychange', pauseWhenHidden)
})
</script>

<template>
  <div class="lab-heading">
    <div>
      <RouterLink class="back-link" :to="{ name: 'home' }">学习地图</RouterLink>
      <h1>广度优先搜索 <span>BFS</span></h1>
      <p>观察无向无权图的遍历顺序、最短边数和父节点。</p>
    </div>
    <div class="lab-inputs">
      <label>示例图
        <select :value="presetId" @change="loadPreset">
          <option v-if="!presetId" value="" disabled>自定义图</option>
          <option v-for="preset in bfsPresets" :key="preset.id" :value="preset.id">{{ preset.title }}</option>
        </select>
      </label>
      <label>邻居顺序
        <select :value="input.order" @change="updateOrder">
          <option value="asc">标签升序</option>
          <option value="desc">标签降序</option>
        </select>
      </label>
      <button ref="inputButton" type="button" :aria-expanded="editing" aria-controls="bfs-input" @click="openEditor">自定义输入</button>
    </div>
  </div>

  <form v-if="editing" id="bfs-input" class="panel input-panel" @submit.prevent="submitInput" @keydown.esc.prevent="closeEditor">
    <h2>编辑图</h2>
    <div class="input-grid">
      <label>节点
        <input ref="nodesField" v-model="draftNodes" :aria-invalid="!!errors.nodes" :aria-describedby="errors.nodes ? 'error-nodes' : undefined" placeholder="A B C D" />
        <small v-if="errors.nodes" id="error-nodes" class="error">{{ errors.nodes }}</small>
      </label>
      <label>无向边
        <input ref="edgesField" v-model="draftEdges" :aria-invalid="!!errors.edges" :aria-describedby="errors.edges ? 'error-edges' : undefined" placeholder="A-B, A-C" />
        <small v-if="errors.edges" id="error-edges" class="error">{{ errors.edges }}</small>
      </label>
      <label>起点
        <input ref="startField" v-model="draftStart" :aria-invalid="!!errors.start" :aria-describedby="errors.start ? 'error-start' : undefined" placeholder="A" />
        <small v-if="errors.start" id="error-start" class="error">{{ errors.start }}</small>
      </label>
    </div>
    <p>用空格或逗号分隔节点和边。边可以留空，节点名区分大小写。</p>
    <div class="form-buttons"><button type="submit" class="primary">应用输入</button><button type="button" @click="closeEditor">取消</button></div>
  </form>

  <div class="lab-grid">
    <section class="panel graph-panel" aria-labelledby="graph-title">
      <div class="panel-heading">
        <h2 id="graph-title">图与队列</h2>
        <span class="start-label">起点 <b>{{ input.start }}</b></span>
      </div>
      <div class="legend" aria-hidden="true">
        <span><i class="legend-dot unseen"></i>未发现</span><span><i class="legend-dot queued"></i>已入队</span>
        <span><i class="legend-dot current"></i>处理中</span><span><i class="legend-dot processed"></i>已处理</span>
      </div>
      <div class="graph-surface">
        <BfsGraph :input="input" :step="step" :diamond="presetId === 'diamond'" />
      </div>
      <div class="queue-line">
        <strong>队列</strong>
        <span v-if="step.snapshot.queue.length === 0" class="empty-chip">空队列</span>
        <template v-else>
          <span class="queue-label">队首</span>
          <TransitionGroup class="queue-items" tag="ol" name="queue" aria-label="从队首到队尾">
            <li v-for="node in step.snapshot.queue" :key="node" class="queue-chip">{{ node }}</li>
          </TransitionGroup>
          <span class="queue-label">队尾</span>
        </template>
      </div>
    </section>

    <section class="panel explanation" aria-labelledby="step-title">
      <p class="eyebrow">本步变化</p>
      <div :aria-live="playing ? 'off' : 'polite'" aria-atomic="true">
        <h2 id="step-title">{{ actionLabel }}</h2>
        <p>{{ step.explanation }}</p>
      </div>
      <div v-if="previousQueue.join(' ') !== step.snapshot.queue.join(' ')" class="queue-diff mono">
        [{{ previousQueue.join(', ') }}] → [{{ step.snapshot.queue.join(', ') }}]
      </div>
      <div v-if="codeLine" class="current-code mono">{{ codeLine.text.trim() }}</div>
      <ol class="code-list mono" aria-label="BFS 伪代码">
        <li v-for="line in code" :key="line.anchor" :aria-current="line === codeLine ? 'step' : undefined">
          <code>{{ line.text }}</code>
        </li>
      </ol>
    </section>
  </div>

  <section class="panel player" tabindex="0" aria-label="播放控制，聚焦此区域后可使用空格和方向键" @keydown="useShortcuts">
    <div class="timeline">
      <label for="step-cursor">进度</label>
      <input id="step-cursor" type="range" min="0" :max="last" :value="cursor" @input="jump(Number(($event.target as HTMLInputElement).value))" />
      <output for="step-cursor" class="mono">{{ cursor }} / {{ last }}</output>
    </div>
    <div class="player-controls">
      <button type="button" :disabled="cursor === 0" @click="jump(cursor - 1)">上一步</button>
      <button type="button" class="primary play-button" @click="togglePlayback">{{ playing ? '暂停' : cursor === last ? '重播' : '播放' }}</button>
      <button type="button" :disabled="cursor === last" @click="jump(cursor + 1)">下一步</button>
      <label class="speed">倍速
        <select v-model.number="speed" aria-label="播放速度">
          <option :value="0.5">0.5×</option><option :value="1">1×</option><option :value="1.5">1.5×</option><option :value="2">2×</option>
        </select>
      </label>
    </div>
  </section>

  <div class="lab-details">
    <details class="panel">
      <summary>节点状态与邻接顺序</summary>
      <table>
        <thead><tr><th scope="col">节点</th><th scope="col">状态</th><th scope="col">距离</th><th scope="col">父节点</th><th scope="col">邻居</th></tr></thead>
        <tbody>
          <tr v-for="node in input.nodes" :key="node">
            <th scope="row">{{ node }}</th>
            <td>{{ step.snapshot.current === node ? '处理中' : step.snapshot.processed.includes(node) ? '已处理' : step.snapshot.queue.includes(node) ? '已入队' : step.action.kind === 'finish' ? '不可达' : '未发现' }}</td>
            <td>{{ step.snapshot.distance.get(node) ?? '—' }}</td><td>{{ step.snapshot.parent.get(node) ?? '—' }}</td>
            <td>{{ adjacency.get(node)?.join('、') || '无' }}</td>
          </tr>
        </tbody>
      </table>
    </details>
    <details class="panel">
      <summary>关键步骤</summary>
      <ul class="milestones">
        <li v-for="(item, index) in steps" :key="index" v-show="item.milestone">
          <button v-if="item.milestone" type="button" @click="jump(index)"><span class="mono">{{ index }}</span> {{ item.milestone.label }}</button>
        </li>
      </ul>
    </details>
    <details class="panel cpp">
      <summary>C++17 对照代码</summary>
      <p>对应同一套 BFS 步骤，可复制后在本地编译。</p>
      <button type="button" @click="copyCpp">复制 C++17</button>
      <p v-if="copyStatus" role="status">{{ copyStatus }}</p>
      <pre><code>{{ cppSource }}</code></pre>
    </details>
  </div>
</template>
