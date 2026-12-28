<script setup>
import { saveLesson, loadLesson, forgetLesson } from '@/workbench/lessonSession'
import BubbleCompare from '@/components/BubbleCompare.vue'
import GraphInput from '@/components/GraphInput.vue'
import TreeInput from '@/components/TreeInput.vue'
import { parseTree, fullTree } from '@/data/algo/treeInput'
import MatrixInput from '@/components/MatrixInput.vue'
import CanvasDraft from '@/components/CanvasDraft.vue'
import LessonFields from '@/components/LessonFields.vue'
import LessonIntro from '@/components/LessonIntro.vue'
import ActionButton from '@/components/ActionButton.vue'
import { demoMeta } from '@/data/algo'
import {
  readBubblePosition,
  loadBubblePosition,
  saveBubblePosition,
} from '@/workbench/bubblePosition'
import { buildDijkstra } from '@/data/algo/graph2'
import { binaryTraversal } from '@/data/algo/tree'
import StepReason from '@/components/StepReason.vue'
import LessonSummary from '@/components/LessonSummary.vue'
/**
 * 算法演示工作台 —— 三栏布局对齐图码
 * 桌面为可调双栏与通栏步骤区，窄屏保留画布/代码切换。
 */
import { appStorage } from '../lib/appStorage.js'
import { stepTransition } from '@/composables/useStepTransition'
import {
  provide,
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue'
import {
  RouterLink,
  useRoute,
  useRouter,
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
} from 'vue-router'
import {
  ArrowLeftRight,
  Code2,
  Check,
  Maximize2,
  Minimize2,
  ChevronDown,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  Undo2,
  ListTree,
} from 'lucide-vue-next'
import AlgoSidebar from '@/components/AlgoSidebar.vue'
import VisualCanvas from '@/components/VisualCanvas.vue'
import CodePanel from '@/components/CodePanel.vue'
import SortComparison from '@/components/SortComparison.vue'
import FrameVariables from '@/components/FrameVariables.vue'
import ObjectHistory from '@/components/ObjectHistory.vue'
import { nextMatch } from '@/workbench/inspection'
import WorkbenchSplit from '@/components/WorkbenchSplit.vue'
import WorkbenchFullscreen from '@/components/WorkbenchFullscreen.vue'
import PlayerControls from '@/components/PlayerControls.vue'
import DataInputBar from '@/components/DataInputBar.vue'
import LinkedInsertInputBar from '@/components/LinkedInsertInputBar.vue'
import BfsLab from '@/components/BfsLab.vue'
import PracticeQuiz from '@/components/PracticeQuiz.vue'
import { predictPlacement, nextTarget } from '@/practice/prediction'
import { createAttemptId } from '@/practice/bfsQuiz'
import { useAnswerStore } from '@/practice/answerRecords'
import {
  buildTrackAnswerRecord,
  makeLinkedCourseQuiz,
  makeLomutoCourseQuiz,
  presetQuizzes,
  readTrackQuiz,
  trackQuizLocation,
  trackQuizPlayback,
  trackQuizzes,
} from '@/practice/trackQuiz'
import { loadTrackProgress, saveTrackProgress } from '@/progress/trackProgress'
import { linkedInsertSample } from '@/algorithms/linked-list-insert'
import { findAlgorithm } from '@/data/algorithms'
import { hasDemo } from '@/data/algo'
import { teachingChange, motionLessons } from '@/algorithms/teaching-motion'
import { describeFrameChange } from '@/algorithms/frame-change'
import { markStarted } from '@/stores/records'
import { useLessonRecord, useStudyTime } from '@/composables/useStudyTime'
import { useFramePreview } from '@/composables/useFramePreview'
import { usePlayerStore } from '@/stores/player'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const router = useRouter()
const player = usePlayerStore()
const contextIndex = ref(null)
const { previewIndex, displayCursor, displayFrame, previewing } = useFramePreview(
  player,
  contextIndex,
)
const ui = useUiStore()

const linked = computed(() => player.algoKey === 'linked-list-insert' && !trackPractice.value)
const defaultShare = computed(() =>
  ['bubble-sort', 'linked-list-insert'].includes(route.params.slug) ? 62 : 55,
)
const canvasShare = ref(defaultShare.value)
const isBfs = computed(() => route.params.category === 'graph' && route.params.slug === 'bfs')

const algo = computed(() => findAlgorithm(route.params.category, route.params.slug))
const supported = computed(() => hasDemo(route.params.slug))
const language = ref('c')
const pane = ref('canvas')
const bubble = computed(() => player.algoKey === 'bubble-sort' && !trackPractice.value)
const eventFilter = ref('')
const eventKinds = ['比较', '交换', '归位']
const milestones = computed(() =>
  player.frames
    .map((frame, index) => ({ index, label: frame.milestone?.label, kind: frame.milestone?.kind }))
    .filter((item) => item.label),
)
// 默认时间轴只标出趟末，筛选后再显示所选事件的全部位置。
const timelineMarks = computed(() =>
  bubble.value && !eventFilter.value
    ? milestones.value.filter((m) => m.kind === '归位')
    : filteredMarks.value,
)
const filteredMarks = computed(() =>
  milestones.value.filter((m) => !eventFilter.value || m.kind === eventFilter.value),
)
watch(
  () => player.frames,
  () => {
    eventFilter.value = ''
  },
)

// 快速轨迹是精讲轨迹去掉比较帧后的子序列。比较前尚未交换，定位到上一共同状态。
let comparisonOrigin
function switchMode(event) {
  const detailed = event.target.value === 'detail'
  const comparing = (f) => f.milestone?.kind === '比较'
  const oldFrames = player.frames
  const cursor = player.cursor
  const commonIndex = oldFrames.slice(0, cursor + 1).filter((f) => !comparing(f)).length - 1
  const resumeComparison =
    comparisonOrigin?.frames === oldFrames && comparisonOrigin.cursor === cursor
  if (!player.load('bubble-sort', player.values, detailed)) return
  let common = -1
  const index = player.frames.findIndex((frame) => !comparing(frame) && ++common === commonIndex)
  player.seek(resumeComparison ? comparisonOrigin.index : index)
  comparisonOrigin = comparing(oldFrames[cursor])
    ? { frames: player.frames, cursor: index, index: cursor }
    : null
}
watch(
  () => player.cursor,
  () => {
    if (comparisonOrigin?.cursor !== player.cursor) comparisonOrigin = null
  },
)

function jumpMilestone(event) {
  const field = event.target
  if (field.value !== '') player.seek(Number(field.value))
  field.value = ''
}

const courseSession = shallowRef(null)
const linkedSetup = shallowRef({ mode: 'correct', input: linkedInsertSample })
const canvasPane = ref(null)
const canScrollMore = ref(false)

// SVG 逐帧改坐标时不测量整块工作区。每个刷新周期最多安排一次滚动提示检查。
let scrollRequest = 0
function schedulePaneScroll() {
  if (scrollRequest) return
  scrollRequest = requestAnimationFrame(() => {
    scrollRequest = 0
    updatePaneScroll()
  })
}

function updatePaneScroll() {
  const el = canvasPane.value
  if (!el || !visibleCanvas.value || practicing.value) {
    canScrollMore.value = false
    return
  }
  canScrollMore.value = el.scrollHeight - el.clientHeight - el.scrollTop > 12
}

let pendingDataReveal = false
function resetPaneScroll() {
  // 应用数据或切步后，抽屉尚未结束的入场动画不能再把画布滚走。
  pendingDataReveal = false
  const el = canvasPane.value
  if (!el || !narrow.value || practicing.value) return
  if (el.scrollTop > 0) el.scrollTop = 0
  schedulePaneScroll()
}

function scrollPaneDown() {
  const el = canvasPane.value
  if (!el) return
  const stepDistance = Math.max(120, Math.round(el.clientHeight * 0.75))
  // 横屏时堆图比可视区高，一次翻到本步变化，保留数组与说明的上下文。
  const diff = player.algoKey === 'heap-sort' && el.querySelector('.wb__diff')
  const reveal = diff
    ? diff.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom + 7
    : 0
  const nextTop = Math.min(
    el.scrollHeight - el.clientHeight,
    el.scrollTop + Math.max(stepDistance, reveal),
  )
  el.scrollTo({ top: nextTop, behavior: reducedMotion.value ? 'auto' : 'smooth' })
  schedulePaneScroll()
}

function applyLinkedSetup(setup) {
  linkedSetup.value = setup
  nextTick(resetPaneScroll)
}
const predictButton = ref(null)
const routeTrack = computed(() =>
  readTrackQuiz(
    route.params.category,
    route.params.slug,
    route.query.practice,
    route.query.review,
    route.query.input,
  ),
)
// Vue Router 将没有值的查询参数解析为 null，不能当作普通课程入口。
const invalidQuizLink = computed(() => {
  if (isBfs.value) return false
  const { query } = route
  const practice = Object.hasOwn(query, 'practice')
  const review = Object.hasOwn(query, 'review')
  if (!practice && !review) return false
  return (practice && review) || !routeTrack.value || query.input === null
})
const trackPractice = computed(() =>
  courseSession.value
    ? { question: courseSession.value.question, mode: 'practice' }
    : routeTrack.value,
)
const editorExample = computed(() => {
  if (trackPractice.value) return null
  if (player.algoKey === 'quick-sort-lomuto') return 'quick'
  if (player.algoKey === 'bubble-sort') return 'bubble'
  return null
})
function bubbleReturn() {
  if (ordinaryEntry() && player.algoKey === 'bubble-sort') {
    return { reset: ui.lessonReset, position: currentPosition() }
  }
}
function onTourStart(event) {
  if (event.detail?.tourSource !== route.fullPath || algo.value?.learningMode === 'guided') return
  const position = currentPosition()
  // 只随本次引导的历史条目保存，退出后不改变普通课的持久化范围。
  if (position) event.detail.lessonReturn = { reset: ui.lessonReset, position }
}
function tourPosition() {
  if (
    !ordinaryEntry() ||
    algo.value?.learningMode === 'guided' ||
    !['#try-bubble', '#try-again'].includes(route.hash)
  )
    return null
  const state = window.history.state
  if (!state?.tourSource || state.tourSource !== route.fullPath.split('#')[0]) return null
  const snapshot = state.lessonReturn
  if (route.params.slug === 'bubble-sort')
    return readBubblePosition(snapshot ?? state.bubbleReturn, ui.lessonReset)
  const p = snapshot?.position
  if (
    snapshot?.reset !== ui.lessonReset ||
    !Number.isSafeInteger(p?.cursor) ||
    p.cursor < 0 ||
    !Array.isArray(p.values) ||
    !p.values.every((v) => Number.isFinite(v) || typeof v === 'string') ||
    !Array.isArray(p.choices) ||
    !Object.hasOwn(rules, p.traversal) ||
    typeof p.language !== 'string' ||
    !Number.isFinite(p.share) ||
    p.share < 35 ||
    p.share > 65
  )
    return null
  return p
}
function openExample() {
  player.pause()
  ui.editorExample = { id: editorExample.value, values: [...player.values] }
  router.push({
    name: 'editor',
    state: { lessonSource: route.fullPath, bubbleReturn: bubbleReturn() },
  })
}

const practicing = computed(() => trackPractice.value?.mode === 'practice')
const coursePresets = computed(() => presetQuizzes.filter((q) => q.slug === route.params.slug))
const presetPractice = computed(() => !!trackPractice.value && coursePresets.value.length > 0)
const catalogRetry = computed(() => Boolean(ui.catalogReturn?.retry))
const returnTo = computed(() =>
  routeTrack.value && !catalogRetry.value ? { name: 'practice' } : ui.catalogLocation,
)
const lessonPrediction = computed(() => {
  if (
    routeTrack.value ||
    courseSession.value ||
    !player.total ||
    player.algoKey !== route.params.slug
  )
    return null
  const track = { frames: player.frames, code: player.codeLines }
  if (player.algoKey === 'linked-list-insert') {
    const { mode, input } = linkedSetup.value
    return mode === 'wrong-order' ? trackQuizzes[0] : makeLinkedCourseQuiz(input, track)
  }
  if (player.algoKey === 'quick-sort-lomuto') return makeLomutoCourseQuiz(player.values, track)
  return coursePresets.value[0]
})
const answerStore = useAnswerStore()
const answer = ref(null)
const choice = ref('')
const choosing = computed(
  () =>
    practicing.value &&
    answer.value === null &&
    player.cursor === trackPractice.value.question.reach,
)
const linkedSource = computed(
  () => player.canvasState?.pointers?.find((p) => p.label === 'node')?.id,
)
const linkChoices = computed(() => trackPractice.value?.question.linkOptions ?? [])
const picked = computed(() => {
  if (!choosing.value || !choice.value || presetPractice.value) return null
  return kind.value === 'array'
    ? Number(choice.value)
    : linkChoices.value.find((x) => x.option === choice.value)?.id
})
const outcome = computed(() => {
  if (answer.value === null || !trackPractice.value || presetPractice.value) return null
  const q = trackPractice.value.question
  const before = q.frames[q.reach].state
  if (before.kind === 'array')
    return {
      predicted:
        '基准 → 下标 ' +
        answer.value +
        ' · ' +
        predictPlacement(before.arr, before.high, Number(answer.value)),
      actual: '基准 → 下标 ' + q.answer + ' · [' + q.frames[q.revealAt].state.arr.join(', ') + ']',
    }
  const source = before.nodes.find(
    (n) => n.id === before.pointers.find((p) => p.label === 'node')?.id,
  )?.val
  return { predicted: nextTarget(answer.value, source), actual: nextTarget(q.answer, source) }
})
function changeTie(next) {
  const index = player.cursor
  const choices = []
  for (const { state } of player.frames.slice(0, index)) {
    if (state.tied) choices[state.visited.length - 1] = state.current
  }
  choices[player.canvasState.visited.length - 1] = next
  target.value = null
  player.loadFrames(
    buildDijkstra(choices, player.values),
    player.codeLines,
    'dijkstra',
    player.values,
  )
  player.seek(index)
}

const traversal = ref('in')
const rules = {
  pre: '根 → 左 → 右',
  in: '左 → 根 → 右',
  post: '左 → 右 → 根',
  level: '从上到下，每层从左到右',
}
const walkCursor = ref(null)
const walkFeedback = ref('')
let mistakes = 0
function walkHint(state) {
  if (state.traversal === 'level')
    return '看第 ' + state.level + ' 层，从左往右找第一个未访问的节点。'
  const parent = state.path.at(-2)
  if (!parent) return state.traversal === 'pre' ? '先看整棵树的根。' : '回到整棵树的根。'
  const side = state.nodes.find((n) => n.id === parent).left === state.visitId ? '左' : '右'
  const node = state.nodes.find((n) => n.id === state.visitId)
  const tip =
    node.left == null && node.right == null
      ? '这是一个叶节点。'
      : rules[state.traversal] + '，现在轮到子树的根。'
  return '看 ' + parent + ' 的' + side + '子树。' + tip
}
function undoVisit() {
  const count = player.canvasState.visited.length
  if (!count) return
  const previous = player.frames.findIndex(
    (f) => f.state.visitId != null && f.state.visited.length === count - 1,
  )
  walkCursor.value = Math.max(0, previous)
  player.seek(walkCursor.value)
  mistakes = 0
  walkFeedback.value = '重新选择第 ' + count + ' 个节点。'
}
function applyTree(text) {
  if (player.algoKey === 'tree-binary-link') changeTraversal(traversal.value, [text])
  else if (!player.load(player.algoKey, [text])) return
  target.value = null
  closeDraft()
}
function changeTraversal(mode, values = player.values) {
  walkCursor.value = null
  traversal.value = mode
  target.value = null
  const text = values[0] || fullTree
  const { frames, code } = binaryTraversal(mode, parseTree(text))
  player.loadFrames(frames, code, 'tree-binary-link', [text])
  nextTick(resetPaneScroll)
}
function toggleWalk() {
  if (walkCursor.value !== null) {
    walkCursor.value = null
    return
  }
  target.value = null
  player.seek(0)
  mistakes = 0
  walkCursor.value = 0
  walkFeedback.value = '点选第 1 个要输出的节点'
}
watch([() => player.cursor, () => player.playing], ([cursor, playing]) => {
  if (playing || cursor !== walkCursor.value) walkCursor.value = null
})
function tryVisit(id) {
  if (id == null) return
  const next = player.frames.findIndex((f, i) => i > player.cursor && f.state.visitId != null)
  if (next < 0) return
  if (player.frames[next].state.visitId !== id) {
    mistakes++
    if (mistakes >= 2) {
      walkFeedback.value = '提示 · ' + walkHint(player.frames[next].state)
      return
    }
    walkFeedback.value = player.canvasState.visited.includes(id)
      ? id + ' 已经输出过了，再试一次。'
      : '还没轮到 ' + id + '，按顺序再试一次。'
    return
  }
  mistakes = 0
  const last = !player.frames.slice(next + 1).some((f) => f.state.visitId != null)
  walkCursor.value = last ? player.total - 1 : next
  player.seek(walkCursor.value)
  walkFeedback.value = last
    ? '全部正确！' + player.canvasState.visited.join(' → ')
    : '选对了！继续选第 ' + (player.canvasState.visited.length + 1) + ' 个节点。'
}
function pickCanvas(id, trigger) {
  if (walkCursor.value !== null) return tryVisit(id)
  if (!practicing.value) return inspectObject(id, trigger)
  if (!choosing.value) return
  const selected =
    kind.value === 'array' ? String(id) : linkChoices.value.find((x) => x.id === id)?.option
  choice.value = selected ?? ''
}
const quizPanel = ref(null)
const stepDetail = ref(null)
const attemptId = ref('')
const attemptSeconds = useStudyTime(() => attemptId.value)
const nextQuiz = computed(() => {
  const current = trackPractice.value?.question
  return (
    coursePresets.value.find((q) => q.id !== current?.id) ??
    trackQuizzes.find(({ slug }) => slug !== current?.slug)
  )
})

const displayState = computed(() => displayFrame.value?.state)
const bubblePhase = computed(() => {
  const frame = displayFrame.value
  if (!frame.milestone) return displayCursor.value ? frame.state.note : '初始数组'
  const kind = frame.milestone.kind
  const pass = frame.state.sorted.length + (kind === '归位' ? 0 : 1)
  return '第 ' + pass + ' 趟 · ' + (kind === '交换' ? '交换后' : kind)
})
// 窄屏只展示当前一句，完整内容与执行记录仍由代码面板负责。
const bubbleStatement = computed(() => {
  const source = displayFrame.value?.line
  const text = player.codeLines[source]?.split('//')[0].trim()
  return text ? { text, line: source + (listing.value?.lineOffset ?? 0) + 1 } : null
})
const linkedPhase = computed(() => {
  const action = displayFrame.value?.action?.kind
  return (
    {
      init: '读取初始链表',
      startSearch: '找到前驱起点',
      advanceSearch: '沿 next 查找前驱',
      allocate: '新节点就位',
      writeNext: '写入 next 引用',
      writeHead: '更新 head',
    }[action] ?? '链表状态'
  )
})
const linkedWrites = computed(() => {
  const item = displayFrame.value?.vars?.find((entry) => entry.k === '引用写入次数')
  return item?.v ?? '0'
})

const bubbleReason = computed(() => {
  const frame = displayFrame.value
  const { arr, highlight, sorted } = frame.state
  if (!displayCursor.value)
    return arr.length < 2
      ? '只有一个元素，已经有序。'
      : '从左向右比较相邻的两个数，每一趟把最大的数移到右端。'
  if (frame.milestone?.kind === '交换') {
    const [j, next] = highlight
    return `交换前 A[${j}] = ${arr[next]} > A[${next}] = ${arr[j]}，${arr[next]} 向右移动一格。`
  }
  if (frame.milestone?.kind === '归位') {
    const index = arr.length - sorted.length
    if (frame.vars.some((v) => v.k === 'flag' && v.v === 'false'))
      return '本趟没有交换，flag 为 false，满足提前结束条件。'
    if (index === 1) return `${arr[index]} 已归位，左侧只剩一个数，排序完成。`
    return `${arr[index]} 已归位，本趟有交换，下一趟跳过右侧 ${sorted.length} 个数。`
  }
  // 提前结束时数组已经全部有序，仍要留一帧解释原因，再显示统计。
  if (displayCursor.value === player.frames.length - 1) {
    const count = (key) => frame.vars?.find((item) => item.k === key)?.v
    return `排序完成，共比较 ${count('比较') ?? '—'} 次、交换 ${count('交换') ?? '—'} 次。`
  }
  return frame.desc
})
const kind = computed(() => displayState.value?.kind || 'array')

const target = shallowRef(null)
const lineOrigin = ref(null)
const completedFrames = shallowRef(null)
const summary = computed(() => {
  if (
    !player.atEnd ||
    !completedFrames.value ||
    completedFrames.value !== player.frames ||
    target.value ||
    trackPractice.value
  )
    return null
  const state = player.canvasState
  if (player.algoKey === 'quick-sort-lomuto')
    return {
      outcome: '比较 ' + state.comparisons + ' 次，交换 ' + state.swaps + ' 次',
      reason:
        '排序结果为 [' +
        state.arr.join(', ') +
        ']。每轮扫描后，基准落在左区之后，左侧元素均不大于它，右侧元素均大于它。原地交换不计次数。',
    }
  if (player.algoKey !== 'linked-list-insert') return null
  if (linkedSetup.value.mode === 'wrong-order')
    return {
      outcome: '错序改线形成自环',
      reason: player.description,
    }
  const { index, value, values } = linkedSetup.value.input
  const successor =
    index === values.length ? 'NULL' : '原下标 ' + index + ' 的节点 ' + values[index]
  const source = index === 0 ? 'head' : '原下标 ' + (index - 1) + ' 节点的 next'
  return {
    outcome: '新节点 ' + value + ' 插入下标 ' + index + '，链表长度变为 ' + state.nodes.length,
    reason: '先让新节点指向' + successor + '，再让 ' + source + ' 指向新节点。',
  }
})
const recordLesson = useLessonRecord(
  () =>
    !isBfs.value &&
    player.algoKey === route.params.slug &&
    !target.value &&
    lineOrigin.value === null &&
    !trackPractice.value &&
    ordinaryEntry()
      ? player.frames
      : null,
  (frames) => {
    completedFrames.value = frames
  },
)
watch(
  () => player.motionRequest,
  (request) => {
    if (!request || request.replay || !player.atEnd) return
    if (player.algoKey === 'linked-list-insert') {
      const { mode } = linkedSetup.value
      const input = mode === 'correct' ? linkedSetup.value.input : linkedInsertSample
      recordLesson(
        algo.value,
        `[${input.values}] · 下标 ${input.index} 插入 ${input.value}${mode === 'correct' ? '' : '（错序）'}`,
      )
    } else {
      const inputs = lessonForm.value?.inputs
      if (canvasMeta.value?.canvas === 'network') {
        const [ids, edges, start] = player.values
        recordLesson(
          algo.value,
          ids +
            ' · ' +
            (edges || '无边') +
            (['dijkstra', 'bellman', 'prim'].includes(player.algoKey) ? ' · 起点 ' + start : ''),
        )
        return
      }
      if (canvasMeta.value?.canvas === 'binary') {
        recordLesson(
          algo.value,
          '层序输入 ' +
            player.values[0] +
            (player.algoKey === 'tree-binary-link' ? ' · ' + rules[traversal.value] : ''),
        )
        return
      }
      if (matrixInput.value && player.values.length) {
        const [i, j, mode, ...data] = player.values
        const label = {
          row: '行优先',
          column: '列优先',
          upper: '上三角',
          lower: '下三角',
          sym: '对称矩阵',
          band: '三对角',
        }
        recordLesson(
          algo.value,
          `a[${i}][${j}] · ${label[mode]} · ${canvasMeta.value.canvas === 'store' ? '基址 ' + data[0] + ' · ' + data[1] + ' 字节' : 'B = [' + data.join(',') + ']'}`,
        )
        return
      }
      if (canvasMeta.value?.canvas === 'dfs') {
        const [nodes, edges, start, order, scope] = player.values
        recordLesson(
          algo.value,
          `${nodes} · ${edges || '无边'} · 从 ${start} 出发 · ${order === 'asc' ? '升序' : '降序'} · ${scope === 'all' ? '全图' : '起点可达'}`,
        )
        return
      }
      recordLesson(
        algo.value,
        inputs
          ? inputs.map((f, i) => f.label + ' ' + player.values[i]).join(' · ')
          : player.values?.length
            ? player.values
            : '默认示例',
      )
    }
  },
)

const canvasSurface = ref(null)
const dataTrigger = ref(null)
function closeDraft() {
  dataOpen.value = false
  dataTrigger.value?.focus({ preventScroll: true })
  nextTick(resetPaneScroll)
}
const canvasMeta = computed(() => demoMeta(player.algoKey))
const matrixInput = computed(() =>
  ['store', 'sym', 'upper', 'band'].includes(canvasMeta.value?.canvas),
)
const lessonForm = computed(() => demoMeta(player.algoKey)?.form)
const fixedExample = computed(() => {
  const meta = demoMeta(player.algoKey)
  return (
    meta &&
    !['linked-list-insert', 'tree-binary-link'].includes(player.algoKey) &&
    !meta.canvas &&
    !meta.form &&
    (meta.noInput || !meta.parseInput)
  )
})
const dataBar = ref(null)
const listing = ref(null)
// 以整条轨迹预留指针行，避免标签相遇时柱子、坐标轴一起跳动。
const pointerRows = computed(() => {
  if (trackPractice.value) return player.algoKey === 'binary-search' ? 2 : 0
  switch (player.algoKey) {
    case 'quick-sort':
      return 3
    case 'quick-sort-lomuto':
    case 'binary-insert-sort':
    case 'binary-search':
      return 2
    case 'search-sorted':
    case 'search-unsorted':
    case 'select-sort':
      return 1
    default:
      return 0
  }
})
const canvasState = computed(() => {
  const state = displayState.value
  const event = state?.callEvent
  if (!event?.callerLine) return state
  const line = event.callerLine + (listing.value?.lineOffset ?? 0)
  return { ...state, callEvent: { ...event, label: '#' + event.id + ' 返回第 ' + line + ' 行' } }
})
watch(
  () => player.frames,
  () => {
    target.value = null
  },
  // 换轨时立即清空旧对象，允许退出预测在进度监听器运行前还原历史上下文。
  { flush: 'sync' },
)
const selection = computed(() => {
  if (practicing.value) return picked.value
  const item = target.value
  if (!item) return null
  if (!item.array) return item.id
  const state = displayState.value
  const index = state?.elementIds?.indexOf(item.id) ?? item.index
  // -1 只代表被选中的元素正在暂存，尚未插入的元素不选中任何位置。
  return index < 0 && state?.held?.id !== item.id ? null : index
})
function inspectObject(id, trigger) {
  const s = player.canvasState
  if (id == null) {
    target.value = null
    return
  }
  const origin = target.value?.origin ?? player.cursor
  if (s.kind === 'array') {
    const identity = s.elementIds?.[id]
    if (s.elementIds && identity == null) return
    target.value = {
      array: true,
      index: id,
      id: identity,
      origin,
      trigger,
      name: identity == null ? '下标 ' + id : '元素 ' + s.arr[id],
    }
  } else {
    const n = s.nodes?.find((n) => n.id === id)
    if (n)
      target.value = { id, origin, trigger, name: '节点 ' + (n.keys?.join('、') ?? n.val ?? id) }
  }
}
async function closeObjectHistory() {
  const item = target.value
  if (!item) return
  player.seek(item.origin)
  target.value = null
  await nextTick()
  let trigger = item.trigger
  if (item.array) {
    const index = item.id == null ? item.index : player.canvasState?.elementIds?.indexOf(item.id)
    const attr = trigger?.hasAttribute('data-heap-index') ? 'data-heap-index' : 'data-array-index'
    trigger = canvasSurface.value?.querySelector(`[${attr}="${index}"]`)
  }
  if (trigger?.isConnected && trigger.getClientRects().length) {
    trigger.focus()
    if (document.activeElement === trigger) return
  }
  stepDetail.value?.focus()
}

// 错序例的自环出现在末帧，回看时先定位到前一步的脱链现场。
const reviewIndex = computed(() =>
  lessonPrediction.value ? Math.min(lessonPrediction.value.revealAt, player.total - 2) : -1,
)
async function reviewKeyStep() {
  if (!summary.value || !lessonPrediction.value) return
  player.seek(reviewIndex.value)
  await nextTick()
  stepDetail.value?.focus({ preventScroll: true })
}
// 代码反查只在同一条演示轨迹内有效；预览、练习和节点历史各自管理位置。
const lineEnd = ref(false)
const canInspect = computed(() => !practicing.value && !target.value && !previewing.value)
const lineHits = computed(() => {
  const hits = new Map()
  player.frames.forEach((f, i) => {
    if (f.explanationOnly) return
    if (!hits.has(f.line)) hits.set(f.line, [])
    hits.get(f.line).push(i)
  })
  return hits
})
const occurrences = computed(() => lineHits.value.get(displayFrame.value?.line) ?? [])
const occurrence = computed(() => occurrences.value.findLastIndex((i) => i <= displayCursor.value))
watch(
  () => player.frames,
  () => {
    lineOrigin.value = null
    lineEnd.value = false
  },
  { flush: 'sync' },
)
watch(
  () => player.cursor,
  () => {
    lineEnd.value = false
  },
)
function locate(index) {
  if (!canInspect.value || index == null || index === player.cursor) return
  lineEnd.value = false
  const origin = lineOrigin.value ?? player.cursor
  player.seek(index)
  lineOrigin.value = origin
}
function restoreLine() {
  if (lineOrigin.value === null) return
  player.seek(lineOrigin.value)
  lineOrigin.value = null
  lineEnd.value = false
}
function visitLine(line) {
  if (practicing.value || target.value) {
    const index = nextMatch(player.frames, player.cursor, (frame) => frame.line === line)
    if (index >= 0) player.seek(index)
    return
  }
  if (!canInspect.value) return
  player.pause()
  const hits = lineHits.value.get(line) ?? []
  const next = hits.find((i) => i > player.cursor)
  if (next === undefined && player.frame?.line === line) {
    lineEnd.value = true
    return
  }
  locate(next ?? hits[0])
}
async function showCode() {
  player.pause()
  zoomed.value = false
  pane.value = 'code'
  await nextTick()
  listing.value?.focusLine()
}

const zoomed = ref(false)

function toggleZoom() {
  zoomed.value = !zoomed.value
}

/* 配色跟编辑器页统一：深紫为默认，另给石墨与浅色。
 * 旧的「经典蓝」#1362e8 已废弃——亮蓝占屏一半，跟紫主色互相打架 */
const palettes = [
  { id: 'auto', name: '跟随主题' },
  { id: 'plum', name: '深紫' },
  { id: 'slate', name: '石墨' },
]
/* v3：'auto' 是新的默认——画布底色跟全局主题走，浅色主题下不再是一块深紫。
 * 老的 v2 里存着 'light'（那个配色本身是坏的），直接换 key 不继承。 */
const palette = ref(appStorage.getItem('wb-palette-v3') || 'auto')
const dataOpen = ref(false)
function revealData() {
  if (pendingDataReveal && dataOpen.value)
    document.getElementById('demo-inputs')?.scrollIntoView({ block: 'nearest' })
}
async function toggleData() {
  dataOpen.value = !dataOpen.value
  pendingDataReveal = dataOpen.value
  if (!dataOpen.value) return
  player.pause()
  pane.value = 'canvas'
  zoomed.value = false
  await nextTick()
  revealData()
}
function editValues(values) {
  if (dataBar.value?.replaceValues(values) === false && !dataOpen.value) toggleData()
}

watch(palette, (v) => {
  appStorage.setItem('wb-palette-v3', v)
})

function loadPracticeTrack(question, revealed) {
  const { frames, code, step } = trackQuizPlayback(question, revealed)
  player.loadFrames(frames, code, question.slug)
  player.seek(step)
}

function beginAttempt() {
  choice.value = ''
  answer.value = null
  attemptId.value = createAttemptId(Date.now(), Math.random(), 'track-answer')
}

function openCoursePrediction() {
  const question = lessonPrediction.value
  if (!question) return
  courseSession.value = {
    question,
    frames: player.frames,
    code: player.codeLines,
    values: player.values,
    cursor: player.cursor,
    detailed: player.detailed,
    pane: pane.value,
    zoomed: zoomed.value,
    target: target.value,
    lineOrigin: lineOrigin.value,
    language: language.value,
    scrollTop: canvasPane.value?.scrollTop ?? 0,
  }
  beginAttempt()
  zoomed.value = false
  pane.value = 'canvas'
  loadPracticeTrack(question, false)
}

function nextPrediction() {
  if (!presetPractice.value) return leaveCoursePrediction(true)
  const question = nextQuiz.value
  courseSession.value = { ...courseSession.value, question }
  beginAttempt()
  pane.value = 'canvas'
  loadPracticeTrack(question, false)
}

async function leaveCoursePrediction(continueFromAnswer = false) {
  const origin = courseSession.value
  if (!origin) return
  language.value = origin.language
  const cursor = continueFromAnswer ? origin.question.revealAt : origin.cursor
  player.loadFrames(origin.frames, origin.code, origin.question.slug, origin.values)
  player.detailed = origin.detailed
  player.seek(cursor)
  if (!continueFromAnswer) {
    target.value = origin.target
    lineOrigin.value = origin.lineOrigin
  }
  courseSession.value = null
  answer.value = null
  choice.value = ''
  pane.value = !continueFromAnswer && narrow.value ? origin.pane : 'canvas'
  zoomed.value = !continueFromAnswer && !narrow.value && origin.zoomed
  await nextTick()
  if (player.algoKey !== origin.question.slug || trackPractice.value) return
  if (continueFromAnswer) {
    stepDetail.value?.focus()
  } else {
    predictButton.value?.focus({ preventScroll: true })
    await nextTick()
    canvasPane.value?.scrollTo(0, origin.scrollTop)
  }
}

// 启动和恢复只记录基线。退出预测回到原帧时保持时间戳，主动继续演示才更新。
let lastFrames
let lastCursor
const sessionKey = ref(0)
function boot() {
  sessionKey.value++
  dataOpen.value = false
  initializeLesson()
  lastFrames = player.frames
  lastCursor = player.cursor
}

watch(
  // 继续演示时可能复用答案帧，只有预测会话发生变化。
  [() => player.frames, () => player.cursor, courseSession, lineOrigin],
  ([frames, cursor]) => {
    if (
      player.algoKey !== route.params.slug ||
      trackPractice.value ||
      target.value ||
      lineOrigin.value !== null ||
      !ordinaryEntry()
    )
      return
    if (frames === lastFrames && cursor === lastCursor) return
    lastFrames = frames
    lastCursor = cursor
    if (algo.value?.learningMode !== 'guided') {
      persistPosition(currentPosition())
      if (cursor > 0 && algo.value && !isBfs.value) markStarted(algo.value.slug)
      return
    }
    saveTrackProgress(player, linkedSetup.value)
  },
  { flush: 'post' },
)

// 只保留本次站内学习需要的数据，不缓存整套帧，也不把回看、练习和拖动预览当成进度。
function ordinaryEntry() {
  return (
    !isBfs.value &&
    !['step', 'practice', 'review', 'input'].some((k) => Object.hasOwn(route.query, k))
  )
}
function currentPosition() {
  if (!ordinaryEntry() || !algo.value || !player.total || player.algoKey !== route.params.slug)
    return
  const origin = courseSession.value
  const frames = origin?.frames ?? player.frames
  const choices = []
  if (player.algoKey === 'dijkstra')
    for (const { state } of frames) {
      if (state.tied) choices[state.visited.length - 1] = state.current
    }
  return {
    cursor:
      origin?.lineOrigin ??
      lineOrigin.value ??
      origin?.target?.origin ??
      origin?.cursor ??
      target.value?.origin ??
      player.cursor,
    values: [...(origin?.values ?? player.values)],
    language: origin?.language ?? language.value,
    pane: origin?.pane ?? pane.value,
    detailed: origin?.detailed ?? player.detailed,
    traversal: traversal.value,
    choices,
    share: canvasShare.value,
  }
}
function persistPosition(position) {
  if (player.algoKey === 'bubble-sort') saveBubblePosition(position, ui.lessonReset)
  else if (algo.value?.learningMode !== 'guided')
    saveLesson(player.algoKey, position, ui.lessonReset)
}
// 拖动时避免逐像素写入会话存储，键盘调整和拖动结束立即保存。
let resizingSplit = false
function saveSplit() {
  if (
    !trackPractice.value &&
    !target.value &&
    lineOrigin.value === null &&
    pane.value !== 'compare'
  )
    persistPosition(currentPosition())
}
function finishSplit() {
  resizingSplit = false
  saveSplit()
}
// 同一帧切换代码、画布或语言时只更新会话视图，不写入学习统计。
watch(
  [pane, language],
  () => {
    if (
      ordinaryEntry() &&
      !trackPractice.value &&
      !target.value &&
      lineOrigin.value === null &&
      player.cursor > 0 &&
      pane.value !== 'compare'
    )
      persistPosition(currentPosition())
  },
  { flush: 'post' },
)
function rememberLesson() {
  const position = currentPosition()
  if (!position) return
  ui.lessonPositions[player.algoKey] = position
  persistPosition(position)
}
onBeforeRouteLeave(rememberLesson)
onBeforeRouteUpdate((to, from) => {
  if (to.path !== from.path || JSON.stringify(to.query) !== JSON.stringify(from.query))
    rememberLesson()
})

function initializeLesson() {
  comparisonOrigin = null
  if (!ui.lessonPositions[route.params.slug]) {
    const back =
      tourPosition() ??
      (ordinaryEntry() && algo.value?.learningMode !== 'guided'
        ? route.params.slug === 'bubble-sort'
          ? loadBubblePosition(ui.lessonReset)
          : loadLesson(route.params.slug, ui.lessonReset)
        : null)
    if (back) ui.lessonPositions[route.params.slug] = back
  }
  const position =
    ordinaryEntry() && Object.hasOwn(ui.lessonPositions, route.params.slug)
      ? ui.lessonPositions[route.params.slug]
      : null
  language.value = position?.language ?? 'c'
  pane.value = narrow.value && position?.pane === 'code' ? 'code' : 'canvas'
  canvasShare.value = position?.share ?? defaultShare.value
  traversal.value = 'in'
  walkCursor.value = null
  courseSession.value = null
  linkedSetup.value = { mode: 'correct', input: linkedInsertSample }
  zoomed.value = false
  choice.value = ''
  answer.value = null
  if (isBfs.value || invalidQuizLink.value) {
    player.release()
    return
  }
  const current = routeTrack.value
  if (current) {
    pane.value = 'canvas'
    loadPracticeTrack(current.question, current.mode === 'review')
    if (current.mode === 'practice') beginAttempt()
    return
  }
  const slug = route.params.slug
  const saved = ordinaryEntry() && loadTrackProgress(slug)
  if (saved) {
    if (saved.mode) linkedSetup.value = { mode: saved.mode, input: saved.input }
    player.loadFrames(saved.frames, saved.code, slug, saved.input.values)
    player.seek(saved.cursor)
    return
  }
  if (position && algo.value?.learningMode !== 'guided') {
    try {
      if (slug === 'tree-binary-link') changeTraversal(position.traversal, position.values)
      else if (slug === 'dijkstra')
        player.loadFrames(
          buildDijkstra(position.choices, position.values),
          demoMeta(slug).code,
          slug,
          position.values,
        )
      else if (!player.load(slug, position.values, position.detailed))
        throw new RangeError('输入失效')
      if (position.cursor >= player.total) throw new RangeError('步骤失效')
      player.seek(position.cursor)
    } catch {
      forgetLesson(slug)
      delete ui.lessonPositions[slug]
      traversal.value = 'in'
      pane.value = 'canvas'
      player.load(slug, [], false)
    }
    return
  }
  player.load(slug, [], false)
  const step = Number(route.query.step)
  if (Number.isInteger(step) && step > 0) player.seek(step)
}

function submitPrediction(selected) {
  const question = trackPractice.value?.question
  if (!practicing.value || !question || answer.value !== null || player.cursor !== question.reach)
    return
  const record = buildTrackAnswerRecord(question, selected, attemptId.value, attemptSeconds())
  if (!record) return
  answer.value = record.selected
  answerStore.add(record)
  pane.value = 'canvas'
  loadPracticeTrack(question, true)
  player.replayFrame()
  nextTick(() => quizPanel.value?.focusFeedback())
}

async function replayAnswer() {
  if (answer.value === null) return
  pane.value = 'canvas'
  player.seek(trackPractice.value.question.revealAt)
  player.replayFrame()
  await nextTick()
  if (narrow.value) {
    stepDetail.value?.focus({ preventScroll: true })
    stepDetail.value?.closest('.wb__study')?.scrollTo(0, 0)
  } else stepDetail.value?.focus()
}

function closePrediction() {
  if (courseSession.value) void leaveCoursePrediction()
  else void router.push(returnTo.value)
}

/* 键盘快捷键：验收要求「键盘可以完成核心播放」。
 * ← / → 切步，空格播放暂停，Home 回到第一帧（重看），End 跳到末帧。
 * 两条细节：
 * 1) 焦点在按钮或链接上时空格交给元素自己点，否则一次按键会触发两次；
 * 2) 输入框里的方向键和光标移动不能被抢，所以 input/textarea/select 直接放行。
 * BFS 页由 BfsPlayer 自己处理（它整块可聚焦，还写了 aria-label 说明）。 */
function onKey(e) {
  if (
    isBfs.value ||
    invalidQuizLink.value ||
    !supported.value ||
    (dataOpen.value && !courseSession.value && (!narrow.value || pane.value === 'canvas')) ||
    document.querySelector('dialog[open]') ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.defaultPrevented
  )
    return
  const target = e.target instanceof Element ? e.target : null
  if (
    target?.closest(
      'input, textarea, select, summary, [contenteditable], .side, .pl__settings-panel',
    )
  )
    return
  if (bubble.value && target?.closest('.comparison-scroll')) return
  const spaceOwned = target?.closest('button, a, [role="button"]')

  if (
    target?.closest('.cp__line, .wb__visits') &&
    ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape'].includes(e.key)
  ) {
    stepDetail.value?.focus({ preventScroll: true })
  }
  if (e.key === 'ArrowRight') {
    if (player.playing) player.pause()
    player.stepForward()
    e.preventDefault()
  } else if (e.key === 'ArrowLeft') {
    if (player.playing) player.pause()
    player.stepBack()
    e.preventDefault()
  } else if (e.key === 'Home') {
    player.seek(0)
    e.preventDefault()
  } else if (e.key === 'End') {
    player.seek(player.frames.length - 1)
    e.preventDefault()
  } else if (e.code === 'Space' && !spaceOwned) {
    if (choosing.value) quizPanel.value?.focusAnswer()
    else player.toggle()
    e.preventDefault()
  }
}

/* ───────────── 窄屏：画布 / 代码 二选一 ─────────────
 * 手机上画布和代码上下堆着，两个都要滚，演示时滑来滑去找不到代码行。
 * 加一个分段开关，一次只显示一块，位置固定。
 */
const narrow = ref(false)
const inputLabel = computed(() => (narrow.value ? '数据' : '自定义数据'))
const comparingFrames = computed(() => bubble.value && pane.value === 'compare')
function showComparison() {
  player.pause()
  zoomed.value = false
  dataOpen.value = false
  pane.value = 'compare'
}
const mq = typeof window !== 'undefined' ? window.matchMedia('(max-width: 900px)') : null
const syncNarrow = () => {
  narrow.value = !!mq?.matches
  if (narrow.value) {
    resizingSplit = false
    zoomed.value = false
  } else if (!comparingFrames.value) pane.value = 'canvas'
}
syncNarrow()
watch(
  [
    () => route.params.category,
    () => route.params.slug,
    () => route.query.practice,
    () => route.query.review,
    () => route.query.input,
    () => route.query.step,
    // 其他标签页清空后重建基础演示，避免离开时写回旧输入和断点。
    () => (ordinaryEntry() && algo.value?.learningMode !== 'guided' ? ui.lessonReset : null),
  ],
  boot,
  { immediate: true },
)

const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
const systemReducedMotion = ref(motionPreference.matches)
const reducedMotion = computed(() => systemReducedMotion.value || ui.reduceMotion)
// Small step cues also apply on frames with no element swap or graph change.
const stepCue = shallowRef(null)
provide(stepTransition, stepCue)
let lastStep = -Infinity
watch(
  [() => player.motionRequest, reducedMotion, previewing, () => player.cursor],
  ([request, reduced, preview, cursor], [old, , , previousCursor]) => {
    stepCue.value = null
    // 跳帧会取消旧动画，之后的第一次单步不受上一次连点节流影响。
    if (!request || cursor !== previousCursor + 1) {
      lastStep = -Infinity
      return
    }
    if (request === old || reduced || preview || request.replay) return
    const now = performance.now()
    const duration = 220 / player.speed
    if (now - lastStep >= duration) stepCue.value = { duration }
    lastStep = now
  },
)
const visibleCanvas = computed(() => !isBfs.value && (!narrow.value || pane.value === 'canvas'))
const visibleCode = computed(
  () => !zoomed.value && !comparingFrames.value && (!narrow.value || pane.value === 'code'),
)
const change = computed(() => {
  const before = player.frames[displayCursor.value - 1]?.state
  return (
    teachingChange(player.algoKey, before, displayState.value) ??
    describeFrameChange(before, displayState.value)
  )
})
const contextMotion = computed(() => {
  if (
    reducedMotion.value ||
    contextIndex.value === null ||
    contextIndex.value < player.cursor ||
    !change.value
  )
    return null
  return {
    duration: 520,
    moves: change.value.moves,
    stagedId: player.frames[contextIndex.value - 1]?.state.newId,
  }
})
const showReplay = computed(
  () =>
    motionLessons.has(player.algoKey) ||
    player.algoKey === 'tree-avl' ||
    kind.value === 'linked' ||
    !!player.canvasState?.elementIds,
)
// Only a deliberate step back retraces a move. Seeking and previews stay static.
const reverseRequest = shallowRef(null)
const steppingBack = ref(false)
const codeStepSpeed = computed(() => {
  if (reducedMotion.value || previewing.value || contextIndex.value !== null) return 0
  const request = player.motionRequest
  return steppingBack.value || (request && !request.replay) ? player.speed : 0
})
player.$onAction(({ name }) => {
  // 只有明确的上一步才能撤销一次写入。相邻的拖动定位与恢复也是跳转。
  if (name === 'stepBack') steppingBack.value = !player.atStart
  else if (
    ['stepForward', 'seek', 'load', 'loadFrames', 'play', 'replayFrame', 'release'].includes(name)
  )
    steppingBack.value = false
  // 正式播放、单步或跳转接管当前位置。代码反查会在 seek 返回时恢复原点。
  if (
    !target.value &&
    !trackPractice.value &&
    ['play', 'stepForward', 'stepBack', 'seek'].includes(name)
  ) {
    lineOrigin.value = null
  }
  // 系统偏好已切换时，下一次点击可能早于媒体查询的 change 通知。
  syncMotionPreference()
  if (name === 'setSpeed' || name === 'tick') return
  reverseRequest.value = null
  if (name !== 'stepBack' || !player.canvasState?.elementIds || player.atStart) return
  const reverse = describeFrameChange(player.canvasState, player.frames[player.cursor - 1].state)
  if (reverse?.moves) reverseRequest.value = { reverse }
})
const motion = shallowRef(null)
let lastRequestAt = -Infinity
let motionEndsAt = 0

watch(
  [
    () => reverseRequest.value ?? player.motionRequest,
    visibleCanvas,
    reducedMotion,
    previewing,
    () => player.cursor,
  ],
  ([request, visible, reduced, , cursor], [previous, , , , previousCursor]) => {
    const now = performance.now()
    const skipMotion = now < motionEndsAt || now - lastRequestAt < 180
    motion.value = null
    motionEndsAt = 0
    if (previewing.value || !request || request === previous) {
      lastRequestAt = -Infinity
      return
    }
    // 同一轮渲染可能合并多次点击，跨帧时直接呈现最终快照。
    if (!request.replay && Math.abs(cursor - previousCursor) !== 1) return
    lastRequestAt = now
    const transition = request.reverse ?? change.value
    if (!visible || reduced || !transition || (skipMotion && !request.replay)) return
    // 仅移动指针时，节流窗口与标签同步。交换、区间收缩仍按各自的节奏播放。
    const pointerDuration = Math.max(140, 200 / Math.max(1, player.speed))
    const pointerOnly =
      player.canvasState?.kind === 'array' &&
      transition.pointers?.length &&
      !transition.range &&
      !transition.stackQueue &&
      !transition.moves
    const duration = pointerOnly
      ? pointerDuration
      : (player.canvasState?.rotation
          ? 610
          : transition.moves
            ? bubble.value
              ? 700
              : 560
            : motionLessons.has(player.algoKey)
              ? 480
              : 340) / Math.max(1, player.speed)
    motionEndsAt = now + duration
    motion.value = {
      duration,
      pointerDuration,
      reverse: !!request.reverse,
      moves: transition.moves,
      stagedId:
        player.algoKey === 'linked-list-insert'
          ? player.frames[player.cursor - 1]?.state.newId
          : null,
    }
  },
)

function syncMotionPreference() {
  systemReducedMotion.value = motionPreference.matches
}

watch(
  [
    () => player.cursor,
    () => player.frames,
    () => player.algoKey,
    visibleCanvas,
    narrow,
    practicing,
  ],
  ([cursor, frames, key], [prevCursor, prevFrames]) => {
    // Lomuto 在首帧重新创建时游标仍为 0。撤销数据抽屉的滚动，露出柱顶的原下标。
    const createdLomuto = key === 'quick-sort-lomuto' && dataOpen.value && frames !== prevFrames
    if (cursor !== prevCursor || createdLomuto) resetPaneScroll()
    schedulePaneScroll()
  },
  { flush: 'post' },
)

watch(
  canvasPane,
  (el, _, onCleanup) => {
    if (!el) return
    const resizeObserver = new ResizeObserver(updatePaneScroll)
    resizeObserver.observe(el)
    const mutationObserver = new MutationObserver(schedulePaneScroll)
    mutationObserver.observe(el, {
      childList: true,
      subtree: true,
      attributeFilter: ['class', 'open', 'hidden', 'aria-expanded'],
    })
    updatePaneScroll()
    onCleanup(() => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
    })
  },
  { flush: 'post' },
)

