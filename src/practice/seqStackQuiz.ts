import {
  formatSeqStackOps,
  parseSeqStackInput,
  seqStackDefaultSample,
  seqStackOverflowSample,
  validateSeqStackInput,
} from '../algorithms/seq-stack.ts'
import type { SeqStackInput } from '../algorithms/seq-stack.ts'
import { buildSeqStackTrack } from '../algorithms/seq-stack-workbench.ts'

const MAX_RECIPE_LENGTH = 240

export type SeqStackQuizRecipe =
  | { readonly kind: 'stack-pop-retention-v1'; readonly capacity: number; readonly ops: string }
  | { readonly kind: 'stack-push-full-v1'; readonly capacity: number; readonly ops: string }

export type SeqStackTrack = {
  readonly frames: ReturnType<typeof buildSeqStackTrack>['frames']
  readonly code: readonly string[]
}

export interface SeqStackQuiz {
  readonly id: SeqStackQuizRecipe['kind']
  readonly category: 'stack'
  readonly categoryName: '栈和队列'
  readonly slug: 'stack-array'
  readonly title: string
  readonly description: string
  readonly values: string
  readonly prompt: string
  readonly options: readonly string[]
  readonly answer: string
  readonly explanation: string
  readonly optionFeedback: Readonly<Record<string, string>>
  readonly reach: number
  readonly revealAt: number
  readonly frames: ReturnType<typeof buildSeqStackTrack>['frames']
  readonly code: readonly string[]
  readonly recipe: SeqStackQuizRecipe
}

function resolveTrack(input: SeqStackInput, track?: SeqStackTrack): SeqStackTrack | null {
  if (validateSeqStackInput(input) !== null) return null
  if (track) return track
  const built = buildSeqStackTrack(input)
  return { frames: built.frames, code: built.code }
}

/**
 * 顺序栈检查点 1：执行 Pop 后，预测 top 与原栈顶槽位 data[原 top] 的值。
 * 干扰项覆盖「以为出栈会清空数组槽位」「以为 top 不变」和「以为下方元素会被搬移」。
 */
export function makeSeqStackPopQuiz(
  input: SeqStackInput = seqStackDefaultSample,
  track?: SeqStackTrack,
): SeqStackQuiz | null {
  const resolved = resolveTrack(input, track)
  if (!resolved) return null

  const revealAt = resolved.frames.findIndex(({ action }) => action.kind === 'popOk')
  if (revealAt <= 0) return null

  const before = resolved.frames[revealAt - 1]
  const reveal = resolved.frames[revealAt]
  if (before.action.kind !== 'popCheck' || before.action.isEmpty) return null
  if (reveal.action.kind !== 'popOk') return null

  const action = reveal.action
  const oldTop = action.previousTop
  const newTop = action.top
  const popped = action.value
  const retained = action.retainedValue

  const answer = `top = ${newTop}，data[${oldTop}] 仍为 ${retained}（已出栈）`
  const erasedOption = `top = ${newTop}，data[${oldTop}] 被清空为空`
  const unchangedTopOption = `top = ${oldTop}，data[${oldTop}] 仍为 ${retained}（已出栈）`

  const newTopVal = newTop >= 0 ? reveal.state.arr[newTop] : null
  const useShiftDistractor = newTopVal !== null && newTopVal !== retained
  const fourthOption = useShiftDistractor
    ? `top = ${newTop}，data[${oldTop}] 变成 ${newTopVal}`
    : `top = ${oldTop}，data[${oldTop}] 被清空为空`
  const fourthFeedback = useShiftDistractor
    ? `选这个说明你以为出栈会把下面的元素搬移到原栈顶位置；实际上顺序栈不搬移元素，新栈顶就是 data[${newTop}] = ${newTopVal}，原槽位 data[${oldTop}] 仍保留 ${retained}。`
    : `选这个说明你以为 Pop 会清空原槽位且不改变 top；实际上顺序栈不擦除 data[${oldTop}]，而是通过 top-- 把栈顶下标从 ${oldTop} 减为 ${newTop}。`

  const options = [erasedOption, answer, unchangedTopOption, fourthOption]
  const optionFeedback: Record<string, string> = {
    [erasedOption]: `选这个说明你以为 Pop 会擦除底层数组里的原槽位；实际上顺序栈只把 top 从 ${oldTop} 减为 ${newTop}，data[${oldTop}] 中的 ${retained} 仍留在数组里，只是已经不属于栈。`,
    [unchangedTopOption]: `选这个说明你以为读完栈顶后 top 不变；实际上 x = S.data[S.top--] 会先取出 data[${oldTop}] = ${popped}，再把 top 减 1 变成 ${newTop}。`,
    [fourthOption]: fourthFeedback,
  }

  const nextTopDesc = newTop < 0 ? '栈已变空' : `新栈顶为 data[${newTop}] = ${newTopVal}`
  const explanation = `执行 x = S.data[S.top--] 时，先读出 data[${oldTop}] = ${popped} 赋给 x，再将 top 减为 ${newTop}（${nextTopDesc}）；底层数组不会做擦除，data[${oldTop}] 仍保存 ${retained}，但位于 top 之上已不属于栈。`
  const opsText = formatSeqStackOps(input.ops)

  return {
    id: 'stack-pop-retention-v1',
    category: 'stack',
    categoryName: '栈和队列',
    slug: 'stack-array',
    title: '顺序栈 · 出栈与底层残留',
    description: 'Pop 已通过判空检查。预测执行 S.data[S.top--] 后 top 与原栈顶槽位的状态。',
    values: `容量 ${input.capacity} · ${opsText}`,
    prompt: `当前栈顶 top = ${oldTop}，data[${oldTop}] = ${popped}。执行 x = S.data[S.top--] 后，top 和 data[${oldTop}] 的值分别是多少？`,
    options,
    answer,
    explanation,
    optionFeedback,
    reach: revealAt - 1,
    revealAt,
    frames: resolved.frames,
    code: resolved.code,
    recipe: {
      kind: 'stack-pop-retention-v1',
      capacity: input.capacity,
      ops: opsText,
    },
  }
}

