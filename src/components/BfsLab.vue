<script setup lang="ts">
import { usePlayerStore } from '@/stores/player'
import LessonIntro from './LessonIntro.vue'
import { appStorage } from '../lib/appStorage.js'
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import WorkbenchFullscreen from './WorkbenchFullscreen.vue'
import ActionButton from './ActionButton.vue'
import { Link2 } from 'lucide-vue-next'
import { nextMatch } from '../workbench/inspection'
import {
  appliedGraphs,
  graphDraft,
  parseGraphDraft,
  rememberGraph,
} from '../algorithms/graph-draft'
import { adjacencyList, createBfsSteps } from '../algorithms/bfs'
import type { BfsInput, BfsInputErrors, NeighborOrder, BfsStep } from '../algorithms/bfs'
import { bfsLinkQuery, hasBfsLink, readBfsLink } from '../algorithms/bfs-link'
import type { BfsPosition } from '../algorithms/bfs-link'
import { nodeEvents } from '../algorithms/bfs-trace'
import { bfsPresets } from '../algorithms/bfs-presets'
import {
  bfsActionLabel,
  bfsMilestones,
  bfsPacing,
  bfsTimelineMarks,
} from '../algorithms/bfs-presentation'
import { useLessonRecord, useStudyTime } from '../composables/useStudyTime.js'
import { findAlgorithm } from '../data/algorithms.js'
import { useStepPlayback } from '../composables/useStepPlayback'
import { loadProgress } from '../progress/learningProgress'
import StepReason from '@/components/StepReason.vue'
import LessonSummary from './LessonSummary.vue'
import BfsNodeState from './BfsNodeState.vue'
import BfsQueueGraph from './BfsQueueGraph.vue'
import BfsDraft from './BfsDraft.vue'
import BfsTrace from './BfsTrace.vue'
import BfsPlayer from './BfsPlayer.vue'
import PracticeQuiz from './PracticeQuiz.vue'
import {
  bfsExerciseLocation,
  bfsFromPractice,
  buildAnswerRecord,
  commitBfsPosition,
  createAttemptId,
  getBfsQuizQuestion,
} from '../practice/bfsQuiz'
import { predictQueue } from '../practice/prediction'
import { useAnswerStore } from '../practice/answerRecords'
import BfsCodePanel from './BfsCodePanel.vue'
import BfsOrderComparison from './BfsOrderComparison.vue'
import '../styles/bfs-workbench.css'

