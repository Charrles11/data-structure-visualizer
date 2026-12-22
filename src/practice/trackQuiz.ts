import {
  LINKED_WRONG_INSERT_CHECKPOINT,
  linkedInsertSample,
} from '../algorithms/linked-list-insert.ts'
import type { LinkedInsertInput } from '../algorithms/linked-list-insert.ts'
import { buildLinkedInsertTrack } from '../algorithms/linked-list-workbench.ts'
import { lomutoWorkbenchDemo } from '../algorithms/quicksort-lomuto-workbench.ts'
import { workbenchLocation } from '../router/locations.js'
import { kmpQuizzes, restoreKmpQuiz } from './kmpQuiz.ts'
import { avlQuizzes, restoreAvlQuiz } from './avlQuiz.ts'
import { binarySearchQuizzes, restoreBinarySearchQuiz } from './binarySearchQuiz.ts'
import { seqStackQuizzes, restoreSeqStackQuiz } from './seqStackQuiz.ts'

export const presetQuizzes = [
  ...kmpQuizzes,
  ...binarySearchQuizzes,
  ...seqStackQuizzes,
  ...avlQuizzes,
]

const linked = buildLinkedInsertTrack('wrong-order')
const linkedReach = linked.frames.findIndex(
  ({ checkpointId }) => checkpointId === LINKED_WRONG_INSERT_CHECKPOINT,
)
const linkedReveal = linked.frames[linkedReach + 1]
const linkedAction = linkedReveal?.action
if (
  linkedReach < 0 ||
  linkedAction?.kind !== 'writeNext' ||
  linkedAction.sourceId !== linkedAction.after
) {
  throw new Error(
    'The linked-list question must reveal a self-loop after the wrong-order checkpoint.',
  )
}
const linkedValue =
  linkedReveal.state.nodes.find(({ id }) => id === linkedAction.sourceId)?.val ??
  linkedInsertSample.value
const linkedAnswer = `节点 ${linkedValue}（自身）`

const quickFrames = lomutoWorkbenchDemo.build(lomutoWorkbenchDemo.def)
const quickRevealAt = quickFrames.findIndex(({ action }) => action.kind === 'placePivot')
const quickReveal = quickFrames[quickRevealAt]
if (quickRevealAt <= 0 || quickReveal.action.kind !== 'placePivot') {
  throw new Error('The Lomuto question must reveal the first pivot placement.')
}
const quickBefore = quickFrames[quickRevealAt - 1].state
const pivot = quickBefore.arr[quickBefore.high]
const quickOptions = Array.from({ length: quickBefore.high - quickBefore.low + 1 }, (_, i) =>
  String(quickBefore.low + i),
)

// These IDs identify fixed, versioned exercises so saved records can reopen the same example.
export const trackQuizzes = [
  {
    id: 'linked-wrong-order-v1',
    category: 'list',
    categoryName: '线性表',
    slug: 'linked-list-insert',
    title: '无头单链表 · 错序改线',
    description: '前驱先指向新节点。预测下一次 next 赋值会把新节点接到哪里。',
    values: `${linkedInsertSample.values.join(' → ')}，下标 ${linkedInsertSample.index} 插入 ${linkedValue}`,
    prompt: `已经执行 prev->next = node。再执行 node->next = prev->next 后，${linkedValue} 的 next 指向哪里？`,
    options: ['节点 40', linkedAnswer, 'NULL'],
    linkOptions: [
      { id: 'n2', option: '节点 40' },
      { id: linkedAction.sourceId, option: linkedAnswer },
    ],
    answer: linkedAnswer,
    explanation: linkedReveal.desc,
    reach: linkedReach,
    revealAt: linkedReach + 1,
    ...linked,
  },
  {
    id: 'lomuto-pivot-v1',
    category: 'sort',
    categoryName: '排序',
    slug: 'quick-sort-lomuto',
    title: 'Lomuto 快排 · 基准归位',
    description: '第一轮扫描已结束。预测末元素基准的最终位置。',
    values: `[${lomutoWorkbenchDemo.def.join(', ')}]，基准 ${pivot}`,
    prompt: `第一轮扫描结束，基准 ${pivot} 会归位到哪个下标？下标从 0 开始。`,
    options: quickOptions,
    answer: String(quickReveal.action.to),
    explanation: quickReveal.desc,
    reach: quickRevealAt - 1,
    revealAt: quickRevealAt,
    frames: quickFrames,
    code: lomutoWorkbenchDemo.code,
  },
] as const

