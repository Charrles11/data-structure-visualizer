import { arrState, mk } from '../data/algo/_util.js'
import { toPlayerFrames } from '../workbench/track.ts'
import {
  binarySearchDefaultSample,
  createBinarySearchSteps,
  formatBinarySearchInput,
  parseBinarySearchInput,
  validateBinarySearchInput,
} from './binary-search.ts'
import type {
  BinarySearchAnchor,
  BinarySearchInput,
  BinarySearchSnapshot,
  BinarySearchStep,
} from './binary-search.ts'

export { parseBinarySearchInput }

// 与基础演示 search.js 的 binCode 保持逐行一致。
const code = [
  '// 折半查找：每次砍掉一半区间',
  'int Binary_Search(SSTable L, ElemType key) {',
  '    int low = 0, high = L.length - 1, mid;',
  '    while (low <= high) {',
  '        mid = (low + high) / 2;',
  '        if (L.elem[mid] == key) return mid;      // 找到',
  '        else if (L.elem[mid] > key)',
  '            high = mid - 1;                      // 去左半区',
  '        else',
  '            low = mid + 1;                       // 去右半区',
  '    }',
  '    return -1;',
  '}',
]

export const binarySearchAnchorLines = {
  'binary.init': 2,
  'binary.calcMid': 4,
  'binary.compareEq': 5,
  'binary.compareGt': 6,
  'binary.compareLt': 8,
  'binary.shrinkLeft': 7,
  'binary.shrinkRight': 9,
  'binary.found': 5,
  'binary.notFound': 11,
} as const satisfies Record<BinarySearchAnchor, number>

function toState(step: BinarySearchStep) {
  const { action, snapshot } = step
  const {
    elements,
    key,
    low,
    high,
    mid,
    excluded,
    excludedRanges,
    comparisons,
    result,
    insertIndex,
  } = snapshot
  const arr = elements.map(({ value }) => value)
  const ids = elements.map(({ id }) => id)
  const markers = []
  if (low <= high) {
    markers.push(mk(low, 'low', 'pri'))
    if (mid !== null && mid >= low && mid <= high) {
      markers.push(mk(mid, 'mid', 'cyan'))
    }
    markers.push(mk(high, 'high', 'gold'))
  }

  let highlight: number[] = []
  let compare: number[] = []
  let sorted: number[] = []
  if (action.kind === 'calcMid') highlight = [action.mid]
  if (action.kind === 'compare') compare = [action.mid]
  if (action.kind === 'found') {
    highlight = [action.index]
    sorted = [action.index]
  }

  let note = `查找 ${key}　区间 [${low}, ${high}]`
  if (action.kind === 'calcMid') {
    note = `查找 ${key}　mid = ${action.mid}（值 ${action.value}）`
  } else if (action.kind === 'compare') {
    const symbol = action.relation === 'eq' ? '==' : action.relation === 'gt' ? '>' : '<'
    note = `比较 ${action.midValue} ${symbol} ${key}`
  } else if (action.kind === 'shrinkLeft' || action.kind === 'shrinkRight') {
    note =
      low <= high
        ? `缩至 [${low}, ${high}]，排除 ${action.excludedCount} 个`
        : `low = ${low} > high = ${high}，区间为空`
  } else if (action.kind === 'found') {
    note = `命中下标 ${action.index}，共比较 ${comparisons} 次`
  } else if (action.kind === 'notFound') {
    note = `未找到（-1），插入位置 low = ${insertIndex}`
  }

  return {
    ...arrState(arr, {
      note,
      highlight,
      compare,
      sorted,
      markers,
      excluded: [...excluded],
    }),
    kind: 'array' as const,
    bars: false,
    ids,
    elementIds: ids,
    key,
    low,
    high,
    mid,
    excludedRanges: excludedRanges.map((range) => ({ ...range })),
    comparisons,
    result,
    insertIndex,
  }
}

function toVars(snapshot: BinarySearchSnapshot) {
  const { key, low, high, mid, comparisons, result, insertIndex } = snapshot
  const resultText =
    result === null
      ? '查找中'
      : result >= 0
        ? `下标 ${result}`
        : `未找到 (-1)，插入位 ${insertIndex}`
  return [
    { k: 'key', v: key },
    { k: 'low', v: low },
    { k: 'high', v: high },
    { k: 'mid', v: mid ?? '—' },
    { k: '比较次数', v: comparisons },
    { k: '结果', v: resultText },
  ]
}

function resolveInput(
  input: BinarySearchInput | readonly number[] | string,
  fallbackKey?: number,
): BinarySearchInput {
  if (typeof input === 'string') {
    const parsed = parseBinarySearchInput(input)
    if ('error' in parsed) throw new Error(parsed.error)
    return parsed
  }
  if (Array.isArray(input)) {
    const candidate: BinarySearchInput = {
      values: Array.from(input),
      key: fallbackKey ?? binarySearchDefaultSample.key,
    }
    const error = validateBinarySearchInput(candidate)
    if (error) throw new Error(error)
    return candidate
  }
  const error = validateBinarySearchInput(input)
  if (error) throw new Error(error)
  return input as BinarySearchInput
}

export function buildBinarySearchFrames(
  input: BinarySearchInput | readonly number[] | string = binarySearchDefaultSample,
  fallbackKey?: number,
) {
  const resolved = resolveInput(input, fallbackKey)
  return toPlayerFrames(createBinarySearchSteps(resolved), {
    anchorLines: binarySearchAnchorLines,
    toState,
    toVars: (step) => toVars(step.snapshot),
  })
}

export const binarySearchWorkbenchDemo = {
  code,
  def: {
    values: [...binarySearchDefaultSample.values],
    key: binarySearchDefaultSample.key,
  },
  input: formatBinarySearchInput(binarySearchDefaultSample),
  parseInput: parseBinarySearchInput,
  build: buildBinarySearchFrames,
}