onMounted(() => {
  window.addEventListener('tuzhan:inspect', onTourStart)
  window.addEventListener('keydown', onKey)
  mq?.addEventListener?.('change', syncNarrow)
  motionPreference.addEventListener('change', syncMotionPreference)
})
onBeforeUnmount(() => {
  window.removeEventListener('tuzhan:inspect', onTourStart)
  window.removeEventListener('keydown', onKey)
  mq?.removeEventListener?.('change', syncNarrow)
  motionPreference.removeEventListener('change', syncMotionPreference)
  cancelAnimationFrame(scrollRequest)
  player.release()
})
</script>

<template>
  <div
    class="wb"
    :class="{
      'wb--bubble': bubble && !isBfs,
      'wb--compact-nav': (bubble || pointerRows > 0) && !isBfs,
      'wb--linked': linked && !isBfs,
      'wb--still': reducedMotion,
      'wb--bfs': isBfs,
      'wb--practice': practicing,
      'wb--preset': presetPractice,
    }"
  >
    <AlgoSidebar />

    <BfsLab
      v-if="isBfs"
      :return-to="returnTo"
      :catalog-retry="catalogRetry"
      :reduced-motion="reducedMotion"
      :system-reduced-motion="systemReducedMotion"
      @reduce="ui.setReducedMotion"
    />
    <section
      v-else-if="invalidQuizLink"
      class="wb__stage wb__invalid"
      aria-labelledby="quiz-link-title"
    >
      <h1 id="quiz-link-title">无法恢复这道练习</h1>
      <p>链接缺少题目信息或已失效。你可以重新选题，或打开本课演示。</p>
      <RouterLink class="btn btn--primary" :to="{ name: 'practice' }">返回练习</RouterLink>
      <RouterLink class="btn btn--ghost" :to="route.path" replace>打开本课演示</RouterLink>
    </section>
    <section v-else class="wb__stage" data-workbench-stage>
      <header class="wb__bar">
        <div class="wb__title-wrap">
          <div class="wb__context">
            <RouterLink class="wb__back" :to="returnTo"
              ><ArrowLeft v-if="!narrow" :size="15" aria-hidden="true" />{{
                routeTrack && !catalogRetry ? '返回练习' : '返回目录'
              }}</RouterLink
            >
            <span v-if="presetPractice || (fixedExample && !routeTrack)">固定示例</span>
          </div>
          <div class="wb__title-line">
            <span v-if="!narrow" class="wb__category"
              >{{ algo?.categoryName }} <ChevronRight :size="14" aria-hidden="true"
            /></span>
            <h1 class="wb__title">{{ algo?.name || '未找到该算法' }}</h1>
            <LessonIntro
              v-if="algo && !trackPractice"
              :lesson="algo"
              :input-label="inputLabel"
              :fixed="!!fixedExample && !routeTrack"
              :playing="player.playing"
              :track="player.frames"
              @pause="player.pause()"
              @resume="player.play()"
            />
            <span v-if="!supported" class="wb__todo">待接入</span>
            <button
              v-if="lessonPrediction"
              ref="predictButton"
              type="button"
              class="btn btn--primary wb__predict"
              :title="
                '定位到第 ' + (lessonPrediction.reach + 1) + ' 步进行预测，结束后可回到当前进度'
              "
              @click="openCoursePrediction"
            >
              {{
                coursePresets.length
                  ? '预测练习'
                  : lessonPrediction.slug === 'linked-list-insert'
                    ? '预测链表改线'
                    : '首轮归位预测'
              }}
            </button>
          </div>
        </div>

        <div class="wb__tools">
          <div v-if="narrow" class="wb__seg" role="group" aria-label="切换画布与代码">
            <button
              type="button"
              :class="{ 'is-on': pane === 'canvas' }"
              :aria-pressed="pane === 'canvas'"
              @click="pane = 'canvas'"
            >
              画布
            </button>
            <button
              type="button"
              :class="{ 'is-on': pane === 'code' }"
              :aria-pressed="pane === 'code'"
              @click="showCode"
            >
              代码
            </button>
            <button
              v-if="bubble"
              type="button"
              aria-label="前后对照"
              :aria-pressed="comparingFrames"
              :class="{ 'is-on': comparingFrames }"
              @click="showComparison"
            >
              对照
            </button>
          </div>

          <button
            v-if="narrow && !practicing && lineOrigin !== null && !target"
            type="button"
            class="wb__return"
            :aria-label="'返回第 ' + (lineOrigin + 1) + ' 帧'"
            @click="restoreLine"
          >
            <Undo2 :size="15" />第 {{ lineOrigin + 1 }} 帧
          </button>
          <select
            v-if="bubble"
            class="wb__mode"
            aria-label="演示模式"
            :value="player.detailed ? 'detail' : 'fast'"
            @change="switchMode"
          >
            <option value="fast">{{ narrow ? '快速' : '快速模式' }}</option>
            <option value="detail">{{ narrow ? '精讲' : '精讲模式' }}</option>
          </select>
          <SortComparison
            v-if="!trackPractice && ['bubble-sort', 'quick-sort-lomuto'].includes(player.algoKey)"
            :values="player.values"
            @inspect="player.pause()"
          />
          <button
            v-if="supported && !fixedExample && !routeTrack && !courseSession"
            class="wb__pill"
            type="button"
            aria-label="自定义数据"
            :aria-expanded="dataOpen"
            ref="dataTrigger"
            aria-controls="demo-inputs"
            @click="toggleData"
          >
            {{ inputLabel }} <ChevronDown :size="13" aria-hidden="true" />
          </button>
          <ActionButton
            v-if="!narrow"
            class="wb__expand"
            :icon="zoomed ? Minimize2 : Maximize2"
            caption="never"
            :label="zoomed ? '还原布局' : '扩大画布'"
            :aria-pressed="zoomed"
            @click="toggleZoom"
          />
          <WorkbenchFullscreen v-if="!narrow" />
          <button
            v-if="canScrollMore"
            class="wb__scroll-cue"
            type="button"
            aria-controls="workbench-canvas-pane"
            aria-label="还有内容，向下滑"
            @click="scrollPaneDown"
          >
            <ChevronDown :size="14" aria-hidden="true" />
            <span>向下滑</span>
          </button>
        </div>
      </header>

      <div class="wb__study">
        <div
          class="wb__workspace"
          data-workbench-region="workspace"
          :style="{ '--canvas-share': canvasShare + '%' }"
          :class="{ 'wb__workspace--expanded': zoomed }"
        >
          <div
            v-show="visibleCanvas"
            id="workbench-canvas-pane"
            ref="canvasPane"
            class="wb__pane"
            :class="{
              'wb__pane--network': canvasMeta?.canvas === 'network' && dataOpen && !courseSession,
              'wb__pane--guided': algo?.learningMode === 'guided' && !practicing && !target,
              'wb__pane--pointers':
                (pointerRows > 0 || canvasState?.expression) && !practicing && !target,
            }"
            @scroll.passive="updatePaneScroll"
          >
            <div v-if="player.algoKey === 'tree-binary-link'" class="wb__traversal">
              <select
                aria-label="遍历方式"
                :value="traversal"
                @change="changeTraversal($event.target.value)"
              >
                <option value="pre">先序</option>
                <option value="in">中序</option>
                <option value="post">后序</option>
                <option value="level">层序</option>
              </select>
              <button type="button" :aria-pressed="walkCursor !== null" @click="toggleWalk">
                {{ walkCursor === null ? '自己走一遍' : '退出练习' }}
              </button>
              <button
                v-if="walkCursor !== null && player.canvasState.visited.length"
                type="button"
                @click="undoVisit"
              >
                撤回一步
              </button>
              <span v-else>{{ rules[traversal] }}</span>
              <strong v-if="walkCursor !== null" role="status">{{ walkFeedback }}</strong>
            </div>
            <div v-if="bubble && displayState" class="studio-legend">
              <strong
                >{{ bubblePhase
                }}<small v-if="displayState.arr.some((v) => v < 0)"> · 柱高按绝对值</small></strong
              >
              <span v-if="displayState.sorted.length"
                ><Check :size="15" aria-hidden="true" />已归位
                {{ displayState.sorted.length }} 项</span
              >
            </div>
            <div v-if="linked && displayState" class="linked-legend">
              <strong>{{ linkedPhase }}</strong>
              <span>引用写入 {{ linkedWrites }} 次</span>
            </div>
            <div
              class="wb__canvas"
              :class="[
                `is-${palette}`,
                {
                  'is-reduced': reducedMotion,
                  'wb__canvas--sort': kind === 'array',
                  'wb__canvas--pointers': pointerRows > 0,
                  'wb__canvas--three-rows': pointerRows === 3,
                  'wb__canvas--heap': player.algoKey === 'heap-sort',
                  'wb__canvas--detail':
                    displayState?.layout === 'mst' || displayState?.avl || displayState?.traversal,
                },
              ]"
            >
              <div ref="canvasSurface" class="wb__canvas-inner" data-workbench-region="canvas">
                <div
                  v-if="player.algoKey === 'binary-search' && canvasState?.note"
                  class="wb__search-note"
                >
                  {{ canvasState.note }}
                </div>
                <VisualCanvas
                  :studio="bubble || linked"
                  :pointer-rows="pointerRows"
                  :previewing="previewing"
                  zoomable
                  :key="player.algoKey"
                  :interactive="(choosing && !presetPractice) || !practicing"
                  :visiting="walkCursor !== null"
                  @select="pickCanvas"
                  :selection="selection"
                  :prediction="
                    choosing && !presetPractice
                      ? { source: linkedSource, target: picked, choice, options: linkChoices }
                      : null
                  "
                  @inspect="player.pause()"
                  :kind="kind"
                  :state="canvasState"
                  :empty="!supported"
                  :change="change"
                  :motion="contextIndex === null ? motion : contextMotion"
                />
              </div>
            </div>

            <ObjectHistory
              :cursor="displayCursor"
              v-if="target && !practicing"
              :target="target"
              @close="closeObjectHistory"
              @code="showCode"
              @edit="editValues"
            />
            <FrameVariables
              :cursor="displayCursor"
              v-if="supported && (!practicing || !choosing)"
              :narrow="narrow"
              :reduced="reducedMotion || previewing || !visibleCanvas"
              :stepping-back="steppingBack"
              :previewing="previewing || contextIndex !== null"
            >
              <template v-if="(bubble || linked) && narrow && bubbleStatement" #preview>
                <button
                  class="studio-line"
                  type="button"
                  @click="showCode"
                  :aria-label="'查看代码第 ' + bubbleStatement.line + ' 行 ' + bubbleStatement.text"
                >
                  <Code2 :size="15" aria-hidden="true" /><code>{{ bubbleStatement.text }}</code>
                </button>
              </template>
            </FrameVariables>
            <div v-if="choosing && !presetPractice" class="wb__prompt" role="status">
              <template v-if="kind === 'linked'">
                选择 next 指向的节点，虚线显示你的预测。
                <button type="button" :aria-pressed="choice === 'NULL'" @click="choice = 'NULL'">
                  接 NULL
                </button>
              </template>
              <template v-else>点柱子或下标选定基准位置，提交前可改选。</template>
            </div>
            <Teleport defer to="#workbench-detail" :disabled="narrow">
              <div
                v-if="supported && displayFrame?.desc"
                ref="stepDetail"
                class="wb__step"
                :class="{ 'wb__step--expression': player.algoKey === 'stack-expression' }"
                tabindex="-1"
                :aria-live="player.playing || previewing ? 'off' : 'polite'"
              >
                <span v-if="!narrow && !bubble && !linked" class="wb__action-label">当前操作</span>
                <p class="wb__desc">
                  <strong v-if="contextIndex !== null" class="wb__event"
                    >{{
                      contextIndex < player.cursor
                        ? '上一步'
                        : contextIndex === player.cursor
                          ? '当前步'
                          : '下一步'
                    }}
                    ·
                  </strong>
                  <label
                    v-if="narrow && !practicing && milestones.length"
                    class="wb__jump"
                    title="跳到关键步骤"
                  >
                    <span class="wb__desc-idx">{{ displayCursor + 1 }}</span>
                    <ChevronDown :size="13" aria-hidden="true" />
                    <select aria-label="跳到关键步骤" @change="jumpMilestone">
                      <option value="">关键步骤</option>
                      <option v-for="mark in milestones" :key="mark.index" :value="mark.index">
                        第 {{ mark.index + 1 }} 帧 · {{ mark.label }}
                      </option>
                    </select>
                  </label>
                  <span v-else-if="!bubble" class="wb__desc-idx">{{ displayCursor + 1 }}</span>
                  <strong
                    v-if="!bubble && !narrow && !practicing && displayFrame.milestone"
                    class="wb__event"
                    >{{ displayFrame.milestone.label }} ·
                  </strong>
                  <StepReason
                    v-if="
                      algo?.learningMode === 'guided' &&
                      !trackPractice &&
                      !(
                        player.algoKey === 'linked-list-insert' &&
                        linkedSetup.mode === 'wrong-order'
                      )
                    "
                    :text="displayFrame.desc"
                    :action="displayFrame.action?.kind"
                    :frame="displayFrame"
                    :committed-frame="player.frame"
                  />
                  <template v-else>{{ bubble ? bubbleReason : displayFrame.desc }}</template>
                  <template v-if="displayState?.tied">
                    <button
                      v-for="v in displayState.tied.filter((v) => v !== displayState.current)"
                      :key="v"
                      type="button"
                      class="wb__example"
                      @click="changeTie(v)"
                    >
                      改为先选 {{ v }}
                    </button>
                  </template>
                </p>
                <button
                  v-if="bubble && !narrow"
                  type="button"
                  class="studio-compare"
                  @click="comparingFrames && !zoomed ? showCode() : showComparison()"
                >
                  <Code2 v-if="comparingFrames && !zoomed" :size="16" aria-hidden="true" />
                  <ArrowLeftRight v-else :size="16" aria-hidden="true" />
                  {{ comparingFrames && !zoomed ? '返回代码' : '前后对照' }}
                </button>
                <p v-if="!bubble && change?.text" class="wb__diff">
                  <span v-if="!previewing && player.motionRequest?.replay">重看本步 · </span
                  >{{ change.text
                  }}<span v-if="change.links?.some((link) => link.from != null)">
                    · 虚线为原连接</span
                  >
                </p>
              </div>
            </Teleport>
            <LessonSummary
              v-if="summary && !previewing && contextIndex === null"
              :slug="player.algoKey"
              :result="summary"
              :can-predict="!!lessonPrediction"
              @predict="openCoursePrediction"
              :can-review="reviewIndex >= 0"
              @review="reviewKeyStep"
            />
            <p v-if="!supported" class="wb__hint">该算法还没有接入演示数据</p>
            <template v-if="!routeTrack">
              <Transition name="wb-drawer" :css="!reducedMotion" @after-enter="revealData">
                <LinkedInsertInputBar
                  :key="sessionKey"
                  :initial="linkedSetup"
                  v-if="route.params.slug === 'linked-list-insert'"
                  id="demo-inputs"
                  v-show="dataOpen && !courseSession"
                  @applied="applyLinkedSetup"
                />
                <GraphInput
                  v-else-if="canvasMeta?.canvas === 'network'"
                  :key="sessionKey"
                  id="demo-inputs"
                  :lesson="player.algoKey"
                  :initial="canvasMeta.def"
                  :open="dataOpen"
                  v-show="dataOpen && !courseSession"
                  @close="closeDraft"
                />
                <TreeInput
                  v-else-if="canvasMeta?.canvas === 'binary'"
                  :key="sessionKey"
                  id="demo-inputs"
                  :initial="canvasMeta.def[0]"
                  :open="dataOpen"
                  v-show="dataOpen && !courseSession"
                  @apply="applyTree"
                  @close="closeDraft"
                />
                <MatrixInput
                  v-else-if="matrixInput"
                  :key="sessionKey"
                  :kind="canvasMeta.canvas"
                  id="demo-inputs"
                  v-show="dataOpen && !courseSession"
                  @close="closeDraft"
                />
                <CanvasDraft
                  v-else-if="canvasMeta?.canvas"
                  :key="sessionKey"
                  :meta="canvasMeta"
                  id="demo-inputs"
                  v-show="dataOpen && !courseSession"
                  @close="closeDraft"
                />
                <LessonFields
                  v-else-if="lessonForm"
                  :form="lessonForm"
                  :key="sessionKey"
                  id="demo-inputs"
                  v-show="dataOpen && !courseSession"
                />
                <DataInputBar
                  @close="closeDraft"
                  :key="sessionKey"
                  ref="dataBar"
                  v-else-if="supported && player.algoKey !== 'tree-binary-link'"
                  id="demo-inputs"
                  v-show="dataOpen && !courseSession"
                />
              </Transition>
            </template>
          </div>

          <WorkbenchSplit
            v-if="!narrow"
            :reset-value="defaultShare"
            :inert="zoomed"
            v-model="canvasShare"
            @drag-start="resizingSplit = true"
            @change="!resizingSplit && saveSplit()"
            @drag-end="finishSplit"
          />
          <div
            v-show="!narrow || visibleCode || comparingFrames"
            :inert="zoomed"
            class="wb__listing"
            data-workbench-region="code"
          >
            <BubbleCompare v-if="comparingFrames" :frames="player.frames" :cursor="displayCursor" />
            <CodePanel
              v-model:language="language"
              ref="listing"
              :cursor="displayCursor"
              :frames="player.frames"
              @visit="visitLine"
              @inspect="player.pause()"
              v-show="!comparingFrames && (!narrow || visibleCode)"
              class="wb__code"
              :visible="visibleCode"
              :step-speed="codeStepSpeed"
              :lesson="String(route.params.slug)"
              :lines="player.codeLines"
              :current-line="supported ? (displayFrame?.line ?? -1) : -1"
            >
              <button v-if="editorExample" type="button" class="wb__example" @click="openExample">
                用当前数据试 JS
              </button>
            </CodePanel>
            <nav
              v-if="!comparingFrames && !narrow && !practicing && occurrences.length && !target"
              class="wb__visits"
              :aria-label="bubble ? '当前行执行记录' : '当前行关联帧'"
            >
              <button
                type="button"
                :disabled="previewing || occurrence <= 0"
                @click="locate(occurrences[occurrence - 1])"
              >
                <ChevronLeft :size="15" /> {{ bubble ? '上次执行' : '上一关联帧' }}
              </button>
              <span aria-live="off" :title="bubble ? '当前行第几次执行' : '当前行对应的教学帧'"
                ><template v-if="bubble"
                  >本行第 {{ occurrence + 1 }} 次，共 {{ occurrences.length }} 次</template
                ><template v-else
                  >关联帧 {{ occurrence + 1 }} / {{ occurrences.length }}</template
                ></span
              >
              <button
                v-if="lineEnd && occurrences.length > 1"
                type="button"
                @click="locate(occurrences[0])"
              >
                回到首次
              </button>
              <button
                v-else
                type="button"
                :disabled="previewing || occurrence >= occurrences.length - 1"
                @click="locate(occurrences[occurrence + 1])"
              >
                {{ bubble ? '下次执行' : '下一关联帧' }}<ChevronRight :size="15" />
              </button>
            </nav>
          </div>
        </div>
        <div
          id="workbench-detail"
          :class="{ 'wb__detail--sort': pointerRows > 0 && canvasState?.elementIds }"
        ></div>
        <PracticeQuiz
          v-model:selected="choice"
          :outcome="outcome"
          v-if="practicing && trackPractice"
          :key="attemptId"
          ref="quizPanel"
          class="wb__quiz"
          :title="trackPractice.question.title"
          :question="trackPractice.question"
          :incorrect-feedback="
            trackPractice.question.optionFeedback?.[answer]
              ? '正确答案是 ' +
                trackPractice.question.answer +
                '。' +
                trackPractice.question.optionFeedback[answer]
              : undefined
          "
          :answer="answer"
          :at-checkpoint="player.cursor === trackPractice.question.reach"
          :next-to="!courseSession && nextQuiz ? trackQuizLocation(nextQuiz) : undefined"
          :next-label="courseSession && !presetPractice ? '继续演示' : '换一题'"
          @submit="submitPrediction"
          @checkpoint="player.seek(trackPractice.question.reach)"
          @replay="replayAnswer"
          @close="closePrediction"
          @next="nextPrediction"
        />
      </div>
      <PlayerControls
        :context-enabled="!trackPractice && !target && walkCursor === null"
        @context="contextIndex = $event"
        @preview="previewIndex = $event"
        @commit="previewIndex = null"
        @cancel="previewIndex = null"
        v-if="supported && player.total"
        docked
        :show-replay="showReplay"
        :can-replay="!!change"
        :limited="practicing && answer === null"
        :answer-ready="!!choice"
        @answer="quizPanel?.focusAnswer()"
        :reduced-motion="reducedMotion"
        :system-reduced-motion="systemReducedMotion"
        @reduce="ui.setReducedMotion"
      >
        <template #marks v-if="!narrow && !practicing && milestones.length">
          <span class="wb__marks" aria-hidden="true">
            <i
              v-for="m in timelineMarks"
              :key="m.index"
              :class="{ past: m.index <= displayCursor }"
              :style="{ left: (100 * m.index) / Math.max(1, player.total - 1) + '%' }"
            />
          </span>
        </template>
        <template #navigation v-if="!narrow && !practicing">
          <button
            v-if="lineOrigin !== null && !target"
            type="button"
            class="wb__return"
            @click="restoreLine"
          >
            <Undo2 :size="15" />返回第 {{ lineOrigin + 1 }} 帧
          </button>
          <span v-if="lineEnd && !target" role="status" class="wb__end">{{
            bubble ? '已到本行最后一次执行' : '已到本行最后一个关联帧'
          }}</span>
          <div
            v-if="bubble && milestones.length"
            class="wb__filters"
            role="group"
            aria-label="筛选关键步骤"
          >
            <button
              v-for="kind in eventKinds"
              :key="kind"
              type="button"
              :aria-pressed="eventFilter === kind"
              :disabled="!milestones.some((m) => m.kind === kind)"
              :title="
                kind === '比较' && !player.detailed
                  ? '切换精讲模式查看逐次比较'
                  : '再次点击取消筛选'
              "
              @click="eventFilter = eventFilter === kind ? '' : kind"
            >
              {{ kind }}
            </button>
          </div>
          <label v-if="milestones.length" class="wb__jump"
            ><ListTree :size="15" />关键步骤<ChevronDown :size="14" />
            <select aria-label="跳到关键步骤" @change="jumpMilestone">
              <option value="">关键步骤</option>
              <option v-for="mark in filteredMarks" :key="mark.index" :value="mark.index">
                第 {{ mark.index + 1 }} 帧 · {{ mark.label }}
              </option>
            </select>
          </label>
        </template>
        <template #settings>
          <label class="wb__color"
            >画布配色<select v-model="palette" aria-label="画布配色">
              <option v-for="p in palettes" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select></label
          >
        </template>
      </PlayerControls>
    </section>
  </div>
