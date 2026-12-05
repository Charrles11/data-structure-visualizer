import { createBfsSteps } from '../algorithms/bfs.ts'
import type { BfsInput, BfsStep } from '../algorithms/bfs.ts'
import { createBfsPracticeScenarios } from '../algorithms/bfs-teaching.ts'

/** 本轮只接出队预测题。题目、检查点答案都来自 bfs-teaching 的同一条轨迹。 */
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
  readonly selected: string
  readonly correct: boolean
  readonly step: number
}

export function createBfsQuizQuestion(): BfsQuizQuestion {
  const { guided } = createBfsPracticeScenarios()
  const steps = createBfsSteps(guided.input)
  const queue = steps[guided.checkpoint].snapshot.queue

  return {
    id: BFS_QUIZ_ID,
    input: guided.input,
    steps,
    reach: guided.checkpoint,
    revealAt: guided.revealAt,
    queue,
    options: guided.options,
    answer: guided.answer,
    explanation: guided.explanation,
    prompt: `此时队列是 [${queue.join(', ')}]，下一个从队首移出的是哪个节点？`,
  }
}

/** 把任意步号钳到 [0, reach]，保证提交前到不了答案帧。 */
export function clampCursor(index: number, reach: number): number {
  if (!Number.isFinite(index)) return 0
  const top = Math.max(0, Math.trunc(reach))
  return Math.min(Math.max(Math.trunc(index), 0), top)
}

export function isAnswerCorrect(selected: string, answer: string): boolean {
  return selected === answer
}

/** 一次作答一个标识，刷新页面不会重复新增。 */
export function createAttemptId(now = Date.now(), salt = Math.random()): string {
  return `bfs-answer-${now.toString(36)}-${salt.toString(36).slice(2, 8)}`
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
    selected,
    correct,
    step: question.revealAt,
  }
}