type CourseRecipe =
  | {
      readonly kind: 'linked-next-v1'
      readonly values: readonly number[]
      readonly index: number
      readonly value: number
    }
  | { readonly kind: 'lomuto-pivot-course-v1'; readonly values: readonly number[] }

type QuickTrack = { frames: ReturnType<typeof lomutoWorkbenchDemo.build>; code: readonly string[] }
type FixedTrackQuiz = (typeof trackQuizzes)[number]

function makeLinkedCourseQuiz(
  input: LinkedInsertInput,
  track = buildLinkedInsertTrack('correct', input),
) {
  const revealAt = track.frames.findIndex((frame) => frame.action.kind === 'writeNext')
  const before = track.frames[revealAt - 1]
  const reveal = track.frames[revealAt]
  const action = reveal?.action
  if (!before || action?.kind !== 'writeNext') return null

  const candidates = new Set([
    action.after,
    before.state.pointers.find((p) => p.label === 'prev' || p.label === 'head')?.id,
    before.state.pointers.find((p) => p.label === 'prev')?.id,
    action.sourceId,
  ])
  const linkOptions = before.state.nodes
    .filter((node) => candidates.has(node.id))
    .map((node) => ({
      id: node.id,
      option:
        node.id === action.sourceId
          ? '节点 ' + node.val + '（自身）'
          : '节点 ' +
            node.val +
            '（原下标 ' +
            (node.slot < input.index ? node.slot : node.slot - 1) +
            '）',
    }))
  const answer =
    action.after === null
      ? 'NULL'
      : linkOptions.find((choice) => choice.id === action.after)?.option
  if (!answer) return null
  const readFrom = input.index === 0 ? 'head' : 'prev->next'
  return {
    ...track,
    id: 'linked-next-v1' as const,
    category: 'list' as const,
    categoryName: '线性表',
    slug: 'linked-list-insert',
    title: '无头单链表 · 接住原后继',
    values: `${input.values.length ? input.values.join(' → ') : '空链表'}，下标 ${input.index} 插入 ${input.value}`,
    prompt: `执行 node->next = ${readFrom} 时，新节点的 next 会指向哪里？`,
    explanation: reveal.desc,
    options: [...linkOptions.map((option) => option.option), 'NULL'],
    answer,
    reach: revealAt - 1,
    revealAt,
    linkOptions,
    recipe: {
      kind: 'linked-next-v1',
      values: [...input.values],
      index: input.index,
      value: input.value,
    } satisfies CourseRecipe,
  }
}

function makeLomutoCourseQuiz(
  values: readonly number[],
  track: QuickTrack = {
    frames: lomutoWorkbenchDemo.build(values),
    code: lomutoWorkbenchDemo.code,
  },
) {
  const revealAt = track.frames.findIndex((frame) => frame.action.kind === 'placePivot')
  const before = track.frames[revealAt - 1]
  const reveal = track.frames[revealAt]
  if (!before || reveal.action.kind !== 'placePivot') return null
  const { arr, low, high } = before.state
  return {
    ...track,
    id: 'lomuto-pivot-course-v1' as const,
    category: 'sort' as const,
    categoryName: '排序',
    slug: 'quick-sort-lomuto',
    title: 'Lomuto 快排 · 预测基准归位',
    values: `[${values.join(', ')}]，基准 ${arr[high]}`,
    prompt: `第一轮扫描结束，基准 ${arr[high]} 会归位到哪个下标？下标从 0 开始。`,
    explanation: reveal.desc,
    options: Array.from({ length: high - low + 1 }, (_, i) => String(low + i)),
    answer: String(reveal.action.to),
    reach: revealAt - 1,
    revealAt,
    recipe: { kind: 'lomuto-pivot-course-v1', values: [...values] } satisfies CourseRecipe,
  }
}