</template>

<style scoped>
.wb {
  display: flex;
  height: 100%;
  min-height: 0;
  background: var(--bg1);
  overflow: hidden;
}

.wb__predict {
  white-space: nowrap;
  min-height: 36px;
  margin-inline-start: auto;
}

/* 画布 + 提示 + 数据条这一层：手机上可以整块收起，标题栏留在外面 */
.wb__pane > .lesson-summary {
  margin: 0 10px 8px;
}
.wb__pane:has(> .di--list:not([style*='display: none'])) > :not(#demo-inputs) {
  visibility: hidden;
  pointer-events: none;
}
.wb__pane.wb__pane--network {
  overflow: clip;
}
.wb__pane--network > :not(#demo-inputs) {
  visibility: hidden;
  pointer-events: none;
}
.wb__pane {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scroll-padding-block: 8px;
}

.wb__invalid {
  align-items: center;
  text-align: center;
  padding: 32px 16px;
  gap: 16px;
  overflow: auto;
}
.wb__stage {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.wb__study {
  display: contents;
}
.wb__workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(270px, min(38%, var(--code-w)));
  flex: 1;
  min-height: 0;
}

.wb__workspace--expanded {
  grid-template-columns: minmax(0, 1fr);
}

.wb__prompt {
  padding: 4px 14px;
  background: var(--primary-soft);
  color: var(--text2);
  font-size: 13px;
}
.wb__prompt button {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--primary);
  color: var(--text1);
}
.wb__prompt button[aria-pressed='true'] {
  background: var(--tab-on-bg);
  color: var(--tab-on-fg);
}
.wb__quiz {
  flex: none;
  margin: 0.35rem 0.75rem;
  max-height: 38dvh;
  overflow: auto;
}

