import { LINKED_WRONG_INSERT_CHECKPOINT, linkedInsertSample } from '../algorithms/linked-list-insert.ts'
import { buildLinkedInsertTrack } from '../algorithms/linked-list-workbench.ts'
import { lomutoWorkbenchDemo } from '../algorithms/quicksort-lomuto-workbench.ts'
import { workbenchLocation } from '../router/locations.js'

const linked = buildLinkedInsertTrack('wrong-order')
const linkedReach = linked.frames.findIndex(({ checkpointId }) => checkpointId === LINKED_WRONG_INSERT_CHECKPOINT)
const linkedReveal = linked.frames[linkedReach + 1]
const linkedAction = linkedReveal?.action
if (linkedReach < 0 || linkedAction?.kind !== 'writeNext' || linkedAction.sourceId !== linkedAction.after) {
  throw new Error('The linked-list question must reveal a self-loop after the wrong-order checkpoint.')
}
const linkedValue = linkedReveal.state.nodes.find(({ id }) => id === linkedAction.sourceId)?.val ?? linkedInsertSample.value
const linkedAnswer = `节点 ${linkedValue}（自身）`

const quickFrames = lomutoWorkbenchDemo.build(lomutoWorkbenchDemo.def)
const quickRevealAt = quickFrames.findIndex(({ action }) => action.kind === 'placePivot')
const quickReveal = quickFrames[quickRevealAt]
if (quickRevealAt <= 0 || quickReveal.action.kind !== 'placePivot') {
  throw new Error('The Lomuto question must reveal the first pivot placement.')
}
const quickBefore = quickFrames[quickRevealAt - 1].state
const pivot = quickBefore.arr[quickBefore.high]
const quickOptions = Array.from({ length: quickBefore.high - quickBefore.low + 1 }, (_, i) => String(quickBefore.low + i))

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

export type TrackQuiz = (typeof trackQuizzes)[number]
type TrackQuizMode = 'practice' | 'review'

export function trackQuizLocation(question: TrackQuiz, mode: TrackQuizMode = 'practice') {
  return { ...workbenchLocation(question.category, question.slug), query: { [mode]: question.id } }
}

export function readTrackQuiz(
  category: unknown, slug: unknown, practice: unknown, review: unknown,
) {
  if ((practice == null) === (review == null)) return null
  const mode: TrackQuizMode = practice != null ? 'practice' : 'review'
  const id = mode === 'practice' ? practice : review
  const question = trackQuizzes.find((item) => item.id === id && item.category === category && item.slug === slug)
  return question ? { question, mode } : null
}

/** Keep answer frames out of the workbench player until a choice is submitted. */
export function trackQuizPlayback(question: TrackQuiz, revealed: boolean) {
  return {
    frames: revealed ? question.frames : question.frames.slice(0, question.reach + 1),
    code: question.code,
    step: revealed ? question.revealAt : question.reach,
  }
}

export function buildTrackAnswerRecord(question: TrackQuiz, selected: string, id: string, seconds: number) {
  if (!question.options.some((option) => option === selected)) return null
  return {
    id,
    kind: 'track-answer' as const,
    questionId: question.id,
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

export function trackAnswerLocation(record: { questionId: unknown; step: unknown }, retry = false) {
  const question = trackQuizzes.find((item) => item.id === record.questionId && item.revealAt === record.step)
  return question ? trackQuizLocation(question, retry ? 'practice' : 'review') : null
}
