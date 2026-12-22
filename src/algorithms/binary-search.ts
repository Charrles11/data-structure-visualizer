import type { AlgorithmStep } from './step.ts'
import { splitIntegerInput } from './integer-input.ts'

/**
 * 折半查找的教学轨迹（纯函数，不依赖 DOM）。
 * 语义与 C 代码清单一致：闭区间 [low, high]、mid = Math.floor((low + high) / 2)、
 * L.elem[mid] > key 时 high = mid - 1，否则 low = mid + 1。
 *
 * 约定：第 0 步是完整初始状态，之后每一步都是动作完成后的独立快照。
 * 元素使用稳定 ID（e0、e1…），整个轨迹中集合不变。
 */

export const binarySearchRules = {
  minCount: 2,
  maxCount: 16,
  minValue: -99,
  maxValue: 99,
} as const

export interface BinarySearchInput {
  readonly values: readonly number[]
  readonly key: number
}

/** 默认命中样例，沿用基础演示数据。 */
export const binarySearchDefaultSample: BinarySearchInput = {
  values: [7, 11, 18, 25, 33, 41, 52, 66, 79, 88],
  key: 41,
}

/** 固定查找失败样例（与默认样例同数组，key = 40）。 */
export const binarySearchMissSample: BinarySearchInput = {
  values: [7, 11, 18, 25, 33, 41, 52, 66, 79, 88],
  key: 40,
}

/** 经过单元素区间（low == high）后失败的固定样例，适合考察循环退出条件与最终 low。 */
export const binarySearchSingleElementMissSample: BinarySearchInput = {
  values: [7, 11, 18, 25, 33, 41, 52, 66, 79, 88],
  key: 55,
}

export const BINARY_FIRST_COMPARE_CHECKPOINT = 'binary.after-first-compare'
export const BINARY_MISS_EXIT_CHECKPOINT = 'binary.before-miss-exit'

/** 每一步 codeAnchors 只取这里的语义 ID。 */
export const binarySearchAnchors = [
  'binary.init',
  'binary.calcMid',
  'binary.compareEq',
  'binary.compareGt',
  'binary.compareLt',
  'binary.shrinkLeft',
  'binary.shrinkRight',
  'binary.found',
  'binary.notFound',
] as const

export type BinarySearchAnchor = (typeof binarySearchAnchors)[number]

export type BinarySearchParseResult =
  { readonly values: number[]; readonly key: number } | { readonly error: string }

function parseBoundedInteger(token: string): number | null {
  if (!/^[+-]?\d+$/u.test(token)) return null
  return Number(token) + 0
}

/** 校验已结构化的折半查找输入，返回中文错误或 null。 */
export function validateBinarySearchInput(input: unknown): string | null {
  if (!input || typeof input !== 'object') return '折半查找输入格式无效。'
  const { values, key } = input as { values?: unknown; key?: unknown }
  if (!Array.isArray(values)) return '有序数组格式无效。'
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index]
    const position = index + 1
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      return `数组第 ${position} 个数不是整数。`
    }
    if (value < binarySearchRules.minValue || value > binarySearchRules.maxValue) {
      return `数组第 ${position} 个数 ${value} 超出范围，需在 ${binarySearchRules.minValue}…${binarySearchRules.maxValue} 之间。`
    }
  }
  if (values.length < binarySearchRules.minCount || values.length > binarySearchRules.maxCount) {
    return `数组需包含 ${binarySearchRules.minCount}–${binarySearchRules.maxCount} 个整数，当前识别到 ${values.length} 个。`
  }
  for (let index = 1; index < values.length; index += 1) {
    const prev = values[index - 1]
    const curr = values[index]
    if (curr === prev) {
      return `数组必须严格升序，第 ${index + 1} 个数 ${curr} 与第 ${index} 个数重复。`
    }
    if (curr < prev) {
      return `数组必须严格升序，第 ${index + 1} 个数 ${curr} 小于第 ${index} 个数 ${prev}。`
    }
  }
  if (typeof key !== 'number' || !Number.isInteger(key)) {
    return '查找键 key 必须是整数。'
  }
  if (key < binarySearchRules.minValue || key > binarySearchRules.maxValue) {
    return `查找键 ${key} 超出范围，需在 ${binarySearchRules.minValue}…${binarySearchRules.maxValue} 之间。`
  }
  return null
}