export { makeLinkedCourseQuiz, makeLomutoCourseQuiz }
export type TrackQuiz =
  | FixedTrackQuiz
  | (typeof presetQuizzes)[number]
  | NonNullable<ReturnType<typeof makeLinkedCourseQuiz>>
  | NonNullable<ReturnType<typeof makeLomutoCourseQuiz>>

function restoreCourseQuiz(id: unknown, raw: unknown): TrackQuiz | null {
  if (typeof raw !== 'string' || raw.length > 240) return null
  if (typeof id !== 'string') return null
  if (id.startsWith('kmp-')) return restoreKmpQuiz(id, raw)
  if (id.startsWith('avl-')) return restoreAvlQuiz(id, raw)
  if (id.startsWith('binary-')) return restoreBinarySearchQuiz(raw, id)
  if (id.startsWith('stack-')) return restoreSeqStackQuiz(raw, id)
  try {
    const recipe: unknown = JSON.parse(raw)
    if (
      !recipe ||
      typeof recipe !== 'object' ||
      !('kind' in recipe) ||
      recipe.kind !== id ||
      !('values' in recipe) ||
      !Array.isArray(recipe.values) ||
      recipe.values.length > 16 ||
      !recipe.values.every(Number.isSafeInteger)
    )
      return null

    if (
      id === 'linked-next-v1' &&
      'index' in recipe &&
      'value' in recipe &&
      typeof recipe.index === 'number' &&
      typeof recipe.value === 'number'
    ) {
      // The course builder validates the same bounds as the form.
      return makeLinkedCourseQuiz({
        values: recipe.values,
        index: recipe.index,
        value: recipe.value,
      })
    }
    if (id === 'lomuto-pivot-course-v1') return makeLomutoCourseQuiz(recipe.values)
  } catch {
    // Malformed links and old corrupted records must not open an unrelated lesson.
  }
  return null
}

function quizInput(question: TrackQuiz) {
  return 'recipe' in question ? JSON.stringify(question.recipe) : undefined
}
type TrackQuizMode = 'practice' | 'review'

export function trackQuizLocation(question: TrackQuiz, mode: TrackQuizMode = 'practice') {
  const input = quizInput(question)
  return {
    ...workbenchLocation(question.category, question.slug),
    query: input ? { [mode]: question.id, input } : { [mode]: question.id },
  }
}

export function readTrackQuiz(
  category: unknown,
  slug: unknown,
  practice: unknown,
  review: unknown,
  input?: unknown,
) {
  if ((practice == null) === (review == null)) return null
  const mode: TrackQuizMode = practice != null ? 'practice' : 'review'
  const id = mode === 'practice' ? practice : review
  const question =
    input == null ? trackQuizzes.find((item) => item.id === id) : restoreCourseQuiz(id, input)
  return question && question.category === category && question.slug === slug
    ? { question, mode }
    : null
}

/** Keep answer frames out of the workbench player until a choice is submitted. */
export function trackQuizPlayback(question: TrackQuiz, revealed: boolean) {
  return {
    frames: revealed ? question.frames : question.frames.slice(0, question.reach + 1),
    code: question.code,
    step: revealed ? question.revealAt : question.reach,
  }
}

export function buildTrackAnswerRecord(
  question: TrackQuiz,
  selected: string,
  id: string,
  seconds: number,
) {
  if (!question.options.some((option) => option === selected)) return null
  return {
    id,
    kind: 'track-answer' as const,
    questionId: question.id,
    ...('recipe' in question ? { questionInput: quizInput(question) } : {}),
    algoKey: question.slug,
    algoName: question.title,
    categoryName: question.categoryName,
    values: question.values,
    seconds: Math.max(1, Math.round(seconds)),
    finished: true,
    demo: false,
    answer: question.answer,
    selected,
    correct: selected === question.answer,
    step: question.revealAt,
  }
}

export function trackAnswerLocation(
  record: { questionId: unknown; step: unknown; questionInput?: unknown },
  retry = false,
) {
  const question =
    record.questionInput == null
      ? trackQuizzes.find((item) => item.id === record.questionId)
      : restoreCourseQuiz(record.questionId, record.questionInput)
  return question && question.revealAt === record.step
    ? trackQuizLocation(question, retry ? 'practice' : 'review')
    : null
}