const bfsLesson = findAlgorithm('graph', 'bfs')
const props = defineProps<{
  returnTo: RouteLocationRaw
  catalogRetry: boolean
  reducedMotion: boolean
  systemReducedMotion: boolean
}>()
const emit = defineEmits<{ reduce: [enabled: boolean] }>()
const route = useRoute()
const router = useRouter()
const fromPractice = computed(() => bfsFromPractice(route.query))
const backLocation = computed<RouteLocationRaw>(() =>
  fromPractice.value && !props.catalogRetry ? { name: 'practice' } : props.returnTo,
)
const firstPreset = bfsPresets[0]
const input = ref<BfsInput>({ ...firstPreset, order: 'asc' })
const presetId = ref<string>(firstPreset.id)
const steps = computed(() => createBfsSteps(input.value))
const question = computed(() => getBfsQuizQuestion(input.value, steps.value))
const practiceReturn = shallowRef<BfsPosition | null>(null)
const practicing = computed(() => practiceReturn.value !== null)
type TrailOrigin = BfsPosition & {
  pane: 'graph' | 'state' | 'code'
  trigger: Element | null
  scrollTop: number
}
const trail = shallowRef<TrailOrigin | null>(null)
const tracked = ref('')
const choice = ref('')
const answer = ref<string | null>(null)
const quizPanel = ref<InstanceType<typeof PracticeQuiz>>()
const practiceButton = ref<HTMLButtonElement>()
const limit = computed(() =>
  practicing.value && answer.value === null ? question.value?.reach : undefined,
)
const reducedMotion = computed(() => props.reducedMotion)
const {
  cursor,
  step: committedStep,
  last,
  reach,
  playing,
  speed,
  motion,
  replaying,
  jump,
  move,
  stop,
  resume,
  toggle,
  replay,
  restore,
  onCommit,
} = useStepPlayback(steps, bfsPacing, reducedMotion, { limit })
const sharedPlayer = usePlayerStore()
speed.value = sharedPlayer.speed
watch(speed, (rate) => sharedPlayer.chooseSpeed(rate))
const contextIndex = ref<number | null>(null)
const previewIndex = ref<number | null>(null)
const displayCursor = computed(() => previewIndex.value ?? contextIndex.value ?? cursor.value)
const step = computed(() => steps.value[displayCursor.value])
const previous = computed(() => steps.value[Math.max(0, displayCursor.value - 1)])
const contextMotion = computed(() => {
  const n = contextIndex.value
  if (n === null) return motion.value
  if (reducedMotion.value || n === 0 || n < cursor.value) return null
  const duration = bfsPacing(step.value).motion
  return duration > 0 ? { from: previous.value, to: step.value, duration, run: n } : null
})
watch([cursor, steps, limit], () => {
  previewIndex.value = null
})
function commitJump(index: number) {
  previewIndex.value = null
  jump(index)
}
const answerStore = useAnswerStore()
const attemptId = ref('')
const attemptSeconds = useStudyTime(() => attemptId.value)
let loadingPosition = false
const linkError = ref(false)
const shareStatus = ref('')
const shareUrl = ref('')
const allowedSteps = computed(() => steps.value.slice(0, reach.value + 1))
const marks = computed(() => bfsTimelineMarks(allowedSteps.value))
const anchors = computed(() => [...new Set(allowedSteps.value.flatMap((s) => s.codeAnchors))])
function visitAnchor(anchor: string) {
  const i = nextMatch(allowedSteps.value, cursor.value, (s: BfsStep) =>
    s.codeAnchors.includes(anchor),
  )
  if (i >= 0) jump(i)
}
function previewLabel(index: number) {
  const current = allowedSteps.value[index]
  if (!current) return ''
  const before = allowedSteps.value[index - 1]?.snapshot.queue ?? []
  const queue = current.snapshot.queue
  return (
    bfsActionLabel(current.action) +
    ' · 队列 [' +
    before.join(', ') +
    ']' +
    (before.join() === queue.join() ? '' : ' → [' + queue.join(', ') + ']')
  )
}
const milestones = computed(() =>
  bfsMilestones(steps.value).filter(({ index }) => index <= reach.value),
)
const reviewStep = computed(
  () =>
    milestones.value.find((m) => m.action.kind === 'discover') ??
    milestones.value.find((m) => m.action.kind === 'enqueue'),
)
async function reviewKeyStep() {
  if (!summary.value || !reviewStep.value) return
  pane.value = 'graph'
  await jumpFromList(reviewStep.value.index)
  if (isNarrow.value) graphPaneButton.value?.focus({ preventScroll: true })
}
const canReplay = computed(() => bfsPacing(step.value).motion > 0)

let pendingReviewPath = ''
const isBfsRoute = () =>
  route.name === 'workbench' && route.params.category === 'graph' && route.params.slug === 'bfs'

const completedInput = shallowRef<BfsInput | null>(null)
const summary = computed(() => {
  if (
    completedInput.value !== input.value ||
    cursor.value !== last.value ||
    practicing.value ||
    trail.value ||
    editing.value ||
    fromPractice.value
  )
    return null
  const { distance, processed } = committedStep.value.snapshot
  const missing = input.value.nodes.length - distance.size
  return {
    outcome:
      '处理 ' + processed.length + ' 个节点，最远距离 ' + Math.max(...distance.values()) + ' 条边',
    reason:
      '从 ' +
      input.value.start +
      ' 出发，' +
      distance.size +
      ' 个节点各入队一次。' +
      (missing ? missing + ' 个节点不可达。' : '') +
      '队列让节点按层出队，首次发现时记下父节点，就能沿父节点回溯最短路径。',
  }
})
const recordLesson = useLessonRecord(
  () =>
    isBfsRoute() && !practicing.value && !fromPractice.value && !trail.value ? input.value : null,
  (current: BfsInput) => {
    completedInput.value = current
  },
)