/**
 * 解析折半查找输入。
 * 支持单串「有序数组 | key」（也接受「｜」「:」「：」「/」作为数组与 key 的分隔符），
 * 或双参数 parseBinarySearchInput(valuesText, keyText)。不抛异常。
 */
export function parseBinarySearchInput(text: string, keyText?: string): BinarySearchParseResult {
  if (typeof text !== 'string' || (keyText !== undefined && typeof keyText !== 'string')) {
    return { error: '请输入文本格式的有序数组与查找键 key。' }
  }

  let arrayPart: string
  let keyPart: string
  if (keyText !== undefined) {
    arrayPart = text.trim()
    keyPart = keyText.trim()
  } else {
    const source = text.trim()
    if (!source) {
      return { error: '请输入有序整数数组和目标值 key，格式如：7,11,18,25,33,41 | 41。' }
    }
    const parts = source.split(/[|｜:：/]/u)
    if (parts.length < 2) {
      return { error: '请用「|」分隔数组和查找键 key，例如：7,11,18,25 | 18。' }
    }
    if (parts.length > 2) {
      return { error: '只能包含一个「|」分隔符（左侧为有序数组，右侧为查找键 key）。' }
    }
    arrayPart = parts[0].trim()
    keyPart = parts[1].trim()
  }

  if (!arrayPart) {
    return {
      error: `数组不能为空，请输入 ${binarySearchRules.minCount}–${binarySearchRules.maxCount} 个严格升序的整数。`,
    }
  }
  const tokens = splitIntegerInput(arrayPart)
  if (!tokens) return { error: '数组分隔符两侧都需要整数。' }

  const values: number[] = []
  for (const [index, token] of tokens.entries()) {
    const position = index + 1
    const parsed = parseBoundedInteger(token)
    if (parsed === null) return { error: `数组第 ${position} 个数「${token}」不是整数。` }
    if (parsed < binarySearchRules.minValue || parsed > binarySearchRules.maxValue) {
      return {
        error: `数组第 ${position} 个数 ${token} 超出范围，需在 ${binarySearchRules.minValue}…${binarySearchRules.maxValue} 之间。`,
      }
    }
    values.push(parsed)
  }

  if (values.length < binarySearchRules.minCount || values.length > binarySearchRules.maxCount) {
    return {
      error: `数组需包含 ${binarySearchRules.minCount}–${binarySearchRules.maxCount} 个整数，当前识别到 ${values.length} 个。`,
    }
  }

  for (let index = 1; index < values.length; index += 1) {
    const prev = values[index - 1]
    const curr = values[index]
    if (curr === prev) {
      return { error: `数组必须严格升序，第 ${index + 1} 个数 ${curr} 与第 ${index} 个数重复。` }
    }
    if (curr < prev) {
      return {
        error: `数组必须严格升序，第 ${index + 1} 个数 ${curr} 小于第 ${index} 个数 ${prev}。`,
      }
    }
  }

  if (!keyPart) {
    return {
      error: `请输入查找键 key（${binarySearchRules.minValue}…${binarySearchRules.maxValue} 之间的整数）。`,
    }
  }
  const key = parseBoundedInteger(keyPart)
  if (key === null) return { error: `查找键「${keyPart}」不是整数。` }
  if (key < binarySearchRules.minValue || key > binarySearchRules.maxValue) {
    return {
      error: `查找键 ${keyPart} 超出范围，需在 ${binarySearchRules.minValue}…${binarySearchRules.maxValue} 之间。`,
    }
  }

  return { values, key }
}

export function formatBinarySearchInput(input: BinarySearchInput): string {
  return `${input.values.join(',')} | ${input.key}`
}

export interface BinarySearchElement {
  readonly id: string
  readonly value: number
}

export interface BinarySearchRange {
  readonly low: number
  readonly high: number
}

