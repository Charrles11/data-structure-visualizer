import { arrState, mk } from '../data/algo/_util.js'
import { toPlayerFrames } from '../workbench/track.ts'
import {
  createQuickSortSteps,
  parseQuickSortInput,
  quickSortTeachingSample,
} from './quicksort-lomuto.ts'
import type { QuickSortAnchor, QuickSortSnapshot, QuickSortStep } from './quicksort-lomuto'

export { parseQuickSortInput }

// 代码面板以这份清单为 C 源码，并沿用现有的 C++ 前导行偏移。
const code = [
  '// Lomuto 快排：以当前区间的末元素为基准',
  'void lomutoQuickSort(int arr[], int low, int high) {',
  '    if (low >= high) return;',
  '    int pivot = arr[high];',
  '    int i = low - 1;',
  '    for (int j = low; j < high; ++j) {',
  '        if (arr[j] <= pivot) {',
  '            ++i;',
  '            if (i != j) {',
  '                int value = arr[i];',
  '                arr[i] = arr[j];',
  '                arr[j] = value;',
  '            }',
  '        } else {',
  '            // 当前元素留在右侧。',
  '        }',
  '    }',
  '    int k = i + 1;',
  '    if (k != high) {',
  '        arr[high] = arr[k];',
  '        arr[k] = pivot;',
  '    }',
  '    lomutoQuickSort(arr, low, k - 1);',
  '    lomutoQuickSort(arr, k + 1, high);',
  '    return; // 当前区间排序完成',
  '}',
]

export const lomutoAnchorLines = {
  'quick.init': 0,
  'quick.recurse': 1,
  'quick.pickPivot': 3,
  'quick.compare': 6,
  'quick.swap': 11,
  'quick.skipSwap': 8,
  'quick.keepGreater': 14,
  'quick.placePivot': 20,
  'quick.keepPivot': 18,
  'quick.done': 24,
} as const satisfies Record<QuickSortAnchor, number>

function nextScanIndex({ action, snapshot: { low, high, j } }: QuickSortStep) {
  if (action.kind === 'enter' || action.kind === 'pickPivot') return low
  return j !== null && j + 1 < high ? j + 1 : null
}

function toState(step: QuickSortStep) {
  const { action, snapshot } = step
  const { elements, low, high, pivotId, i, j, comparisons, swaps } = snapshot
  const arr = elements.map(({ value }) => value)
  const ids = elements.map(({ id }) => id)
  const pivotIndex = pivotId === null ? -1 : ids.indexOf(pivotId)
  const settled = new Set(snapshot.sortedIds)
  const markers = []
  // i 在区间左侧时只在数值面板显示，避免把指针画到上一个区间。
  if (i !== null && i >= low) markers.push(mk(i, 'i', 'pri'))
  if (j !== null) markers.push(mk(j, 'j', 'cyan'))
  if (pivotIndex >= 0) markers.push(mk(pivotIndex, 'pivot', 'gold'))

  let highlight: number[] = []
  if (action.kind === 'pickPivot') highlight = [action.index]
  if (action.kind === 'stay') highlight = [action.j]
  if (action.kind === 'swap') highlight = action.inPlace ? [action.i] : [action.i, action.j]
  if (action.kind === 'placePivot') highlight = [action.to]

  return {
    ...arrState(arr),
    kind: 'array' as const,
    bars: arr.every((value) => value >= 0),
    highlight,
    compare: action.kind === 'compare' ? [action.j, pivotIndex] : [],
    sorted: ids.flatMap((id, index) => (settled.has(id) ? [index] : [])),
    markers,
    ids,
    elementIds: ids,
    low,
    high,
    pivotId,
    i,
    j,
    nextJ: nextScanIndex(step),
    comparisons,
    swaps,
  }
}

function toVars({ elements, low, high, pivotId, i, j, comparisons, swaps }: QuickSortSnapshot) {
  const pivot = elements.find(({ id }) => id === pivotId)
  return [
    { k: '区间', v: `[${low}, ${high}]` },
    { k: '基准', v: pivot?.value ?? '—' },
    { k: 'i', v: i ?? '—' },
    { k: 'j', v: j ?? '—' },
    { k: '比较次数', v: comparisons },
    { k: '交换次数', v: swaps },
  ]
}

function build(values: readonly number[]) {
  const numbers = Array.from(values)
  if (numbers.some((value) => typeof value !== 'number')) throw new Error('请输入整数数组。')
  const parsed = parseQuickSortInput(numbers.join(','))
  if ('error' in parsed) throw new Error(parsed.error)
  return toPlayerFrames(createQuickSortSteps(parsed.values), {
    anchorLines: lomutoAnchorLines,
    toState,
    toVars: (step) => toVars(step.snapshot),
  })
}

export const lomutoWorkbenchDemo = {
  code,
  def: [...quickSortTeachingSample],
  input: quickSortTeachingSample.join(','),
  parseInput: parseQuickSortInput,
  build,
}
