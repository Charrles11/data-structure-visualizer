<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import { Link2 } from 'lucide-vue-next'
import { adjacencyList, createBfsSteps, parseBfsInput } from '../algorithms/bfs'
import type { BfsInput, BfsInputErrors, NeighborOrder } from '../algorithms/bfs'
import { bfsLinkQuery, hasBfsLink, readBfsLink } from '../algorithms/bfs-link'
import type { BfsPosition } from '../algorithms/bfs-link'
import { bfsPresets } from '../algorithms/bfs-presets'
import { bfsActionLabel, bfsMilestones, bfsPacing, bfsTimelineMarks } from '../algorithms/bfs-presentation'
import { useStepPlayback } from '../composables/useStepPlayback'
import { loadProgress } from '../progress/learningProgress'
import BfsQueueGraph from './BfsQueueGraph.vue'
import BfsPlayer from './BfsPlayer.vue'
import PracticeQuiz from './PracticeQuiz.vue'
import { bfsExerciseLocation, bfsFromPractice, buildAnswerRecord, commitBfsPosition, createAttemptId, getBfsQuizQuestion } from '../practice/bfsQuiz'
import { useAnswerStore } from '../practice/answerRecords'
import BfsCodePanel from './BfsCodePanel.vue'
import BfsOrderComparison from './BfsOrderComparison.vue'
import '../styles/bfs-workbench.css'

const props = defineProps<{
  returnTo: RouteLocationRaw
  reducedMotion: boolean
  systemReducedMotion: boolean
}>()
const emit = defineEmits<{ reduce: [enabled: boolean] }>()
const route = useRoute()
const router = useRouter()
const fromPractice = computed(() => bfsFromPractice(route.query))
const backLocation = computed<RouteLocationRaw>(() => fromPractice.value ? { name: 'practice' } : props.returnTo)
const firstPreset = bfsPresets[0]
const input = ref<BfsInput>({ ...firstPreset, order: 'asc' })
const presetId = ref<string>(firstPreset.id)
const steps = computed(() => createBfsSteps(input.value))
const question = computed(() => getBfsQuizQuestion(input.value, steps.value))
const practiceReturn = shallowRef<BfsPosition | null>(null)
const practicing = computed(() => practiceReturn.value !== null)
const answer = ref<string | null>(null)
const quizPanel = ref<InstanceType<typeof PracticeQuiz>>()
const practiceButton = ref<HTMLButtonElement>()
const limit = computed(() => practicing.value && answer.value === null ? question.value?.reach : undefined)
const reducedMotion = computed(() => props.reducedMotion)
const { cursor, step, previous, last, reach, playing, speed, motion, replaying, jump, preview, move, stop, toggle, replay, restore, onCommit } =
  useStepPlayback(steps, bfsPacing, reducedMotion, { limit })
const answerStore = useAnswerStore()
const attemptId = ref('')
let startedAt = 0
let loadingPosition = false
const linkError = ref(false)
const shareStatus = ref('')
const shareUrl = ref('')
const marks = computed(() => bfsTimelineMarks(steps.value))
const milestones = computed(() => bfsMilestones(steps.value).filter(({ index }) => index <= reach.value))
const canReplay = computed(() => bfsPacing(step.value).motion > 0)

let pendingReviewPath = ''
const isBfsRoute = () => route.name === 'workbench' && route.params.category === 'graph' && route.params.slug === 'bfs'

onCommit(({ index, reason }) => {
  if (loadingPosition || reason === 'restore' || !isBfsRoute()) return
  shareStatus.value = ''
  shareUrl.value = ''
  const saved = commitBfsPosition(
    { input: input.value, presetId: presetId.value || null, step: index },
    { practicing: practicing.value, fromPractice: fromPractice.value },
  )
  if (saved.kind === 'review') {
    const location = { query: saved.query }
    const path = router.resolve(location).fullPath
    if (path === route.fullPath) return
    pendingReviewPath = path
    void router.replace(location).finally(() => {
      if (pendingReviewPath === path) pendingReviewPath = ''
    })
  } else if (saved.kind === 'course' && (hasBfsLink(route.query) || route.query.practice === '1')) {
    void router.replace({ query: {} })
  }
})