export interface BinarySearchSnapshot {
  readonly elements: readonly BinarySearchElement[]
  readonly key: number
  readonly low: number
  readonly high: number
  readonly mid: number | null
  /** 已排除的元素下标列表（i < low 或 i > high）。 */
  readonly excluded: readonly number[]
  /** 已排除的闭区间集合，便于文字或图形按段表达。 */
  readonly excludedRanges: readonly BinarySearchRange[]
  readonly comparisons: number
  /** 进行中为 null，找到为命中下标，失败为 -1。 */
  readonly result: number | null
  /** 失败时的插入位置（即最终 low）；进行中或找到时为 null。 */
  readonly insertIndex: number | null
}

export type BinarySearchAction =
  | { readonly kind: 'init'; readonly key: number; readonly low: number; readonly high: number }
  | {
      readonly kind: 'calcMid'
      readonly low: number
      readonly high: number
      readonly mid: number
      readonly value: number
    }
  | {
      readonly kind: 'compare'
      readonly mid: number
      readonly elementId: string
      readonly midValue: number
      readonly key: number
      readonly relation: 'eq' | 'gt' | 'lt'
    }
  | {
      readonly kind: 'shrinkLeft'
      readonly mid: number
      readonly previousHigh: number
      readonly nextLow: number
      readonly nextHigh: number
      readonly excludedCount: number
    }
  | {
      readonly kind: 'shrinkRight'
      readonly mid: number
      readonly previousLow: number
      readonly nextLow: number
      readonly nextHigh: number
      readonly excludedCount: number
    }
  | {
      readonly kind: 'found'
      readonly index: number
      readonly elementId: string
      readonly value: number
      readonly comparisons: number
    }
  | {
      readonly kind: 'notFound'
      readonly low: number
      readonly high: number
      readonly insertIndex: number
      readonly comparisons: number
    }

export type BinarySearchStep = AlgorithmStep<BinarySearchSnapshot, BinarySearchAction>

function computeExcludedRanges(length: number, low: number, high: number): BinarySearchRange[] {
  if (length === 0) return []
  if (low > high) return [{ low: 0, high: length - 1 }]
  const ranges: BinarySearchRange[] = []
  if (low > 0) ranges.push({ low: 0, high: low - 1 })
  if (high < length - 1) ranges.push({ low: high + 1, high: length - 1 })
  return ranges
}