/* ---------- 标题行 ---------- */
.wb__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 14px;
  flex: none;
}

.wb__example {
  border-radius: 7px;
  border: 1px solid var(--primary-line);
  color: var(--primary-deep);
  background: var(--primary-soft);
  font-size: 12px;
  padding: 4px 7px;
  min-height: 32px;
  cursor: pointer;
  white-space: nowrap;
}
.wb__traversal {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 10px;
  padding: 0 12px 6px;
  font-size: 13px;
}
.wb__traversal :is(select, button) {
  min-height: 36px;
  padding: 4px 9px;
  color: var(--primary-deep);
  background: var(--primary-soft);
  border: 1px solid var(--primary-line);
  border-radius: 8px;
  cursor: pointer;
}
.wb__traversal strong {
  flex-basis: 100%;
  color: var(--primary-deep);
}
.wb__title-wrap {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.wb__context {
  display: flex;
  gap: 10px;
  align-items: center;
  color: var(--text2);
  font-size: 12px;
}
.wb__back {
  color: var(--primary-deep);
  font-size: 0.82rem;
  width: fit-content;
}

.wb__back:hover {
  text-decoration: underline;
}

.wb__title-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.wb__title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.wb__todo {
  flex: none;
  padding: 1px 6px;
  border: 1px dashed var(--border);
  border-radius: 3px;
  font-size: 11px;
  color: var(--text3);
}

.wb__tools {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.wb__mode,
.wb__filters button {
  color: var(--text2);
  background: var(--bg1);
  border: 1px solid var(--border-soft);
  border-radius: 7px;
  min-height: 30px;
  padding: 3px 6px;
  font-size: 13px;
  cursor: pointer;
}
.wb__mode {
  color: var(--primary-deep);
  background: var(--primary-soft);
}
.wb__mode option {
  background: var(--bg1);
}
.wb__filters {
  display: flex;
  gap: 3px;
  flex: none;
}
.wb__filters button[aria-pressed='true'] {
  background: var(--primary-soft);
  color: var(--primary-deep);
  border-color: var(--primary);
}
.wb__filters button:disabled {
  opacity: 0.52;
  cursor: default;
}
@media (max-width: 900px) {
  .wb__mode {
    font-size: 12px;
    padding: 0 2px;
  }
}
.wb__color {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 36px;
  font-size: 0.86rem;
}
.wb__color select {
  min-height: 32px;
  padding-inline: 5px;
}
.wb__pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: 4px;
  font-size: 12.5px;
  color: var(--text1);
  background: var(--bg1);
  white-space: nowrap;
  transition: border-color 0.2s ease;
}

.wb__pill:hover {
  border-color: var(--primary);
  color: var(--primary);
}

/* ---------- 画布 ---------- */
/* 画布底色与编辑器页同源（--am-bg 深紫）。
 * 原来这里是图码的 #1362e8 亮蓝，占屏一半、跟紫主色打架，全站最刺眼的一块 */
.wb__canvas {
  position: relative;
  flex: 1;
  min-height: 170px;
  margin: 0 10px 8px;
  border-radius: 14px;
  overflow: hidden;
  background-color: var(--am-bg);
  --quiet-grid: color-mix(in srgb, var(--am-grid) 50%, transparent);
  background-image:
    linear-gradient(var(--quiet-grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--quiet-grid) 1px, transparent 1px);
  background-size: 32px 32px;
}

.wb__canvas.is-auto {
  background: var(--bg2);
  box-shadow: inset 0 0 0 1px var(--border);
}
.wb__canvas.is-plum {
  background-color: #241a45;
}

.wb__canvas.is-slate {
  background-color: #1f2126;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.025) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.025) 1px, transparent 1px);
  background-size: 32px 32px;
}

.wb__canvas-inner {
  position: absolute;
  inset: 0;
  transform-origin: center center;
  transition: transform 0.2s ease;
}

.wb__canvas.is-reduced :deep(*) {
  transition: none !important;
}

/* 步骤说明 */
.wb__step {
  flex: none;
  min-width: 0;
  padding: 4px 14px 9px;
  overflow-wrap: anywhere;
}

.wb__desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--text2);
}

