import {
  binarySearchDefaultSample,
  binarySearchSingleElementMissSample,
  validateBinarySearchInput,
} from '../algorithms/binary-search.ts'
import type { BinarySearchInput } from '../algorithms/binary-search.ts'
import {
  binarySearchWorkbenchDemo,
  buildBinarySearchFrames,
} from '../algorithms/binary-search-workbench.ts'

const MAX_RECIPE_LENGTH = 240

export type BinarySearchQuizRecipe =
  | {
      readonly kind: 'binary-next-range-v1'
      readonly values: readonly number[]
      readonly key: number
    }
  | {
      readonly kind: 'binary-miss-stop-v1'
      readonly values: readonly number[]
      readonly key: number
    }

export type BinarySearchTrack = {
  readonly frames: ReturnType<typeof buildBinarySearchFrames>
  readonly code: readonly string[]
}

export interface BinarySearchQuiz {
  readonly id: BinarySearchQuizRecipe['kind']
  readonly category: 'search'
  readonly categoryName: '查找'
  readonly slug: 'binary-search'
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
  readonly frames: ReturnType<typeof buildBinarySearchFrames>
  readonly code: readonly string[]
  readonly recipe: BinarySearchQuizRecipe
}

function formatRange(low: number, high: number): string {
  return `[${low}, ${high}]`
}

function resolveTrack(
  input: BinarySearchInput,
  track?: BinarySearchTrack,
): BinarySearchTrack | null {
  if (validateBinarySearchInput(input) !== null) return null
  return (
    track ?? {
      frames: buildBinarySearchFrames(input),
      code: binarySearchWorkbenchDemo.code,
    }
  )
}

/**
 * 折半查找检查点 1：比较后预测下一轮的闭区间 [low, high]。
 * 干扰项覆盖「忘记对 mid 做 ±1」与「左右半区方向判断相反」。
 */
export function makeBinarySearchRangeQuiz(
  input: BinarySearchInput = binarySearchDefaultSample,
  track?: BinarySearchTrack,
): BinarySearchQuiz | null {
  const resolved = resolveTrack(input, track)
  if (!resolved) return null

  const revealAt = resolved.frames.findIndex(
    ({ action }) =>
      (action.kind === 'shrinkLeft' || action.kind === 'shrinkRight') &&
      action.nextLow <= action.nextHigh,
  )
  if (revealAt <= 0) return null

  const before = resolved.frames[revealAt - 1]
  const reveal = resolved.frames[revealAt]
  if (before.action.kind !== 'compare') return null
  if (reveal.action.kind !== 'shrinkLeft' && reveal.action.kind !== 'shrinkRight') return null

  const { low, high } = before.state
  const { mid, midValue, key } = before.action
  const action = reveal.action
  const answer = formatRange(action.nextLow, action.nextHigh)

  let options: string[]
  let optionFeedback: Record<string, string>

  if (action.kind === 'shrinkRight') {
    const forgotStep = formatRange(mid, high)
    const wrongDirection = formatRange(low, mid - 1)
    const wrongDirectionKeepMid = formatRange(low, mid)
    options = [forgotStep, answer, wrongDirection, wrongDirectionKeepMid]
    optionFeedback = {
      [forgotStep]: `选这个说明你以为缩区间时要把 mid 留在下一轮里；实际上 L.elem[${mid}] = ${midValue} < ${key} 已经排除了 mid 本身，low 必须更新为 mid + 1 = ${action.nextLow}，下一轮区间是 ${answer}。`,
      [wrongDirection]: `选这个说明你以为 ${midValue} < ${key} 应该往左半区找；实际上数组严格升序，目标只可能在右半区，应推进 low = mid + 1 得到 ${answer}，而不是缩小 high。`,
      [wrongDirectionKeepMid]: `选这个说明你以为既要往左半区找又要保留 mid；实际上 ${midValue} < ${key} 时应丢弃含 mid 在内的左半区，下一轮区间是 ${answer}。`,
    }
  } else {
    const forgotStep = formatRange(low, mid)
    const wrongDirection = formatRange(mid + 1, high)
    const wrongDirectionKeepMid = formatRange(mid, high)
    options = [wrongDirectionKeepMid, answer, forgotStep, wrongDirection]
    optionFeedback = {
      [forgotStep]: `选这个说明你以为缩区间时要保留 mid；实际上 L.elem[${mid}] = ${midValue} > ${key} 已经排除了 mid 本身，high 必须更新为 mid - 1 = ${action.nextHigh}，下一轮区间是 ${answer}。`,
      [wrongDirection]: `选这个说明你以为 ${midValue} > ${key} 应该往右半区找；实际上数组严格升序，目标只可能在左半区，应更新 high = mid - 1 得到 ${answer}，而不是推进 low。`,
      [wrongDirectionKeepMid]: `选这个说明你以为既要往右半区找又要保留 mid；实际上 ${midValue} > ${key} 时应丢弃含 mid 在内的右半区，下一轮区间是 ${answer}。`,
    }
  }

  const symbol = before.action.relation === 'lt' ? '<' : '>'
  const updateExpr =
    action.kind === 'shrinkRight'
      ? `low = mid + 1 = ${action.nextLow}`
      : `high = mid - 1 = ${action.nextHigh}`
  const explanation = `因为 L.elem[${mid}] = ${midValue} ${symbol} ${key}，执行 ${updateExpr}，含中点共排除 ${action.excludedCount} 个元素，下一轮闭区间为 ${answer}。`

  return {
    id: 'binary-next-range-v1',
    category: 'search',
    categoryName: '查找',
    slug: 'binary-search',
    title: '折半查找 · 缩减查找区间',
    description: '刚完成中点比较。预测下一轮查找的闭区间 [low, high]。',
    values: `[${input.values.join(', ')}]，key = ${input.key}`,
    prompt: `当前闭区间 [${low}, ${high}]，中点 mid = ${mid} 且 L.elem[${mid}] = ${midValue} ${symbol} ${key}。更新边界后，下一轮的 [low, high] 是什么？`,
    options,
    answer,
    explanation,
    optionFeedback,
    reach: revealAt - 1,
    revealAt,
    frames: resolved.frames,
    code: resolved.code,
    recipe: {
      kind: 'binary-next-range-v1',
      values: [...input.values],
      key: input.key,
    },
  }
}