function resetPrediction() {
  practiceReturn.value = null
  answer.value = null
}

function defaultPosition(): BfsPosition {
  return { input: { ...firstPreset, order: 'asc' }, presetId: firstPreset.id, step: 0 }
}

function restorePosition(position: BfsPosition) {
  loadingPosition = true
  try {
    stop()
    shareStatus.value = ''
    shareUrl.value = ''
    presetId.value = position.presetId ?? ''
    input.value = position.input
    restore(position.step)
  } finally {
    loadingPosition = false
  }
}

function loadPosition() {
  const linked = hasBfsLink(route.query)
  const shared = linked ? readBfsLink(route.query) : null
  const saved = linked || fromPractice.value ? null : loadProgress()
  const active = shared ?? (saved?.status === 'ok'
    ? { input: saved.input, presetId: saved.record.input.presetId, step: saved.record.step }
    : defaultPosition())
  const requestedPractice = route.query.practice === '1'

  resetPrediction()
  restorePosition(active)
  linkError.value = linked && !shared
  if (requestedPractice) void startPrediction(true)
}

async function startPrediction(useDefault = false) {
  if (practicing.value || (!question.value && !useDefault)) return
  stop()
  practiceReturn.value = { input: input.value, presetId: presetId.value || null, step: cursor.value }
  if (!question.value) restorePosition(defaultPosition())
  const active = question.value
  if (!active) {
    await closePrediction()
    return
  }
  answer.value = null
  attemptId.value = createAttemptId()
  startedAt = Date.now()
  jump(active.reach)
  await nextTick()
  await quizPanel.value?.focusPrompt()
}

async function closePrediction() {
  if (fromPractice.value) {
    await router.push(backLocation.value)
    return
  }
  const returnTo = practiceReturn.value
  resetPrediction()
  if (returnTo) restorePosition(returnTo)
  if (route.query.practice === '1') {
    await router.replace({ query: { ...route.query, practice: undefined } })
  }
  await nextTick()
  practiceButton.value?.focus()
}

function returnToCheckpoint() {
  if (question.value) jump(question.value.reach)
}

async function submitPrediction(node: string) {
  const active = question.value
  if (!practicing.value || !active || answer.value !== null || cursor.value !== active.reach || !active.options.includes(node)) return
  answer.value = node
  answerStore.add(buildAnswerRecord(active, node, { attemptId: attemptId.value, seconds: (Date.now() - startedAt) / 1000 }))
  jump(active.revealAt, true)
  await quizPanel.value?.focusFeedback()
}

async function replayAnswer() {
  if (!question.value || answer.value === null) return
  jump(question.value.revealAt)
  await nextTick()
  labGrid.value?.scrollIntoView({ block: 'start' })
  stepHeading.value?.focus({ preventScroll: true })
  replay()
}

async function copyStepLink() {
  const query = bfsLinkQuery({ input: input.value, presetId: presetId.value || null, step: cursor.value })
  const href = router.resolve({ name: 'workbench', params: { category: 'graph', slug: 'bfs' }, query }).href
  const url = new URL(href, window.location.href).href
  try {
    await navigator.clipboard.writeText(url)
    shareStatus.value = '已复制当前步骤链接。'
    shareUrl.value = ''
  } catch {
    shareStatus.value = '可手动复制以下链接。'
    shareUrl.value = url
  }
}

const editing = ref(false)

/* 窄屏「图 / 代码」分段：手机上图、队列、代码上下堆叠，
 * 滚到代码就看不见图，滚回图又看不见代码行。一次只显示一块，位置固定。
 * 播放控制（BfsPlayer）不受切换影响，两种状态都能单步。 */
