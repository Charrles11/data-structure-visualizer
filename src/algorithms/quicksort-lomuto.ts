import type { AlgorithmStep } from './step'
import { splitIntegerInput } from './integer-input.ts'

/**
 * 末元素 Lomuto 快排的教学轨迹（纯函数，不依赖 DOM）。
 * 与 data/algo/sort2.js 的首元素基础演示互不影响。
 *
 * 约定：第 0 步是完整初始状态，之后每一步都是动作完成后的快照。
 * 元素用稳定 ID（按原始下标命名 e0、e1…），相同数值也能区分；交换时按 ID 跟踪。
 */

export const quickSortRules = { minCount: 2, maxCount: 16, minValue: -99, maxValue: 99 } as const

/** 设计方案第 3 节的固定教学样例。 */
export const quickSortTeachingSample: readonly number[] = [7, 2, 6, 3, 5]

/** 每一步 codeAnchors 只会取这里的值。C 需要把每个 ID 映射到 C++ 代码行或代码块。 */
export const quickSortAnchors = [
  'quick.init',
  'quick.recurse',
  'quick.pickPivot',
  'quick.compare',
  'quick.swap',
  'quick.skipSwap',
  'quick.keepGreater',
  'quick.placePivot',
  'quick.keepPivot',
  'quick.done',
] as const

export type QuickSortAnchor = (typeof quickSortAnchors)[number]

export type QuickSortParseResult = { readonly values: number[] } | { readonly error: string }

/**
 * 解析逗号、中英文逗号或空格分隔的整数。
 * 先逐个检查整数与值域（能指出第几个数），再检查个数。
 */
export function parseQuickSortInput(text: string): QuickSortParseResult {
  const tokens = splitIntegerInput(text)
  if (!tokens) return { error: '分隔符两侧都需要整数。' }
  const values: number[] = []
  for (const [index, token] of tokens.entries()) {
    const position = index + 1
    if (!/^-?\d+$/u.test(token)) return { error: `第 ${position} 个数「${token}」不是整数。` }
    const value = Number(token) + 0 // 加 0 把 -0 变成 0
    if (value < quickSortRules.minValue || value > quickSortRules.maxValue) {
      return {
        error: `第 ${position} 个数 ${token} 超出范围，需在 ${quickSortRules.minValue}…${quickSortRules.maxValue} 之间。`,
      }
    }
    values.push(value)
  }
  if (values.length < quickSortRules.minCount || values.length > quickSortRules.maxCount) {
    return {
      error: `请输入 ${quickSortRules.minCount}–${quickSortRules.maxCount} 个整数，当前识别到 ${values.length} 个。`,
    }
  }
  return { values }
}

export interface QuickSortElement {
  readonly id: string
  readonly value: number
}

export interface QuickSortRange {
  readonly low: number
  readonly high: number
}

export interface QuickSortSnapshot {
  /** 当前按位置排列的元素。 */
  readonly elements: readonly QuickSortElement[]
  /** 当前子区间（闭区间，下标）。 */
  readonly low: number
  readonly high: number
  /** 当前基准元素的 ID；分区结束后保留到归位步，进入新区间时清空。 */
  readonly pivotId: string | null
  /** 分区边界：小于等于基准的最后一个下标，初始为 low - 1（可能是 -1）。不在分区时为 null。 */
  readonly i: number | null
  /** 扫描位置。不在扫描时为 null。 */
  readonly j: number | null
  /** 已归位的元素 ID，按位置排列。 */
  readonly sortedIds: readonly string[]
  /** 尚未处理的子区间，第一个是下一个要处理的。 */
  readonly pending: readonly QuickSortRange[]
  /** 截至此步的比较次数（每个扫描位置 j 与基准比较一次）。 */
  readonly comparisons: number
  /** 截至此步的交换次数，只统计两个不同位置之间的交换。 */
  readonly swaps: number
}

