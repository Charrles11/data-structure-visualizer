import { BFS_NEXT_DEQUEUE_CHECKPOINT, createBfsSteps } from '../algorithms/bfs.ts'
import type { BfsInput, BfsStep } from '../algorithms/bfs.ts'
import { createBfsPracticeScenarios } from '../algorithms/bfs-teaching.ts'
import { bfsLinkQuery, readBfsLink } from '../algorithms/bfs-link.ts'
import type { BfsPosition } from '../algorithms/bfs-link.ts'
import { saveProgress } from '../progress/learningProgress.ts'
import type { ProgressStorage } from '../progress/learningProgress.ts'
import { bfsWorkbench } from '../router/locations.js'

/** 出队预测的题面、答案和展示都使用同一条 BFS 轨迹。 */
export const BFS_QUIZ_ID = 'bfs-dequeue-guided'

export interface BfsQuizQuestion {
  readonly id: string
  readonly input: BfsInput
  readonly steps: readonly BfsStep[]
  /** 提交前允许到达的最大步号（含）。 */
  readonly reach: number
  /** 提交后才放开的答案帧。 */
  readonly revealAt: number
  readonly queue: readonly string[]
  readonly options: readonly string[]
  readonly answer: string
  readonly explanation: string
  readonly prompt: string
}

export interface AnswerRecord {
  readonly id: string
  readonly kind: 'bfs-answer'
  readonly algoKey: string
  readonly algoName: string
  readonly categoryName: string
  readonly values: string
  readonly seconds: number
  readonly finished: boolean
  readonly demo: boolean
  readonly answer: string
  readonly input: BfsInput
  readonly selected: string
  readonly correct: boolean
  readonly step: number
}

export function getBfsQuizQuestion(
  input: BfsInput,
  steps: readonly BfsStep[],
): BfsQuizQuestion | null {
  const reach = steps.findIndex(({ checkpointId }) => checkpointId === BFS_NEXT_DEQUEUE_CHECKPOINT)
  const answer = steps[reach + 1]?.action
  if (reach < 0 || answer?.kind !== 'dequeue') return null
  const queue = steps[reach].snapshot.queue
  return {
    id: BFS_QUIZ_ID,
    input,
    steps,
    reach,
    revealAt: reach + 1,
    queue,
    options: queue,
    answer: answer.node,
    explanation: `队列按先进先出处理。${answer.node} 先入队，所以从队首先移出 ${answer.node}。`,
    prompt: `此时队列是 [${queue.join(', ')}]，下一个从队首移出的是哪个节点？`,
  }
}

export function createBfsQuizQuestion(): BfsQuizQuestion {
  const { guided } = createBfsPracticeScenarios()
  const question = getBfsQuizQuestion(guided.input, createBfsSteps(guided.input))
  if (!question) throw new Error('Default graph does not provide a BFS question.')
  return question
}

export function bfsFromPractice(query: Readonly<Record<string, unknown>>): boolean {
  return query.from === 'practice'
}

export function commitBfsPosition(
  position: BfsPosition,
  { practicing, fromPractice }: { practicing: boolean; fromPractice: boolean },
  storage?: ProgressStorage | null,
) {
  if (practicing) return { kind: 'prediction' } as const
  if (fromPractice)
    return { kind: 'review', query: { ...bfsLinkQuery(position), from: 'practice' } } as const
  saveProgress(position, storage)
  return { kind: 'course' } as const
}

export function bfsExerciseLocation(preset: string, fromPractice: boolean) {
  return {
    ...bfsWorkbench,
    query: { preset, practice: '1', from: fromPractice ? 'practice' : undefined },
  }
}

export function bfsAnswerLocation(record: Pick<AnswerRecord, 'input' | 'step'>, retry = false) {
  if (!Number.isInteger(record.step) || record.step < 1 || !record.input) return null
  try {
    const query = bfsLinkQuery({
      input: record.input,
      presetId: null,
      step: record.step - Number(retry),
    })
    if (!readBfsLink(query)) return null
    return {
      ...bfsWorkbench,
      query: { ...query, practice: retry ? '1' : undefined, from: 'practice' },
    }
  } catch {
    return null
  }
}

export function isAnswerCorrect(selected: string, answer: string): boolean {
  return selected === answer
}

/** 一次作答一个标识，刷新页面不会重复新增。 */
export function createAttemptId(
  now = Date.now(),
  salt = Math.random(),
  kind = 'bfs-answer',
): string {
  return `${kind}-${now.toString(36)}-${salt.toString(36).slice(2, 8)}`
}

export function buildAnswerRecord(
  question: BfsQuizQuestion,
  selected: string,
  options: { attemptId: string; seconds: number },
): AnswerRecord {
  const correct = isAnswerCorrect(selected, question.answer)
  return {
    id: options.attemptId,
    kind: 'bfs-answer',
    algoKey: 'bfs',
    algoName: '广度优先搜索-BFS · 出队预测',
    categoryName: '图结构',
    values: `队列 ${question.queue.join(',')}`,
    seconds: Math.max(1, Math.round(options.seconds)),
    finished: true,
    demo: false,
    answer: question.answer,
    input: question.input,
    selected,
    correct,
    step: question.revealAt,
  }
}