.wb__desc-idx {
  display: inline-block;
  min-width: 16px;
  margin-right: 6px;
  padding: 0 4px;
  border-radius: 3px;
  background: var(--primary-soft);
  color: var(--primary-deep);
  font-family: var(--font-mono);
  font-size: 11px;
  text-align: center;
}

.wb__jump {
  position: relative;
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
  background: var(--primary-soft);
  color: var(--primary-deep);
  border-radius: 4px;
  margin-right: 4px;
  padding-right: 3px;
}
.wb__jump .wb__desc-idx {
  margin-right: 0;
  background: transparent;
}
.wb__jump:focus-within {
  outline: 2px solid var(--primary);
}
.wb__jump select {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  cursor: pointer;
  opacity: 0;
}

.wb__diff {
  margin: 4px 0 0;
  padding: 5px 7px;
  border-inline-start: 2px solid var(--primary);
  border-radius: 3px;
  background: var(--primary-soft);
  color: var(--text1);
  font: 0.78rem/1.4 var(--font-mono);
}

/* 右下工具栏 */
.wb__hint {
  margin: 0;
  padding: 10px 14px;
  font-size: 12.5px;
  color: var(--text3);
  border-top: 1px solid var(--border);
}

/* ---------- 代码面板 ---------- */
.wb__code {
  min-width: 0;
  min-height: 0;
}