const _mq = window.matchMedia('(max-width: 900px)')
const isNarrow = ref(_mq.matches)
const pane = ref<'graph' | 'code'>('graph')
const onMq = (e: MediaQueryListEvent) => {
  isNarrow.value = e.matches
  if (!e.matches) pane.value = 'graph'
}
_mq.addEventListener?.('change', onMq)
const inputButton = ref<HTMLButtonElement>()
const draftNodes = ref('')
const draftEdges = ref('')
const draftStart = ref('')
const nodesField = ref<HTMLInputElement>()
const edgesField = ref<HTMLInputElement>()
const startField = ref<HTMLInputElement>()
const errors = ref<BfsInputErrors>({})
const adjacency = computed(() => adjacencyList(input.value))
const previousQueue = computed(() => previous.value.snapshot.queue)
const labGrid = ref<HTMLDivElement>()
const stepHeading = ref<HTMLHeadingElement>()
const actionLabel = computed(() => bfsActionLabel(step.value.action))
const queueDiff = computed(() => {
  const after = step.value.snapshot.queue
  if (previousQueue.value.join(',') === after.join(',')) return ''
  return `[${previousQueue.value.join(', ')}] → [${after.join(', ')}]`
})
const showGraph = computed(() => !isNarrow.value || pane.value === 'graph')
watch(reducedMotion, stop, { flush: 'sync' })

async function jumpFromList(index: number) {
  jump(index)
  await nextTick()
  labGrid.value?.scrollIntoView({ block: 'start' })
  stepHeading.value?.focus({ preventScroll: true })
}

function loadPreset(event: Event) {
  const id = (event.target as HTMLSelectElement).value
  const preset = bfsPresets.find((item) => item.id === id)
  if (!preset) return
  resetPrediction()
  presetId.value = preset.id
  input.value = { ...preset, order: input.value.order }
  editing.value = false
}

function updateOrder(event: Event) {
  resetPrediction()
  input.value = { ...input.value, order: (event.target as HTMLSelectElement).value as NeighborOrder }
}

async function openEditor() {
  if (editing.value) {
    closeEditor()
    return
  }
  stop()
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
  resetPrediction()
  presetId.value = ''
  input.value = result.input
  await closeEditor()
}

loadPosition()
watch(() => route.query, (query, previousQuery) => {
  if (!isBfsRoute() || route.fullPath === pendingReviewPath) return
  const leftPractice = bfsFromPractice(previousQuery) && !bfsFromPractice(query)
  if (hasBfsLink(query) || query.practice === '1' || leftPractice) loadPosition()
})

onMounted(() => {
  window.addEventListener('pagehide', stop)
})
onUnmounted(() => {
  window.removeEventListener('pagehide', stop)
  _mq.removeEventListener?.('change', onMq)
})
</script>