export function createBinarySearchSteps(
  input: BinarySearchInput = binarySearchDefaultSample,
): BinarySearchStep[] {
  const error = validateBinarySearchInput(input)
  if (error) throw new RangeError(error)

  const elements: BinarySearchElement[] = input.values.map((value, index) => ({
    id: `e${index}`,
    value: value + 0,
  }))
  const key = input.key + 0
  const count = elements.length
  const steps: BinarySearchStep[] = []

  let low = 0
  let high = count - 1
  let mid: number | null = null
  let comparisons = 0
  let result: number | null = null
  let insertIndex: number | null = null
  let firstShrinkMarked = false

  function snapshot(): BinarySearchSnapshot {
    const excluded: number[] = []
    for (let index = 0; index < count; index += 1) {
      if (index < low || index > high) excluded.push(index)
    }
    return {
      elements: elements.map((element) => ({ ...element })),
      key,
      low,
      high,
      mid,
      excluded,
      excludedRanges: computeExcludedRanges(count, low, high),
      comparisons,
      result,
      insertIndex,
    }
  }

  function emit(
    action: BinarySearchAction,
    codeAnchors: readonly BinarySearchAnchor[],
    explanation: string,
    milestone?: { readonly label: string; readonly group?: string },
    checkpointId?: string,
  ) {
    steps.push({
      snapshot: snapshot(),
      codeAnchors,
      explanation,
      action,
      ...(milestone ? { milestone } : {}),
      ...(checkpointId ? { checkpointId } : {}),
    })
  }

  emit(
    { kind: 'init', key, low, high },
    ['binary.init'],
    `在严格升序数组中查找 ${key}，初始闭区间为 [${low}, ${high}]。`,
  )

  while (low <= high) {
    const currentMid = Math.floor((low + high) / 2)
    mid = currentMid
    const current = elements[currentMid]
    emit(
      { kind: 'calcMid', low, high, mid: currentMid, value: current.value },
      ['binary.calcMid'],
      `计算中点 mid = (${low} + ${high}) / 2 = ${currentMid}，对应元素 ${current.value}。`,
    )

    comparisons += 1
    if (current.value === key) {
      emit(
        {
          kind: 'compare',
          mid: currentMid,
          elementId: current.id,
          midValue: current.value,
          key,
          relation: 'eq',
        },
        ['binary.compareEq'],
        `第 ${comparisons} 次比较：L.elem[${currentMid}] = ${current.value} == ${key}，命中目标。`,
      )
      result = currentMid
      emit(
        {
          kind: 'found',
          index: currentMid,
          elementId: current.id,
          value: current.value,
          comparisons,
        },
        ['binary.found'],
        `查找成功，返回下标 ${currentMid}，共比较 ${comparisons} 次。`,
        { label: `命中下标 ${currentMid}` },
      )
      return steps
    }

    if (current.value > key) {
      const nextHigh = currentMid - 1
      const willExit = low > nextHigh
      const checkpointId = willExit
        ? BINARY_MISS_EXIT_CHECKPOINT
        : !firstShrinkMarked
          ? BINARY_FIRST_COMPARE_CHECKPOINT
          : undefined
      if (!willExit && !firstShrinkMarked) firstShrinkMarked = true

      emit(
        {
          kind: 'compare',
          mid: currentMid,
          elementId: current.id,
          midValue: current.value,
          key,
          relation: 'gt',
        },
        ['binary.compareGt'],
        `第 ${comparisons} 次比较：L.elem[${currentMid}] = ${current.value} > ${key}，目标只可能在左半区。`,
        undefined,
        checkpointId,
      )

      const previousHigh = high
      const excludedCount = previousHigh - nextHigh
      high = nextHigh
      mid = null
      emit(
        {
          kind: 'shrinkLeft',
          mid: currentMid,
          previousHigh,
          nextLow: low,
          nextHigh: high,
          excludedCount,
        },
        ['binary.shrinkLeft'],
        low <= high
          ? `将 high 更新为 mid - 1 = ${high}，区间缩至 [${low}, ${high}]，含中点共排除 ${excludedCount} 个元素。`
          : `将 high 更新为 mid - 1 = ${high}，此时 low(${low}) > high(${high})，查找区间已空。`,
        { label: low <= high ? `缩至左半区 [${low}, ${high}]` : '区间为空，退出循环' },
      )
    } else {
      const nextLow = currentMid + 1
      const willExit = nextLow > high
      const checkpointId = willExit
        ? BINARY_MISS_EXIT_CHECKPOINT
        : !firstShrinkMarked
          ? BINARY_FIRST_COMPARE_CHECKPOINT
          : undefined
      if (!willExit && !firstShrinkMarked) firstShrinkMarked = true

      emit(
        {
          kind: 'compare',
          mid: currentMid,
          elementId: current.id,
          midValue: current.value,
          key,
          relation: 'lt',
        },
        ['binary.compareLt'],
        `第 ${comparisons} 次比较：L.elem[${currentMid}] = ${current.value} < ${key}，目标只可能在右半区。`,
        undefined,
        checkpointId,
      )

      const previousLow = low
      const excludedCount = nextLow - previousLow
      low = nextLow
      mid = null
      emit(
        {
          kind: 'shrinkRight',
          mid: currentMid,
          previousLow,
          nextLow: low,
          nextHigh: high,
          excludedCount,
        },
        ['binary.shrinkRight'],
        low <= high
          ? `将 low 更新为 mid + 1 = ${low}，区间缩至 [${low}, ${high}]，含中点共排除 ${excludedCount} 个元素。`
          : `将 low 更新为 mid + 1 = ${low}，此时 low(${low}) > high(${high})，查找区间已空。`,
        { label: low <= high ? `缩至右半区 [${low}, ${high}]` : '区间为空，退出循环' },
      )
    }
  }

  result = -1
  insertIndex = low
  mid = null
  emit(
    { kind: 'notFound', low, high, insertIndex: low, comparisons },
    ['binary.notFound'],
    `区间为空（low = ${low} > high = ${high}），查找失败返回 -1；共比较 ${comparisons} 次，最终 low = ${low} 即插入位置。`,
    { label: `查找失败，插入位 ${low}` },
  )
  return steps
}