.wb__seg {
  display: none;
}

.wb__scroll-cue {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 28px;
  flex: none;
  padding: 4px 8px;
  border: 1px solid var(--primary-line);
  border-radius: 999px;
  background: var(--bg2);
  color: var(--primary-deep);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.wb__scroll-cue:hover {
  border-color: var(--primary);
  background: var(--bg1);
}

@media (max-width: 900px) {
  /* 窄屏压缩顶部标题区：返回与标题同排、操作栏紧随其下，把垂直空间留给画布与步骤说明 */
  .wb__bar {
    flex-wrap: wrap;
    gap: 5px 8px;
    padding: 6px 12px;
  }

  .wb__title-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1 1 100%;
    min-width: 0;
  }

  .wb__back {
    flex: none;
    white-space: nowrap;
    font-size: 12px;
  }

  .wb__title-line {
    flex: 1;
    gap: 6px;
  }

  .wb__title {
    font-size: 15px;
  }

  .wb__predict {
    min-height: 30px;
    padding: 4px 10px;
    font-size: 12px;
  }

  .wb__tools {
    width: 100%;
    justify-content: flex-start;
  }

  .wb__pill {
    margin-left: auto;
    height: 26px;
    font-size: 12px;
    padding: 0 9px;
  }

  .wb__workspace {
    display: flex;
  }

  /* 窄屏按 16:9 附近比例收紧画布高度，去除上下大块留白，让说明默认完整留在可视区内 */
  .wb__canvas {
    flex: none;
    min-height: 150px;
    height: clamp(150px, 29.5dvh, 260px);
    margin: 0 10px 4px;
  }

  .wb__step {
    padding: 5px 12px 7px;
  }

  /* 三行归约变量与两行步骤说明同时显示，给播放器上沿留出空间。 */
  .wb__step--expression {
    padding-block: 3px;
  }

  .wb__desc {
    font-size: 12px;
    line-height: 1.48;
  }

  .wb__diff {
    margin-top: 4px;
    padding: 4px 7px;
    font-size: 11.5px;
    line-height: 1.38;
  }

  .wb--practice .wb__study {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: auto;
    scroll-padding-block: 8px;
    overscroll-behavior: contain;
  }
  .wb--practice .wb__workspace,
  .wb--practice .wb__pane {
    display: contents;
  }
  .wb--practice .wb__code {
    flex: none;
    height: 36dvh;
  }
  .wb--practice .wb__canvas {
    min-height: 140px;
    height: clamp(140px, 24dvh, 220px);
    margin-bottom: 4px;
  }
  /* 仅放大固定练习的 SVG 标注，避免密集自定义输入互相遮挡。 */
  .wb--practice .wb__canvas--sort {
    min-height: 176px;
  }
  .wb--practice:not(.wb--preset) .wb__canvas :deep(.cv__barnum) {
    font-size: 42px;
    font-weight: 700;
  }
  .wb--practice:not(.wb--preset) .wb__canvas :deep(.cv__idx) {
    font-size: 36px;
    fill: var(--cv-ink-90);
    transform: translateY(21px);
  }
  .wb--practice:not(.wb--preset) .wb__canvas :deep(.cv__ptr) {
    font-size: 20px;
  }
  .wb--practice:not(.wb--preset) .wb__canvas--sort :deep(.cv__ptr) {
    font-size: 34px;
    transform: translateY(70px);
  }
  .wb--practice:not(.wb--preset) .wb__canvas--sort :deep(.cv__ptrArrow) {
    transform: translateY(53px);
  }
  .wb--practice:not(.wb--preset) .wb__canvas :deep(.cv__val) {
    font-size: 25px !important;
    transform: translateY(3px);
  }
  .wb--practice .wb__canvas :deep(.cv__nil),
  .wb--practice .wb__canvas :deep(.cv__detached) {
    font-size: 19px;
  }
  .wb--practice .wb__quiz {
    max-height: none;
    overflow: visible;
    margin: 4px 10px;
  }
  .wb--practice .wb__step,
  .wb--practice .wb__pane > :deep(.values) {
    order: 2;
  }
  .wb--practice .wb__prompt {
    font-size: 12px;
    background: none;
  }
  .wb--practice .wb__prompt button {
    min-height: 36px;
  }
  .wb--practice .wb__quiz :deep(.guided-quiz__head h2) {
    font-size: 14px;
  }
  .wb--practice .wb__quiz :deep(.guided-quiz__head) {
    gap: 2px;
  }
  .wb--practice .wb__quiz :deep(legend) {
    font-size: 14px;
  }
  .wb--practice .wb__quiz :deep(.guided-quiz__options label) {
    padding: 4px 7px;
    font-size: 14px;
  }
  .wb--practice .wb__quiz :deep(.guided-quiz__options) {
    gap: 5px;
  }

  /* 分段开关：手机上只有它，没有别的入口能切到代码 */
  .wb__seg {
    display: flex;
    flex: none;
    gap: 2px;
    padding: 2px;
    border-radius: 999px;
    background: var(--primary-soft);
  }

  .wb__seg button {
    padding: 4px 11px;
    border: none;
    border-radius: 999px;
    background: none;
    font-size: 12px;
    color: var(--text2);
    cursor: pointer;
  }

  .wb__seg button.is-on {
    background: var(--bg2);
    color: var(--primary);
    font-weight: 600;
    box-shadow: var(--shadow-sm);
  }

  .wb__code {
    width: 100%;
    border-left: none;
    border-top: 1px solid var(--border);
  }
}