/**
 * 折半查找检查点 2：查找失败时预测循环退出条件与最终 low（插入位置）。
 * 干扰项覆盖「以为 low == high 时就停止」与「混淆退出时的 low 和 high」。
 */
export function makeBinarySearchMissQuiz(
  input: BinarySearchInput = binarySearchSingleElementMissSample,
  track?: BinarySearchTrack,
): BinarySearchQuiz | null {
  const resolved = resolveTrack(input, track)
  if (!resolved) return null

  const revealAt = resolved.frames.findIndex(
    ({ action }, index) =>
      (action.kind === 'shrinkLeft' || action.kind === 'shrinkRight') &&
      action.nextLow > action.nextHigh &&
      resolved.frames[index + 1]?.action.kind === 'notFound',
  )
  if (revealAt <= 0) return null

  const before = resolved.frames[revealAt - 1]
  const reveal = resolved.frames[revealAt]
  const notFound = resolved.frames[revealAt + 1]
  if (before.action.kind !== 'compare') return null
  if (reveal.action.kind !== 'shrinkLeft' && reveal.action.kind !== 'shrinkRight') return null
  if (notFound.action.kind !== 'notFound') return null

  const { low, high } = before.state
  const { mid, midValue, key } = before.action
  const action = reveal.action
  const finalLow = action.nextLow
  const finalHigh = action.nextHigh
  const answer = `low > high 时结束，最终 low = ${finalLow}`

  const stopAtEqual = `low == high 时就结束，最终 low = ${low}`
  const confuseHigh = `low > high 时结束，最终 low = ${finalHigh}`

  let fourthOption: string
  let fourthFeedback: string
  if (action.kind === 'shrinkRight') {
    fourthOption = `low == high 时就结束，最终 low = ${finalLow}`
    fourthFeedback = `选这个说明你算对了最终 low = ${finalLow}，但把循环终止条件记成了 low == high；实际上 while (low <= high) 在 low == high 时仍会执行一次比较，直到 low(${finalLow}) > high(${finalHigh}) 才结束。`
  } else {
    fourthOption = `low > high 时结束，最终 low = ${finalLow + 1}`
    fourthFeedback = `选这个说明你以为这一步把 low 往右推进了；实际上 L.elem[${mid}] = ${midValue} > ${key} 只执行 high = mid - 1 = ${finalHigh}，low 保持 ${finalLow} 不变。`
  }

  const options = [stopAtEqual, answer, confuseHigh, fourthOption]
  const optionFeedback: Record<string, string> = {
    [stopAtEqual]: `选这个说明你以为区间缩到只剩一个元素（low == high）就该停止；实际上循环条件是 while (low <= high)，单元素区间仍要比较，直到更新后满足 low(${finalLow}) > high(${finalHigh}) 才退出，最终 low = ${finalLow}。`,
    [confuseHigh]: `选这个说明你把退出循环时的 high(${finalHigh}) 当成了最终 low；实际上退出时 low = ${finalLow}、high = ${finalHigh}，失败后的插入位置由最终 low = ${finalLow} 给出。`,
    [fourthOption]: fourthFeedback,
  }

  const symbol = before.action.relation === 'lt' ? '<' : '>'
  const updateExpr =
    action.kind === 'shrinkRight' ? `low = mid + 1 = ${finalLow}` : `high = mid - 1 = ${finalHigh}`
  const explanation = `因为 L.elem[${mid}] = ${midValue} ${symbol} ${key}，执行 ${updateExpr} 后得到 low = ${finalLow}、high = ${finalHigh}。此时 low > high，循环条件 while (low <= high) 不再成立，算法返回 -1，最终 low = ${notFound.action.insertIndex} 即插入位置。`

  return {
    id: 'binary-miss-stop-v1',
    category: 'search',
    categoryName: '查找',
    slug: 'binary-search',
    title: '折半查找 · 失败退出与插入位',
    description: '最后一次比较后区间即将变空。预测循环何时结束以及最终 low 的值。',
    values: `[${input.values.join(', ')}]，key = ${input.key}`,
    prompt: `当前区间 [${low}, ${high}]，刚比较完 L.elem[${mid}] = ${midValue} ${symbol} ${key}。本步更新边界后，循环会在什么条件结束，最终 low（插入位置）是多少？`,
    options,
    answer,
    explanation,
    optionFeedback,
    reach: revealAt - 1,
    revealAt,
    frames: resolved.frames,
    code: resolved.code,
    recipe: {
      kind: 'binary-miss-stop-v1',
      values: [...input.values],
      key: input.key,
    },
  }
}