<template>
  <div class="bfs-lab">
    <div class="lab-scroll">
      <div class="lab-heading">
        <div>
          <RouterLink class="back-link" :to="backLocation">{{ fromPractice ? '返回练习' : '返回目录' }}</RouterLink>
          <h1>广度优先搜索 <span>BFS</span></h1>
          <p>观察无向无权图的遍历顺序、最短边数和父节点。</p>
        </div>
        <div class="lab-inputs">
          <label><span class="lab-input-label">示例图</span>
            <select :value="presetId" @change="loadPreset">
              <option v-if="!presetId" value="" disabled>自定义图</option>
              <option v-for="preset in bfsPresets" :key="preset.id" :value="preset.id">{{ preset.title }}</option>
            </select>
          </label>
          <label><span class="lab-input-label">邻居顺序</span>
            <select :value="input.order" @change="updateOrder">
              <option value="asc">标签升序</option>
              <option value="desc">标签降序</option>
            </select>
          </label>
          <button ref="inputButton" type="button" :aria-expanded="editing" aria-controls="bfs-input" @click="openEditor">自定义输入</button>
        </div>
      </div>

      <div class="lab-actions">
        <div v-if="isNarrow" class="bfs-seg" role="group" aria-label="切换图与代码">
          <button type="button" :class="{ 'is-on': pane === 'graph' }" :aria-pressed="pane === 'graph'" @click="pane = 'graph'">图与队列</button>
          <button type="button" :class="{ 'is-on': pane === 'code' }" :aria-pressed="pane === 'code'" @click="pane = 'code'">代码</button>
        </div>
        <button v-if="!practicing" ref="practiceButton" type="button" class="lab-predict" :disabled="!question" @click="startPrediction()">预测下一步</button>
        <button type="button" class="lab-share" aria-label="复制当前步骤链接" title="复制当前步骤链接" @click="copyStepLink">
          <Link2 :size="17" aria-hidden="true" />
          <span>复制当前步骤链接</span>
        </button>
        <span v-if="!question" class="lab-action-feedback">此图的起点处理完毕后，队列至少有两个节点才可预测。</span>
        <span v-if="shareStatus" class="lab-action-feedback" role="status">{{ shareStatus }}</span>
        <input v-if="shareUrl" class="lab-share-url" :value="shareUrl" aria-label="当前步骤链接" readonly @focus="($event.target as HTMLInputElement).select()" />
      </div>
      <p v-if="linkError" role="status">此步骤链接无效，已打开默认示例。</p>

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

      <div ref="labGrid" class="lab-grid" :class="isNarrow ? `is-pane-${pane}` : ''">
        <BfsQueueGraph :input="input" :step="step" :diamond="presetId === 'diamond'" :motion="motion"
          :reduced-motion="reducedMotion" :visible="showGraph">
          <p v-if="queueDiff || replaying" class="queue-diff">
            <span v-if="replaying">重看本步 · </span>{{ actionLabel }}
            <span v-if="queueDiff" class="mono">{{ queueDiff }}</span>
          </p>
        </BfsQueueGraph>

        <section class="panel explanation" aria-labelledby="step-title">
          <p class="eyebrow">本步变化</p>
          <div :aria-live="playing ? 'off' : 'polite'" aria-atomic="true">
            <h2 id="step-title" ref="stepHeading" tabindex="-1" aria-describedby="step-explanation">{{ actionLabel }}</h2>
          </div>
          <BfsCodePanel :anchors="step.codeAnchors" :input="input" :force-open="isNarrow && pane === 'code'" @inspect="stop">
            <p id="step-explanation" class="step-explanation">{{ step.explanation }}</p>
            <p v-if="!showGraph && (queueDiff || replaying)" class="queue-diff">
              <span v-if="replaying">重看本步 · </span><span v-if="queueDiff" class="mono">{{ queueDiff }}</span>
            </p>
          </BfsCodePanel>
        </section>
        <PracticeQuiz v-if="practicing && question" :key="attemptId" ref="quizPanel" :question="question"
          title="预测下一步出队" next-label="换图再做一题"
          :next-to="bfsExerciseLocation(presetId === 'transfer' ? 'diamond' : 'transfer', fromPractice)"
          :incorrect-feedback="`你选了 ${answer}，这一步是 ${question.answer} 出队`"
          :answer="answer" :at-checkpoint="cursor === question.reach"
          @submit="submitPrediction" @checkpoint="returnToCheckpoint" @replay="replayAnswer" @close="closePrediction" />
      </div>

      <div class="lab-details">
        <details class="panel">
          <summary>关键步骤（{{ milestones.length }}）</summary>
          <ul class="milestones">
            <li v-for="mark in milestones" :key="mark.index">
              <button type="button" :aria-current="cursor === mark.index ? 'step' : undefined" @click="jumpFromList(mark.index)">
                <span class="mono">{{ mark.index }}</span> {{ mark.label }}
              </button>
            </li>
          </ul>
        </details>
        <BfsOrderComparison v-if="limit === undefined" :input="input" @inspect="stop" />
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
      </div>
    </div>

    <BfsPlayer :cursor="cursor" :last="last" :reach="reach" :action="actionLabel" :playing="playing" :can-replay="canReplay"
      :reduced-motion="reducedMotion" :system-reduced-motion="systemReducedMotion" :marks="marks" :milestones="milestones"
      v-model:speed="speed" @jump="jump" @preview="preview" @move="move" @toggle="toggle"
      @replay="replay" @reduce="emit('reduce', $event)" />
  </div>
</template>