/* 手机横屏（如 640x360）：标题与工具并入单行，给画布工作区腾出足够可视高度 */
@media (max-width: 900px) and (max-height: 460px) {
  .wb__bar {
    flex-wrap: nowrap;
    padding: 3px 10px;
    gap: 8px;
  }

  .wb__title-wrap {
    flex: 1 1 auto;
  }

  .wb__tools {
    width: auto;
    flex: none;
    gap: 6px;
  }

  .wb__predict {
    min-height: 28px;
    padding: 2px 9px;
  }

  .wb__canvas {
    min-height: 112px;
    height: clamp(112px, 34dvh, 150px);
  }
  .wb__canvas--detail {
    min-height: 150px;
  }
}

@media (max-width: 900px) {
  .wb__tools:has(.wb__return) {
    max-width: 100%;
    flex-wrap: wrap;
  }
  .wb__return {
    display: inline-flex;
    align-items: center;
    flex: none;
    gap: 2px;
    min-height: 32px;
    padding: 0 4px;
    color: var(--primary-deep);
    background: var(--primary-soft);
    border-radius: 6px;
    font-size: 12px;
    white-space: nowrap;
  }
}

/* 让工具栏的高度不随滚动提示的出现而变化。 */
@media (max-width: 380px), (max-height: 460px) and (max-width: 900px) {
  .wb__tools {
    gap: 4px;
  }
  .wb__seg button {
    padding-inline: 7px;
  }
  .wb__tools :deep(.compare-trigger) {
    white-space: nowrap;
    flex: none;
    min-height: 30px;
    font-size: 12px;
    padding: 4px 6px;
  }
  .wb__pill,
  .wb__scroll-cue {
    padding-inline: 6px;
  }
}
/* 末帧优先保留画布和结论，变量明细仍可向下查看。 */
@media (max-width: 900px) {
  .wb__pane--guided:has(.lesson-summary) .wb__canvas {
    order: -3;
  }
  .wb__pane--guided:has(.lesson-summary) .wb__step {
    order: -2;
  }
  .wb__pane--guided .lesson-summary {
    order: -1;
  }
}
@media (max-width: 380px) and (max-height: 600px) {
  .wb__pane--guided .wb__canvas {
    height: clamp(110px, calc(100dvh - 436px), 150px);
    min-height: 0;
  }
  .wb__pane--guided .wb__step {
    padding: 3px 10px 5px;
  }
  .wb__pane--guided .wb__desc {
    line-height: 1.36;
  }
}
@media (min-width: 511px) and (max-width: 900px) and (max-height: 500px) {
  :is(.wb__pane--guided, .wb__pane--pointers) {
    display: grid;
    grid-template-columns: minmax(0, 0.97fr) minmax(0, 1.03fr);
    align-content: start;
    grid-template-rows: auto auto;
  }
  .wb__pane--pointers {
    grid-template-columns: minmax(0, 59fr) minmax(0, 41fr);
  }
  :is(.wb__pane--guided, .wb__pane--pointers) > * {
    grid-column: 1 / -1;
    min-width: 0;
  }
  :is(.wb__pane--guided, .wb__pane--pointers) .wb__canvas {
    grid-column: 1;
    grid-row: 1 / 3;
    height: clamp(92px, calc(100dvh - 217px), 210px);
    min-height: 0;
    margin-right: 0;
  }
  .wb__pane--pointers .wb__canvas {
    height: clamp(166px, calc(100dvh - 146px), 280px);
  }
  :is(.wb__pane--guided, .wb__pane--pointers) > :deep(.values) {
    grid-column: 2;
    grid-row: 2;
  }
  .wb__pane--guided:has(.lesson-summary:not(.expanded)) > :deep(.values) {
    grid-row: 3;
    grid-column: 1/-1;
  }
  .wb__pane--guided .lesson-summary.expanded {
    scroll-margin-top: -8px;
  }
  .wb__pane--guided .lesson-summary:not(.expanded) {
    grid-column: 2;
    grid-row: 2;
  }
  :is(.wb__pane--guided, .wb__pane--pointers) .wb__step {
    grid-column: 2;
    grid-row: 1;
    padding-block: 2px;
  }
  :is(.wb__pane--guided, .wb__pane--pointers) .wb__desc {
    line-height: 1.35;
  }
  :is(.wb__pane--guided, .wb__pane--pointers) .wb__diff {
    padding-block: 2px;
  }
}
/* 横屏的底部导航和播放栏高度随宽度变化，按剩余空间排版。 */
@media (min-width: 511px) and (max-width: 900px) and (max-height: 500px) {
  .wb__pane--pointers:has(.expression) {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-rows: auto minmax(40px, 1fr);
  }
  .wb__pane--pointers:has(.expression) .wb__canvas {
    height: auto;
    min-height: 0;
    margin-block: 0;
  }
  .wb__pane--pointers:has(.expression) > :deep(.values) {
    min-height: 0;
    align-self: start;
    max-height: 100%;
  }
}
/* 横屏需要同时容纳柱顶数值、下标和指针。折半查找还保留独立的区间说明。 */
@media (max-width: 900px) {
  .wb__pane .wb__canvas--pointers {
    min-height: 150px;
  }
  .wb--preset .wb__pane .wb__canvas--pointers {
    min-height: 136px;
    height: 136px;
  }
  .wb__pane .wb__canvas--three-rows {
    min-height: clamp(166px, calc(100dvh - 400px), 186px);
  }
}
.wb__search-note {
  display: none;
}
@media (max-width: 900px) {
  /* 提示留在可视区，不跟随长数组横向滚动或缩放。 */
  .wb__canvas-inner:has(.wb__search-note) {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
  }
  .wb__search-note {
    display: block;
    padding: 6px 40px 0;
    color: var(--cv-ink);
    text-align: center;
    font-size: 13px;
    line-height: 1.4;
  }
  .wb__search-note + :deep(.cvw .cv__note) {
    display: none;
  }
}
.wb__canvas.wb__canvas--heap {
  min-height: 312px;
}
@media (max-width: 900px) {
  .wb__canvas.wb__canvas--heap {
    height: clamp(232px, 37dvh, 365px);
    min-height: 232px;
    margin-bottom: 2px;
  }
  /* 堆图下保留两行说明和一行变化，避免字体度量差异让变化行贴到播放栏。 */
  .wb__pane:has(.wb__canvas--heap) .wb__step {
    padding-block: 3px;
  }
  .wb__pane:has(.wb__canvas--heap) .wb__diff {
    margin-top: 2px;
  }
}
@media (max-width: 900px) {
  /* 给图例与最后一排节点留出空间，避免在画布内部再纵向滚动。 */
  .wb__canvas:has(.phone, .small-tree, .compact, .naive, .expression) {
    min-height: 184px;
  }
  .wb__canvas:has(.cv.small) {
    min-height: 142px;
  }
  .wb__canvas:has(.small.chain) {
    min-height: 208px;
  }
}