/** 从序列化 recipe 恢复折半查找预测题；非法、过长或越界返回 null，不抛异常。 */
export function restoreBinarySearchQuiz(
  raw: unknown,
  expectedId?: unknown,
): BinarySearchQuiz | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_RECIPE_LENGTH) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const recipe = parsed as { kind?: unknown; values?: unknown; key?: unknown }
    if (typeof recipe.kind !== 'string') return null
    if (expectedId !== undefined && recipe.kind !== expectedId) return null
    if (!Array.isArray(recipe.values) || typeof recipe.key !== 'number') return null
    const candidate: BinarySearchInput = { values: recipe.values as number[], key: recipe.key }
    if (validateBinarySearchInput(candidate) !== null) return null

    if (recipe.kind === 'binary-next-range-v1') return makeBinarySearchRangeQuiz(candidate)
    if (recipe.kind === 'binary-miss-stop-v1') return makeBinarySearchMissQuiz(candidate)
  } catch {
    // 损坏或过期的链接与记录返回 null，避免打开无关课程。
  }
  return null
}

export { restoreBinarySearchQuiz as restore }

const defaultRangeQuiz = makeBinarySearchRangeQuiz(binarySearchDefaultSample)
const defaultMissQuiz = makeBinarySearchMissQuiz(binarySearchSingleElementMissSample)
if (!defaultRangeQuiz || !defaultMissQuiz) {
  throw new Error('折半查找默认检查点题目构建失败。')
}

export const binarySearchQuizzes: readonly BinarySearchQuiz[] = [defaultRangeQuiz, defaultMissQuiz]