onCommit(({ index, reason }) => {
  if (trail.value || loadingPosition || reason === 'restore' || !isBfsRoute()) return
  shareStatus.value = ''
  shareUrl.value = ''
  if (index === last.value && (reason === 'step' || reason === 'finish')) {
    const { start, order, nodes, edges } = input.value
    recordLesson(
      bfsLesson,
      `从 ${start} 出发 · ${order === 'asc' ? '升序' : '降序'} · ${nodes.join(',')} · ${edges.map((edge) => edge.join('-')).join(',')}`,
    )
  }
  const saved = commitBfsPosition(
    { input: input.value, presetId: presetId.value || null, step: index },
    { practicing: practicing.value, fromPractice: fromPractice.value },
    appStorage,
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
  trail.value = null
  tracked.value = ''
  choice.value = ''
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
  const saved = linked || fromPractice.value ? null : loadProgress(appStorage)
  const active =
    shared ??
    (saved?.status === 'ok'
      ? { input: saved.input, presetId: saved.record.input.presetId, step: saved.record.step }
      : defaultPosition())
  const requestedPractice = route.query.practice === '1'

  resetPrediction()
  restorePosition(active)
  linkError.value = linked && !shared
  if (requestedPractice) startPrediction(true)
}

function startPrediction(useDefault = false) {
  if (trail.value || practicing.value || (!question.value && !useDefault)) return
  stop()
  practiceReturn.value = {
    input: input.value,
    presetId: presetId.value || null,
    step: cursor.value,
  }
  if (!question.value) restorePosition(defaultPosition())
  openQuestion()
}

function openQuestion() {
  const active = question.value
  if (!active) {
    void closePrediction()
    return
  }
  choice.value = ''
  answer.value = null
  attemptId.value = createAttemptId()
  jump(active.reach)
}

const nextPresetId = computed(() => (presetId.value === 'transfer' ? 'diamond' : 'transfer'))

function switchPracticeGraph() {
  if (!practiceReturn.value || answer.value === null) return
  const preset = bfsPresets.find(({ id }) => id === nextPresetId.value)
  if (!preset) return
  // All in-lesson questions share the position captured before the first question.
  restorePosition({ input: { ...preset, order: 'asc' }, presetId: preset.id, step: 0 })
  openQuestion()
}

async function continueFromAnswer() {
  if (fromPractice.value || !question.value || answer.value === null) return
  const step = question.value.revealAt
  resetPrediction()
  pane.value = 'graph'
  jump(step)
  await nextTick()
  practiceButton.value?.focus({ preventScroll: true })
  labGrid.value?.scrollIntoView({ block: 'nearest' })
}

async function closePrediction() {
  if (fromPractice.value) {
    await router.push(backLocation.value)
    return
  }
  const returnTo = practiceReturn.value
  stop()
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
  if (
    !practicing.value ||
    !active ||
    answer.value !== null ||
    cursor.value !== active.reach ||
    !active.options.includes(node)
  )
    return
  answer.value = node
  answerStore.add(
    buildAnswerRecord(active, node, {
      attemptId: attemptId.value,
      seconds: attemptSeconds(),
    }),
  )
  jump(active.revealAt, true)
  await quizPanel.value?.focusFeedback()
}

async function replayAnswer() {
  if (!question.value || answer.value === null) return
  jump(question.value.revealAt)
  await nextTick()
  labGrid.value?.scrollIntoView({ block: 'start' })
  pane.value = 'graph'
  stepHeading.value?.focus({ preventScroll: true })
  replay()
}

async function copyStepLink() {
  const query = bfsLinkQuery({
    input: input.value,
    presetId: presetId.value || null,
    step: cursor.value,
  })
  const href = router.resolve({
    name: 'workbench',
    params: { category: 'graph', slug: 'bfs' },
    query,
  }).href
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

// 窄屏在图、状态表和代码间切换，共用当前帧和播放栏。
const _mq = window.matchMedia('(max-width: 900px)')
const isNarrow = ref(_mq.matches)
const pane = ref<'graph' | 'state' | 'code'>('graph')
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
const labActions = ref<HTMLDivElement>()
const labScroll = ref<HTMLDivElement>()
const skipButton = ref<HTMLButtonElement>()
const tracePanel = ref<InstanceType<typeof BfsTrace>>()
const codePanel = ref<InstanceType<typeof BfsCodePanel>>()
const graphPaneButton = ref<HTMLButtonElement>()
const stepHeading = ref<HTMLHeadingElement>()
const actionLabel = computed(() => bfsActionLabel(step.value.action))
const stepTitle = computed(() => {
  const action = step.value.action
  return action.kind === 'discover' ? `从 ${action.from} 发现 ${action.node}` : actionLabel.value
})
const queueDiff = computed(() => {
  const after = step.value.snapshot.queue
  if (previousQueue.value.join(',') === after.join(',')) return ''
  return `[${previousQueue.value.join(', ')}] → [${after.join(', ')}]`
})
const showQueue = computed(() => !isNarrow.value || pane.value !== 'code')
watch(reducedMotion, stop, { flush: 'sync' })

async function jumpFromList(index: number) {
  jump(index)
  await nextTick()
  labGrid.value?.scrollIntoView({ block: 'start' })
  stepHeading.value?.focus({ preventScroll: true })
}

const choosing = computed(
  () => practicing.value && answer.value === null && cursor.value === question.value?.reach,
)
const skipped = computed(() => (step.value.action.kind === 'skip' ? step.value.action.node : ''))
const shortScreen = window.matchMedia(
  '(min-width:511px) and (max-width:900px) and (max-height:500px)',
)
function positionLesson() {
  if (editing.value || practicing.value || trail.value) return
  if (shortScreen.matches) labGrid.value?.scrollIntoView({ block: 'start' })
  else if (isNarrow.value && (window.innerHeight <= 610 || pane.value === 'state'))
    labActions.value?.scrollIntoView({ block: 'start' })
}
async function openPane(view: 'state' | 'graph') {
  pane.value = view
  await nextTick()
  positionLesson()
}

function showCode() {
  stop()
  pane.value = 'code'
}

function trackComparisonNode(node: string) {
  selectNode(node)
  pane.value = 'graph'
  labGrid.value?.scrollIntoView()
}

function selectNode(node: string | null, trigger = document.activeElement) {
  if (practicing.value) {
    if (choosing.value && (!node || question.value?.options.includes(node))) {
      stop()
      choice.value = node ?? ''
    }
    return
  }
  if (!node) {
    endTrail()
    return
  }
  if (editing.value) return
  if (!trail.value) {
    trail.value = {
      input: input.value,
      presetId: presetId.value || null,
      step: cursor.value,
      pane: pane.value,
      trigger,
      scrollTop: labScroll.value?.scrollTop ?? 0,
    }
  }
  stop()
  tracked.value = node
  void nextTick(() => tracePanel.value?.focus())
}
function visit(index: number, order: NeighborOrder) {
  if (!trail.value) return
  restorePosition({
    input: order === input.value.order ? input.value : { ...input.value, order },
    presetId: presetId.value || null,
    step: index,
  })
}
function explainSkip() {
  const node = skipped.value
  if (!node) return
  selectNode(node, skipButton.value ?? null)
  const first = nodeEvents(steps.value, node)[0]
  if (first) visit(first.index, input.value.order)
}

async function showTraceCode() {
  stop()
  pane.value = 'code'
  await nextTick()
  codePanel.value?.focusCurrent()
}

async function showTrail() {
  stop()
  pane.value = 'graph'
  await nextTick()
  tracePanel.value?.focus()
}
async function endTrail(event?: KeyboardEvent) {
  const origin = trail.value
  if (!origin) return
  event?.preventDefault()
  restorePosition(origin)
  pane.value = isNarrow.value ? origin.pane : 'graph'
  trail.value = null
  tracked.value = ''
  await nextTick()
  labScroll.value?.scrollTo(0, origin.scrollTop)
  const trigger = origin.trigger
  if (
    (trigger instanceof HTMLElement || trigger instanceof SVGElement) &&
    trigger.isConnected &&
    trigger.getClientRects().length &&
    trigger !== document.body
  ) {
    trigger.focus({ preventScroll: true })
  } else if (showQueue.value && skipButton.value) {
    skipButton.value.focus({ preventScroll: true })
  } else {
    const fallback = isNarrow.value && showQueue.value ? graphPaneButton.value : stepHeading.value
    fallback?.focus()
  }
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
  input.value = {
    ...input.value,
    order: (event.target as HTMLSelectElement).value as NeighborOrder,
  }
  if (!presetId.value) rememberGraph('bfs', input.value)
}

const draftOrder = ref<NeighborOrder>('asc')
function fillGraph(g: BfsInput) {
  const d = graphDraft(g)
  draftNodes.value = d.nodes
  draftEdges.value = d.edges
  draftStart.value = d.start
  draftOrder.value = d.order
  errors.value = {}
}
async function openEditor() {
  if (editing.value) {
    closeEditor()
    return
  }
  stop()
  fillGraph(input.value)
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
  const result = parseGraphDraft({
    nodes: draftNodes.value,
    edges: draftEdges.value,
    start: draftStart.value,
    order: draftOrder.value,
  })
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
  rememberGraph('bfs', result.input)
  await closeEditor()
  positionLesson()
}

loadPosition()
watch(
  () => route.query,
  (query, previousQuery) => {
    if (!isBfsRoute() || route.fullPath === pendingReviewPath) return
    const leftPractice = bfsFromPractice(previousQuery) && !bfsFromPractice(query)
    if (hasBfsLink(query) || query.practice === '1' || leftPractice) loadPosition()
  },
)

onMounted(() => {
  if (shortScreen.matches) nextTick(positionLesson)
  shortScreen.addEventListener('change', positionLesson)
  window.addEventListener('pagehide', stop)
  window.addEventListener('tuzhan:inspect', stop)
})
onUnmounted(() => {
  shortScreen.removeEventListener('change', positionLesson)
  window.removeEventListener('pagehide', stop)
  window.removeEventListener('tuzhan:inspect', stop)
  _mq.removeEventListener?.('change', onMq)
})
</script>

<template>
  <div class="bfs-lab" data-workbench-stage @keydown.esc="endTrail">
    <div ref="labScroll" class="lab-scroll">
      <div class="lab-heading">
        <div>
          <RouterLink class="back-link" :to="backLocation">{{
            fromPractice && !catalogRetry ? '返回练习' : '返回目录'
          }}</RouterLink>
          <h1>
            广度优先搜索 <span>BFS</span
            ><LessonIntro
              v-if="bfsLesson && !fromPractice"
              :lesson="bfsLesson"
              input-label="自定义输入"
              :playing="playing"
              :track="steps"
              @pause="stop"
              @resume="resume"
            />
          </h1>
          <p class="lab-heading__summary">观察无向无权图的遍历顺序、最短边数和父节点。</p>
        </div>
        <div class="lab-inputs">
          <label
            ><span class="lab-input-label">示例图</span>
            <select
              :disabled="practicing || !!trail || editing"
              :value="presetId"
              @change="loadPreset"
            >
              <option v-if="!presetId" value="" disabled>自定义图</option>
              <option v-for="preset in bfsPresets" :key="preset.id" :value="preset.id">
                {{ preset.title }}
              </option>
            </select>
          </label>
          <label
            ><span class="lab-input-label">邻居顺序</span>
            <select
              :disabled="practicing || !!trail || editing"
              :value="input.order"
              @change="updateOrder"
            >
              <option value="asc">标签升序</option>
              <option value="desc">标签降序</option>
            </select>
          </label>
          <button
            :disabled="practicing || !!trail"
            ref="inputButton"
            type="button"
            :aria-expanded="editing"
            aria-controls="bfs-input"
            @click="openEditor"
          >
            自定义输入
          </button>
          <WorkbenchFullscreen v-if="!isNarrow" />
        </div>
      </div>

      <div class="lab-actions" ref="labActions">
        <div v-if="isNarrow" class="bfs-seg" role="group" aria-label="切换图、状态与代码">
          <button
            ref="graphPaneButton"
            type="button"
            :class="{ 'is-on': pane === 'graph' }"
            :aria-pressed="pane === 'graph'"
            @click="openPane('graph')"
          >
            图与队列
          </button>
          <button
            type="button"
            :class="{ 'is-on': pane === 'state' }"
            :aria-pressed="pane === 'state'"
            @click="openPane('state')"
          >
            状态
          </button>
          <button
            type="button"
            :class="{ 'is-on': pane === 'code' }"
            :aria-pressed="pane === 'code'"
            @click="showCode"
          >
            代码
          </button>
        </div>
        <button
          v-if="!practicing"
          ref="practiceButton"
          type="button"
          class="lab-predict"
          :title="
            question
              ? '定位到第 ' + (question.reach + 1) + ' 步预测出队，结束后可回到当前进度'
              : undefined
          "
          :disabled="!question || !!trail || editing"
          @click="startPrediction()"
        >
          出队预测
        </button>
        <ActionButton
          v-if="!practicing"
          class="lab-share"
          :icon="Link2"
          label="复制当前步骤链接"
          @click="copyStepLink"
        />
        <span v-if="!question" class="lab-action-feedback"
          >此图的起点处理完毕后，队列至少有两个节点才可预测。</span
        >
        <span v-if="shareStatus" class="lab-action-feedback" role="status">{{ shareStatus }}</span>
        <input
          v-if="shareUrl"
          class="lab-share-url"
          :value="shareUrl"
          aria-label="当前步骤链接"
          readonly
          @focus="($event.target as HTMLInputElement).select()"
        />
      </div>
      <p v-if="linkError" role="status">此步骤链接无效，已打开默认示例。</p>

      <Transition name="wb-drawer" :css="!reducedMotion"
        ><form
          v-if="editing"
          id="bfs-input"
          class="panel input-panel"
          @submit.prevent="submitInput"
          @keydown.esc.prevent="closeEditor"
        >
          <h2>编辑图</h2>
          <button v-if="appliedGraphs.dfs" type="button" @click="fillGraph(appliedGraphs.dfs)">
            载入 DFS 图
          </button>
          <span v-if="draftOrder !== input.order"
            >将按{{ draftOrder === 'asc' ? '升序' : '降序' }}访问</span
          >
          <div class="input-grid">
            <label
              >节点
              <input
                ref="nodesField"
                v-model="draftNodes"
                :aria-invalid="!!errors.nodes"
                :aria-describedby="errors.nodes ? 'error-nodes' : undefined"
                placeholder="A B C D"
              />
              <small v-if="errors.nodes" id="error-nodes" class="error">{{ errors.nodes }}</small>
            </label>
            <label
              >无向边
              <input
                ref="edgesField"
                v-model="draftEdges"
                :aria-invalid="!!errors.edges"
                :aria-describedby="errors.edges ? 'error-edges' : undefined"
                placeholder="A-B, A-C"
              />
              <small v-if="errors.edges" id="error-edges" class="error">{{ errors.edges }}</small>
            </label>
            <label
              >起点
              <input
                ref="startField"
                v-model="draftStart"
                :aria-invalid="!!errors.start"
                :aria-describedby="errors.start ? 'error-start' : undefined"
                placeholder="A"
              />
              <small v-if="errors.start" id="error-start" class="error">{{ errors.start }}</small>
            </label>
          </div>
          <p>用空格或逗号分隔节点和边。边可以留空，节点名区分大小写。</p>
          <BfsDraft
            v-model:nodes="draftNodes"
            v-model:edges="draftEdges"
            v-model:start="draftStart"
          />
          <div class="form-buttons">
            <button type="submit" class="primary">应用输入</button
            ><button type="button" @click="closeEditor">取消</button>
          </div>
        </form></Transition
      >

      <div ref="labGrid" class="lab-grid" :class="isNarrow ? `is-pane-${pane}` : ''">
        <BfsQueueGraph
          :selection="practicing ? choice : tracked"
          :choosing="choosing"
          @select="selectNode"
          @inspect="stop"
          :input="input"
          :step="step"
          :diamond="presetId === 'diamond'"
          :motion="previewIndex === null ? contextMotion : null"
          :reduced-motion="reducedMotion || previewIndex !== null"
          :visible="showQueue && pane !== 'state'"
        >
          <template #queue-label>
            <span v-if="isNarrow && queueDiff" class="queue-event">{{ actionLabel }}</span>
            <span v-else>队列</span>
          </template>
          <p
            v-if="isNarrow && showQueue"
            class="graph-reason"
            :aria-live="playing || previewIndex !== null ? 'off' : 'polite'"
          >
            <span v-if="replaying">重看本步 · </span
            ><StepReason
              v-if="!practicing"
              :frame="step"
              :committed-frame="committedStep"
              :text="step.explanation"
              :action="step.action.kind"
            /><template v-else>{{ step.explanation }}</template>
          </p>
          <BfsNodeState v-if="isNarrow && pane === 'state'" :step="step" :nodes="input.nodes" />
          <p v-if="!isNarrow && (queueDiff || replaying)" class="queue-diff">
            <span v-if="replaying">重看本步 · </span>{{ actionLabel }}
            <span v-if="queueDiff" class="mono">{{ queueDiff }}</span>
          </p>
          <template v-if="!practicing && !editing">
            <button v-if="skipped && !trail" ref="skipButton" type="button" @click="explainSkip">
              为什么跳过 {{ skipped }}？查看首次入队
            </button>
            <LessonSummary
              v-else-if="summary && previewIndex === null && contextIndex === null && showQueue"
              slug="bfs"
              :result="summary"
              :can-predict="!!question"
              :can-review="!!reviewStep"
              @review="reviewKeyStep"
              @predict="startPrediction()"
            />
            <small v-else-if="!trail">{{
              pane === 'state'
                ? '高亮行对应本步操作的节点，距离按边数计算。'
                : '点节点追踪入队、出队和邻居顺序差异'
            }}</small>
            <BfsTrace
              v-if="trail"
              ref="tracePanel"
              :node="tracked"
              :input="input"
              :steps="steps"
              :origin="trail.step"
              :cursor="displayCursor"
              :origin-order="trail.input.order"
              @visit="visit"
              @close="endTrail()"
              @code="showTraceCode"
            />
          </template>
          <small v-if="choosing">点队列中的候选节点预测出队，再提交答案。</small>
        </BfsQueueGraph>

        <section class="panel explanation" aria-labelledby="step-title">
          <div v-if="trail && !showQueue" class="trace-code-nav">
            <span>追踪 {{ tracked }}</span>
            <button type="button" @click="showTrail">返回节点经历</button>
          </div>
          <p class="eyebrow">本步变化</p>
          <div :aria-live="playing || previewIndex !== null ? 'off' : 'polite'" aria-atomic="true">
            <h2 id="step-title" ref="stepHeading" tabindex="-1" aria-describedby="step-explanation">
              {{ stepTitle }}
            </h2>
          </div>
          <BfsCodePanel
            ref="codePanel"
            :available="anchors"
            @visit="visitAnchor"
            :anchors="step.codeAnchors"
            :cursor="displayCursor"
            :step-speed="
              motion && previewIndex === null && contextIndex === null && !reducedMotion ? speed : 0
            "
            :input="input"
            :force-open="isNarrow && pane === 'code'"
            @inspect="stop"
          >
            <Teleport defer to="#bfs-detail" :disabled="isNarrow"
              ><p id="step-explanation" class="step-explanation">
                <StepReason
                  v-if="!practicing"
                  :frame="step"
                  :committed-frame="committedStep"
                  :text="step.explanation"
                  :action="step.action.kind"
                /><template v-else>{{ step.explanation }}</template>
              </p>
            </Teleport>
            <BfsNodeState
              v-if="!isNarrow"
              :step="step"
              :nodes="input.nodes"
              :motion="previewIndex === null ? contextMotion : null"
            />
            <p v-if="!showQueue && (queueDiff || replaying)" class="queue-diff">
              <span v-if="replaying">重看本步 · </span
              ><span v-if="queueDiff" class="mono">{{ queueDiff }}</span>
            </p>
          </BfsCodePanel>
        </section>
        <PracticeQuiz
          v-model:selected="choice"
          v-if="practicing && question"
          :key="attemptId"
          ref="quizPanel"
          :question="question"
          title="预测下一步出队"
          next-label="换图再做一题"
          :next-to="fromPractice ? bfsExerciseLocation(nextPresetId, true) : undefined"
          @next="switchPracticeGraph"
          :outcome="
            answer
              ? {
                  predicted: '剩余队列 ' + predictQueue(question.queue, answer),
                  actual: '剩余队列 ' + predictQueue(question.queue, question.answer),
                }
              : null
          "
          :incorrect-feedback="`你选了 ${answer}，这一步是 ${question.answer} 出队`"
          :answer="answer"
          :at-checkpoint="cursor === question.reach"
          @submit="submitPrediction"
          @checkpoint="returnToCheckpoint"
          @replay="replayAnswer"
          @close="closePrediction"
        >
          <template #result-actions>
            <button v-if="!fromPractice" type="button" @click="continueFromAnswer">继续演示</button>
          </template>
        </PracticeQuiz>
      </div>

      <div class="lab-details">
        <details class="panel">
          <summary>关键步骤（{{ milestones.length }}）</summary>
          <ul class="milestones">
            <li v-for="mark in milestones" :key="mark.index">
              <button
                type="button"
                :aria-current="displayCursor === mark.index ? 'step' : undefined"
                @click="jumpFromList(mark.index)"
              >
                <span class="mono">{{ mark.index }}</span> {{ mark.label }}
              </button>
            </li>
          </ul>
        </details>
        <BfsOrderComparison
          v-if="!practicing && !editing"
          @track="trackComparisonNode"
          :input="input"
          @inspect="stop"
        />
        <details class="panel">
          <summary>邻接顺序（{{ input.order === 'asc' ? '标签升序' : '标签降序' }}）</summary>
          <table>
            <thead>
              <tr>
                <th scope="col">节点</th>
                <th scope="col">邻居检查顺序</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="node in input.nodes" :key="node">
                <th scope="row">{{ node }}</th>
                <td>{{ adjacency.get(node)?.join(' → ') || '无' }}</td>
              </tr>
            </tbody>
          </table>
        </details>
      </div>
    </div>

    <div id="bfs-detail"></div>
    <BfsPlayer
      :cursor="cursor"
      :last="last"
      :reach="reach"
      :format="previewLabel"
      :playing="playing"
      :can-replay="canReplay"
      :context-track="!practicing && !trail && !editing && !fromPractice ? steps : undefined"
      @context="contextIndex = $event"
      :reduced-motion="reducedMotion"
      :system-reduced-motion="systemReducedMotion"
      :answer-ready="!!choice"
      @answer="quizPanel?.focusAnswer()"
      :marks="marks"
      :milestones="milestones"
      v-model:speed="speed"
      @preview="previewIndex = $event"
      @cancel="previewIndex = null"
      @jump="commitJump"
      @pause="stop"
      @move="move"
      @toggle="toggle"
      @replay="replay"
      @reduce="emit('reduce', $event)"
    />
  </div>
</template>