.wb__listing {
  display: contents;
}
#workbench-detail:empty {
  display: none;
}
@media (min-width: 901px) {
  .wb__stage {
    background: var(--bg1);
    --rail: 14px;
  }
  .wb__bar {
    padding: 10px var(--rail);
    flex-wrap: wrap;
    gap: 6px;
  }
  .wb__title-wrap,
  .wb__title-line,
  .wb__back,
  .wb__category,
  .wb__return,
  .wb__visits,
  .wb__visits button {
    display: flex;
    align-items: center;
  }
  .wb__title-wrap {
    gap: 16px;
    flex-wrap: wrap;
  }
  .wb__back,
  .wb__category,
  .wb__return,
  .wb__visits button {
    gap: 5px;
  }
  .wb__category {
    font-size: 13px;
    color: var(--text2);
  }
  .wb__title {
    font-size: 18px;
  }
  .wb__predict {
    margin-left: 6px;
  }
  .wb__expand {
    width: 34px;
    height: 34px;
    border: 1px solid var(--border);
    border-radius: 8px;
    color: var(--text1);
    background: var(--bg2);
  }
  .wb__expand:hover,
  .wb__expand[aria-pressed='true'] {
    background: var(--primary-soft);
    color: var(--primary-deep);
  }
  .wb__pill {
    min-height: 34px;
  }
  .wb__workspace {
    margin-inline: var(--rail);
    grid-template-rows: minmax(0, 1fr);
  }
  .wb__workspace.wb__workspace--expanded {
    grid-template-columns: 100% 0px minmax(0, 1fr);
  }
  .wb__workspace:not(:has(.dragging)) {
    transition: grid-template-columns 0.24s ease;
  }
  .wb__workspace:has(.dragging) {
    transition: none;
  }
  .wb__workspace :is(.wb__listing, .wb-split) {
    transition:
      opacity 0.17s ease,
      visibility 0s;
  }
  .wb__workspace--expanded :is(.wb__listing, .wb-split) {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition-delay: 0s, 0.21s;
  }
  .wb__workspace:not(.wb__workspace--expanded) {
    grid-template-columns: clamp(285px, var(--canvas-share), 100% - 315px) 12px minmax(0, 1fr);
  }
  .wb__pane,
  .wb__listing {
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--bg2);
    scrollbar-width: thin;
  }
  .wb__canvas {
    margin: 0;
    border-radius: 0;
  }
  .wb__listing {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }
  .wb__code {
    flex: 1;
    border-left: none;
  }
  .wb__pane > :deep(.values) {
    border-top: 1px solid var(--border);
    border-bottom: 0;
    min-height: 42px;
  }
  @container (width < 390px) {
    .wb__listing .wb__visits {
      gap: 3px;
      font-size: 12px;
    }
    .wb__listing :deep(.cp__tip) {
      display: none;
    }
  }
  .wb__visits {
    min-height: 42px;
    border-top: 1px solid var(--border);
    justify-content: center;
    gap: 16px;
    color: var(--text2);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  .wb__visits button,
  .wb__return,
  .wb__jump {
    min-height: 30px;
    padding: 4px 8px;
    border-radius: 6px;
    font-size: 13px;
    color: var(--primary-deep);
  }
  .wb__return,
  .wb__jump {
    background: var(--primary-soft);
    gap: 5px;
    white-space: nowrap;
  }
  .wb__visits button:hover:enabled,
  .wb__return:hover,
  .wb__jump:hover {
    background: var(--primary-soft);
    box-shadow: inset 0 0 0 1px var(--primary-line);
  }
  .wb__visits button:disabled {
    color: var(--text3);
    cursor: default;
  }
  .wb__end {
    color: var(--text2);
    font-size: 12px;
  }
  #workbench-detail {
    flex: none;
    max-height: 16dvh;
    overflow: auto;
    scrollbar-width: thin;
  }
  /* 排序的交换说明只在写入帧出现。固定两行正文和一行变化所需空间，避免挤动画布。 */
  #workbench-detail.wb__detail--sort {
    height: 90px;
  }
  .wb__detail--sort .wb__step {
    padding-block: 7px;
  }
  .wb__step {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 3px 12px;
    align-items: baseline;
    padding: 12px var(--rail);
    min-height: 62px;
  }
  .wb__marks {
    position: absolute;
    inset: 50% 9px auto;
    pointer-events: none;
  }
  .wb__marks i {
    position: absolute;
    top: 9px;
    width: 5px;
    height: 5px;
    transform: rotate(45deg);
    background: var(--text3);
  }
  .wb__marks i.past {
    background: var(--primary);
  }
  .wb__event {
    color: var(--primary-deep);
    font-weight: 600;
  }
  .wb__action-label {
    font-size: 13px;
    color: var(--primary-deep);
    border-left: 3px solid var(--primary);
    padding-left: 9px;
    font-weight: 650;
  }
  .wb__desc {
    font-size: 14px;
    color: var(--text1);
  }
  .wb__diff {
    grid-column: 2;
    margin: 0;
  }
}
@media (min-width: 901px) and (max-width: 1100px) {
  .wb__stage {
    --rail: 8px;
  }
  .wb__category {
    display: none;
  }
  .wb__end {
    max-width: 72px;
  }
  .wb__title-wrap {
    gap: 6px;
  }
}
</style>
<style src="../styles/bubble-studio.css"></style>

<style src="../styles/linked-studio.css"></style>