/**
 * 顺序栈检查点 2：栈满时执行 Push，预测返回值、top 与栈顶槽位变化。
 * 干扰项覆盖「以为覆盖栈顶」与「以为 top 会变成 MAXSIZE」。
 */
export function makeSeqStackOverflowQuiz(
  input: SeqStackInput = seqStackOverflowSample,
  track?: SeqStackTrack,
): SeqStackQuiz | null {
  const resolved = resolveTrack(input, track)
  if (!resolved) return null

  const revealAt = resolved.frames.findIndex(({ action }) => action.kind === 'pushFail')
  if (revealAt <= 0) return null

  const before = resolved.frames[revealAt - 1]
  const reveal = resolved.frames[revealAt]
  if (before.action.kind !== 'pushCheck' || !before.action.isFull) return null
  if (reveal.action.kind !== 'pushFail') return null

  const action = reveal.action
  const cap = action.capacity
  const top = action.top
  const incoming = action.value
  const currentTopVal = reveal.state.arr[top]

  const answer = `返回 false，top 保持 ${top}，data[${top}] 仍为 ${currentTopVal}`
  const overwriteOption = `返回 true，覆盖栈顶，data[${top}] 变成 ${incoming}`
  const growOutOfBoundsOption = `返回 true，top 变成 ${cap}，写入 data[${cap}] = ${incoming}`
  const incrementBeforeFailOption = `返回 false，top 变成 ${cap}，data[${top}] 仍为 ${currentTopVal}`

  const options = [overwriteOption, growOutOfBoundsOption, answer, incrementBeforeFailOption]
  const optionFeedback: Record<string, string> = {
    [overwriteOption]: `选这个说明你以为栈满时新元素会覆盖当前栈顶；实际上 Push 第一行先检查 S.top == MAXSIZE - 1，栈满直接返回 false，不会修改 data[${top}]。`,
    [growOutOfBoundsOption]: `选这个说明你以为 top 会继续自增到 MAXSIZE(${cap})；实际上定长数组有效下标只有 0…${cap - 1}，top == ${top} 时已满，再写 data[${cap}] 会越界，因此直接返回 false。`,
    [incrementBeforeFailOption]: `选这个说明你以为判满前已经执行了 ++top；实际上 if (S.top == MAXSIZE - 1) return false; 在 S.data[++S.top] = x 之前执行，栈满失败时 top 仍保持 ${top}。`,
  }

  const explanation = `此时 top = ${top} 等于 MAXSIZE - 1（${cap - 1}），满足栈满条件 if (S.top == MAXSIZE - 1) return false;，因此 Push(${incoming}) 直接返回 ${String(action.returned)}，top 保持 ${top}，data[${top}] 仍为 ${currentTopVal}。`
  const opsText = formatSeqStackOps(input.ops)

  return {
    id: 'stack-push-full-v1',
    category: 'stack',
    categoryName: '栈和队列',
    slug: 'stack-array',
    title: '顺序栈 · 栈满入栈判溢',
    description: '顺序栈已填满。预测再次调用 Push 时的返回值、top 下标和数组内容。',
    values: `容量 ${input.capacity} · ${opsText}`,
    prompt: `当前容量 MAXSIZE = ${cap}，top = ${top}（栈顶 data[${top}] = ${currentTopVal}）。此时调用 Push(S, ${incoming})，结果会怎样？`,
    options,
    answer,
    explanation,
    optionFeedback,
    reach: revealAt - 1,
    revealAt,
    frames: resolved.frames,
    code: resolved.code,
    recipe: {
      kind: 'stack-push-full-v1',
      capacity: input.capacity,
      ops: opsText,
    },
  }
}

/** 从序列化 recipe 恢复顺序栈预测题；非法、过长或越界返回 null，不抛异常。 */
export function restoreSeqStackQuiz(raw: unknown, expectedId?: unknown): SeqStackQuiz | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_RECIPE_LENGTH) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const recipe = parsed as { kind?: unknown; capacity?: unknown; ops?: unknown }
    if (typeof recipe.kind !== 'string') return null
    if (expectedId !== undefined && recipe.kind !== expectedId) return null
    if (typeof recipe.capacity !== 'number' || typeof recipe.ops !== 'string') return null

    const input = parseSeqStackInput(recipe.ops, recipe.capacity)
    if ('error' in input) return null

    if (recipe.kind === 'stack-pop-retention-v1') return makeSeqStackPopQuiz(input)
    if (recipe.kind === 'stack-push-full-v1') return makeSeqStackOverflowQuiz(input)
  } catch {
    // 损坏或过期的链接与记录返回 null，避免打开无关课程。
  }
  return null
}

export { restoreSeqStackQuiz as restore }

const defaultPopQuiz = makeSeqStackPopQuiz(seqStackDefaultSample)
const defaultOverflowQuiz = makeSeqStackOverflowQuiz(seqStackOverflowSample)
if (!defaultPopQuiz || !defaultOverflowQuiz) {
  throw new Error('顺序栈默认检查点题目构建失败。')
}

export const seqStackQuizzes: readonly SeqStackQuiz[] = [
  defaultPopQuiz,
  defaultOverflowQuiz,
]