export type QuickSortAction =
  | { readonly kind: 'init' }
  | {
      readonly kind: 'enter'
      readonly low: number
      readonly high: number
      readonly side: 'root' | 'left' | 'right'
    }
  | { readonly kind: 'pickPivot'; readonly pivotId: string; readonly index: number }
  | {
      readonly kind: 'compare'
      readonly j: number
      readonly elementId: string
      readonly result: 'le' | 'gt'
    }
  | { readonly kind: 'stay'; readonly j: number; readonly elementId: string }
  | {
      readonly kind: 'swap'
      readonly i: number
      readonly j: number
      readonly ids: readonly [string, string]
      readonly inPlace: boolean
    }
  | {
      readonly kind: 'placePivot'
      readonly from: number
      readonly to: number
      readonly pivotId: string
      readonly moved: boolean
    }
  | { readonly kind: 'done' }

export type QuickSortStep = AlgorithmStep<QuickSortSnapshot, QuickSortAction>

interface PendingRange extends QuickSortRange {
  readonly side: 'root' | 'left' | 'right'
}

export function createQuickSortSteps(values: readonly number[]): QuickSortStep[] {
  const elements: QuickSortElement[] = values.map((value, index) => ({ id: `e${index}`, value }))
  const count = elements.length
  const sorted = new Set<string>()
  const steps: QuickSortStep[] = []
  let pending: PendingRange[] = []
  let low = 0
  let high = count - 1
  let pivotId: string | null = null
  let i: number | null = null
  let j: number | null = null
  let comparisons = 0
  let swaps = 0

  if (count >= 2) pending = [{ low: 0, high: count - 1, side: 'root' }]
  else for (const element of elements) sorted.add(element.id)

  function exchange(a: number, b: number) {
    const tmp = elements[a]
    elements[a] = elements[b]
    elements[b] = tmp
  }

  function snapshot(): QuickSortSnapshot {
    return {
      elements: elements.map((element) => ({ ...element })),
      low,
      high,
      pivotId,
      i,
      j,
      sortedIds: elements.filter((element) => sorted.has(element.id)).map((element) => element.id),
      pending: pending.map((range) => ({ low: range.low, high: range.high })),
      comparisons,
      swaps,
    }
  }

  function emit(
    action: QuickSortAction,
    codeAnchors: readonly QuickSortAnchor[],
    explanation: string,
    milestone?: { label: string },
  ) {
    steps.push({
      snapshot: snapshot(),
      codeAnchors,
      explanation,
      action,
      ...(milestone ? { milestone } : {}),
    })
  }

  emit(
    { kind: 'init' },
    ['quick.init'],
    count >= 2
      ? `从 [${values.join(', ')}] 开始，整个数组是第一个待处理区间。这一步还没有比较或交换。`
      : `只有 ${count} 个元素，无需排序。`,
  )

  while (pending.length > 0) {
    const range = pending.shift()!
    low = range.low
    high = range.high
    pivotId = null
    i = null
    j = null
    const where = range.side === 'left' ? '左子区间' : range.side === 'right' ? '右子区间' : '区间'
    emit(
      { kind: 'enter', low, high, side: range.side },
      ['quick.recurse'],
      `进入${where} [${low}, ${high}]，共 ${high - low + 1} 个元素。`,
      range.side === 'root' ? undefined : { label: `进入${where} [${low}, ${high}]` },
    )

    const pivot = elements[high]
    pivotId = pivot.id
    let boundary = low - 1
    i = boundary
    emit(
      { kind: 'pickPivot', pivotId: pivot.id, index: high },
      ['quick.pickPivot'],
      `取末元素 ${pivot.value} 作基准（下标 ${high}）。左区还为空，所以 i = ${low} − 1 = ${boundary}。只扫描 [${low}, ${high - 1}]。`,
    )

    for (let scan = low; scan < high; scan += 1) {
      j = scan
      i = boundary
      const current = elements[scan]
      comparisons += 1
      const lessOrEqual = current.value <= pivot.value
      emit(
        { kind: 'compare', j: scan, elementId: current.id, result: lessOrEqual ? 'le' : 'gt' },
        ['quick.compare'],
        lessOrEqual
          ? `${current.value} ≤ ${pivot.value}，下一步扩大左区。当前只做比较。`
          : `${current.value} > ${pivot.value}，下一步保留在右区。当前只做比较。`,
      )

      if (lessOrEqual) {
        boundary += 1
        i = boundary
        const leftReason =
          current.value === pivot.value
            ? `与基准 ${pivot.value} 相等也满足 ≤`
            : `${current.value} < ${pivot.value}`
        const target = elements[boundary]
        const ids: [string, string] = [target.id, current.id]
        if (boundary === scan) {
          emit(
            { kind: 'swap', i: boundary, j: scan, ids, inPlace: true },
            ['quick.skipSwap'],
            `${leftReason}，左区扩大到 i = ${boundary}。此时 i = j，原地交换不计次数。`,
          )
        } else {
          exchange(boundary, scan)
          swaps += 1
          emit(
            { kind: 'swap', i: boundary, j: scan, ids, inPlace: false },
            ['quick.swap'],
            `${leftReason}，左区扩大到 i = ${boundary}。交换 A[${boundary}] 与 A[${scan}]，把 ${target.value} 移到右区。`,
            { label: `交换 A[${boundary}] 与 A[${scan}]` },
          )
        }
      } else {
        emit(
          { kind: 'stay', j: scan, elementId: current.id },
          ['quick.keepGreater'],
          `${current.value} > ${pivot.value}，不能扩大左区。i 保持 ${boundary}，j 仍为 ${scan}。${scan + 1 < high ? `下一步比较 A[${scan + 1}]。` : '扫描结束，下一步放置基准。'}`,
        )
      }
    }

    // 扫描结束：把基准放到 i + 1
    const to = boundary + 1
    const moved = to !== high
    if (moved) {
      exchange(to, high)
      swaps += 1
    }
    sorted.add(pivot.id)
    const leftWidth = to - low
    const rightWidth = high - to
    const children: PendingRange[] = []
    const singleNotes: string[] = []
    if (leftWidth === 1) {
      sorted.add(elements[low].id)
      singleNotes.push(`下标 ${low} 只剩一个元素，已归位`)
    } else if (leftWidth >= 2) {
      children.push({ low, high: to - 1, side: 'left' })
    }
    if (rightWidth === 1) {
      sorted.add(elements[high].id)
      singleNotes.push(`下标 ${high} 只剩一个元素，已归位`)
    } else if (rightWidth >= 2) {
      children.push({ low: to + 1, high, side: 'right' })
    }
    pending = [...children, ...pending]
    j = null
    i = boundary
    const moveText = moved
      ? `基准 ${pivot.value} 与 A[${to}] 交换，归位到下标 ${to}`
      : `基准 ${pivot.value} 已在下标 ${to}，无需交换，直接归位`
    const tail = singleNotes.length ? `；${singleNotes.join('，')}` : ''
    emit(
      { kind: 'placePivot', from: high, to, pivotId: pivot.id, moved },
      [moved ? 'quick.placePivot' : 'quick.keepPivot'],
      `左区有 ${leftWidth} 个元素，基准紧跟左区，位置是 i + 1 = ${to}。${moveText}；左边都 ≤ ${pivot.value}，右边都 > ${pivot.value}${tail}。`,
      { label: `基准 ${pivot.value} 已归位（下标 ${to}）` },
    )
  }

  low = 0
  high = count - 1
  pivotId = null
  i = null
  j = null
  pending = []
  for (const element of elements) sorted.add(element.id)
  emit(
    { kind: 'done' },
    ['quick.done'],
    `排序完成：${elements.map((element) => element.value).join(', ')}。共比较 ${comparisons} 次，交换 ${swaps} 次。`,
  )
  return steps
}
