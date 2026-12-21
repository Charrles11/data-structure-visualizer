import assert from 'node:assert/strict'
import {
  createQuickSortSteps,
  parseQuickSortInput,
  quickSortAnchors,
  quickSortTeachingSample,
} from '../src/algorithms/quicksort-lomuto.ts'

let passed = 0
function test(name, fn) {
  try {
    fn()
  } catch (error) {
    console.error('FAIL - ' + name)
    throw error
  }
  passed += 1
  console.log('ok - ' + name)
}

/** 独立的手写 Lomuto 参考实现：末元素为基准，统计比较与交换（只算两个不同位置之间的交换）。 */
function referenceLomuto(values) {
  const a = [...values]
  let comparisons = 0
  let swaps = 0
  function sortRange(lo, hi) {
    if (hi - lo < 1) return
    const pivot = a[hi]
    let boundary = lo - 1
    for (let j = lo; j < hi; j += 1) {
      comparisons += 1
      if (a[j] <= pivot) {
        boundary += 1
        if (boundary !== j) {
          ;[a[boundary], a[j]] = [a[j], a[boundary]]
          swaps += 1
        }
      }
    }
    const to = boundary + 1
    if (to !== hi) {
      ;[a[to], a[hi]] = [a[hi], a[to]]
      swaps += 1
    }
    sortRange(lo, to - 1)
    sortRange(to + 1, hi)
  }
  sortRange(0, a.length - 1)
  return { sorted: a, comparisons, swaps }
}

function ids(snapshot) {
  return snapshot.elements.map((element) => element.id)
}
function values(snapshot) {
  return snapshot.elements.map((element) => element.value)
}

/** 通用检查：对任意输入都要满足的性质。 */
function verifyCase(name, input) {
  test(name, () => {
    const steps = createQuickSortSteps(input)
    const ref = referenceLomuto(input)
    const expectedIds = input.map((_, index) => 'e' + index).sort()
    const last = steps.at(-1).snapshot

    // 结果有序，计数与参考实现一致
    assert.deepEqual(
      values(last),
      [...input].sort((x, y) => x - y),
    )
    assert.equal(last.comparisons, ref.comparisons, 'comparisons')
    assert.equal(last.swaps, ref.swaps, 'swaps')
    assert.deepEqual(steps.at(-1).action, { kind: 'done' })
    assert.deepEqual([...last.sortedIds].sort(), expectedIds)

    // 元素 ID 集合从头到尾不变；每步都有 codeAnchors，且 ID 都在约定列表里
    for (const [index, step] of steps.entries()) {
      assert.deepEqual([...ids(step.snapshot)].sort(), expectedIds, `ids at step ${index}`)
      assert(step.codeAnchors.length >= 1, `step ${index} has no codeAnchors`)
      for (const anchor of step.codeAnchors)
        assert(quickSortAnchors.includes(anchor), `unknown anchor ${anchor}`)
      assert(
        typeof step.explanation === 'string' && step.explanation.length > 0,
        `step ${index} explanation`,
      )
    }

    // 第 0 步是初始状态，之后计数单调不减
    assert.equal(steps[0].action.kind, 'init')
    assert.equal(steps[0].snapshot.comparisons, 0)
    assert.equal(steps[0].snapshot.swaps, 0)
    assert.deepEqual(values(steps[0].snapshot), input)
    for (let k = 1; k < steps.length; k += 1) {
      assert(
        steps[k].snapshot.comparisons >= steps[k - 1].snapshot.comparisons,
        `comparisons not monotonic at ${k}`,
      )
      assert(steps[k].snapshot.swaps >= steps[k - 1].snapshot.swaps, `swaps not monotonic at ${k}`)
    }

    // 已归位集合只增不减
    for (let k = 1; k < steps.length; k += 1) {
      const before = new Set(steps[k - 1].snapshot.sortedIds)
      for (const id of before)
        assert(steps[k].snapshot.sortedIds.includes(id), `sorted id lost at ${k}`)
    }

    // 每次归位：左边都 ≤ 基准，右边都 > 基准（基准前一步的区间内）
    for (const [k, step] of steps.entries()) {
      if (step.action.kind !== 'placePivot') continue
      const { low, high } = step.snapshot
      const { to } = step.action
      const v = step.snapshot.elements[to].value
      assert.equal(step.snapshot.elements[to].id, step.action.pivotId, `pivot at ${to} step ${k}`)
      for (let p = low; p < to; p += 1)
        assert(step.snapshot.elements[p].value <= v, `left side at ${k}`)
      for (let p = to + 1; p <= high; p += 1)
        assert(step.snapshot.elements[p].value > v, `right side at ${k}`)
    }

    // 子区间只在长度 ≥ 2 时进入
    for (const step of steps) {
      if (step.action.kind === 'enter')
        assert(step.action.high > step.action.low, 'enter a range of length >= 2 only')
    }

    // 快照互相独立：改其中一步不影响别的步
    const serialized = steps.map((step) => JSON.stringify(step.snapshot))
    const k = Math.floor(steps.length / 2)
    if (steps[k].snapshot.elements.length > 0) {
      steps[k].snapshot.elements[0].value = 12345
      steps.forEach((step, index) => {
        if (index !== k)
          assert.equal(
            JSON.stringify(step.snapshot),
            serialized[index],
            `snapshot ${index} shared with ${k}`,
          )
      })
    }
  })
}

// ---------- 样例 [7,2,6,3,5] ----------

test('sample: first partition ends with [2,3,5,7,6], pivot at index 2', () => {
  assert.deepEqual(quickSortTeachingSample, [7, 2, 6, 3, 5])
  const steps = createQuickSortSteps(quickSortTeachingSample)
  const placeIndex = steps.findIndex((step) => step.action.kind === 'placePivot')
  const place = steps[placeIndex]
  assert.deepEqual(values(place.snapshot), [2, 3, 5, 7, 6])
  assert.equal(place.action.to, 2)
  assert.equal(place.snapshot.elements[2].id, place.action.pivotId)
  assert.equal(place.snapshot.elements[2].value, 5)
  assert.equal(place.milestone?.label.includes('已归位'), true)
  const leftEnter = steps.findIndex(
    (step, index) =>
      index > placeIndex &&
      step.action.kind === 'enter' &&
      step.action.low === 0 &&
      step.action.high === 1,
  )
  const rightEnter = steps.findIndex(
    (step, index) =>
      index > placeIndex &&
      step.action.kind === 'enter' &&
      step.action.low === 3 &&
      step.action.high === 4,
  )
  assert(leftEnter > placeIndex, 'left sub-range [0,1] appears after the first placement')
  assert(rightEnter > placeIndex, 'right sub-range [3,4] appears after the first placement')
  assert.equal(steps[leftEnter].milestone?.label, '进入左子区间 [0, 1]')
  assert.equal(steps[rightEnter].milestone?.label, '进入右子区间 [3, 4]')
})

test('sample: first comparison and first move match the explanation format', () => {
  const steps = createQuickSortSteps(quickSortTeachingSample)
  const compares = steps.filter((step) => step.action.kind === 'compare')
  assert.equal(compares[0].explanation, '7 > 5，下一步保留在右区。当前只做比较。')
  assert.equal(compares[1].explanation, '2 ≤ 5，下一步扩大左区。当前只做比较。')
  const firstSwap = steps.find((step) => step.action.kind === 'swap')
  assert.equal(firstSwap.action.inPlace, false)
  assert.equal(firstSwap.snapshot.swaps, 1)
})

test('sample: the sample yields the expected reference counts', () => {
  const ref = referenceLomuto(quickSortTeachingSample)
  const last = createQuickSortSteps(quickSortTeachingSample).at(-1).snapshot
  assert.equal(last.comparisons, ref.comparisons)
  assert.equal(last.swaps, ref.swaps)
})

// ---------- 生成器用例 ----------

verifyCase('sample [7,2,6,3,5]', quickSortTeachingSample)
verifyCase('duplicates [3,3,3]', [3, 3, 3])
verifyCase('negatives and duplicates [5,-2,5,0,-2]', [5, -2, 5, 0, -2])
verifyCase('already sorted [1,2,3,4,5,6]', [1, 2, 3, 4, 5, 6])
verifyCase('reversed [9,7,5,3,1]', [9, 7, 5, 3, 1])
verifyCase('two elements ascending [1,2]', [1, 2])
verifyCase('two elements descending [2,1]', [2, 1])
verifyCase('all negative [-5,-99,-1]', [-5, -99, -1])
verifyCase('boundary values [99,-99,0,0]', [99, -99, 0, 0])
verifyCase('all equal, 16 zeros', Array(16).fill(0))

// 16 个元素：固定种子的线性同余数列，结果可复现
let seed = 20261204
function nextValue() {
  seed = (seed * 1103515245 + 12345) % 2147483648
  return (seed % 199) - 99
}
const sixteen = Array.from({ length: 16 }, nextValue)
verifyCase('sixteen pseudo-random values in -99..99: ' + sixteen.join(','), sixteen)

test('a single element yields init and done only, already sorted', () => {
  const steps = createQuickSortSteps([4])
  assert.deepEqual(
    steps.map((step) => step.action.kind),
    ['init', 'done'],
  )
  assert.deepEqual([...steps[1].snapshot.sortedIds], ['e0'])
})

test('in-place swaps are reported and not counted as swaps', () => {
  const steps = createQuickSortSteps([3, 3, 3])
  const inPlace = steps.filter((step) => step.action.kind === 'swap' && step.action.inPlace)
  assert(inPlace.length > 0, 'expected at least one in-place swap step')
  for (const step of inPlace) {
    assert(step.explanation.includes('原地交换'), 'explanation names in-place swap')
    assert.match(step.explanation, /与基准 3 相等也满足 ≤/)
  }
  const real = steps.filter((step) => step.action.kind === 'swap' && !step.action.inPlace).length
  assert.equal(
    steps.at(-1).snapshot.swaps,
    real + steps.filter((step) => step.action.kind === 'placePivot' && step.action.moved).length,
  )
})

test('duplicate values keep distinct element ids', () => {
  const steps = createQuickSortSteps([3, 3, 3])
  assert.deepEqual([...ids(steps[0].snapshot)], ['e0', 'e1', 'e2'])
})

// ---------- 解析器 ----------

function assertError(text, pattern) {
  const result = parseQuickSortInput(text)
  assert('error' in result, `expected error for ${JSON.stringify(text)}`)
  if (pattern)
    assert(
      result.error.includes(pattern),
      `message for ${JSON.stringify(text)} should include ${pattern}: ${result.error}`,
    )
}

test('parser rejects zero, one and seventeen values with a count message', () => {
  assertError('', '当前识别到 0 个')
  assertError('   ', '当前识别到 0 个')
  assertError('7', '当前识别到 1 个')
  assertError(Array.from({ length: 17 }, (_, k) => k).join(' '), '当前识别到 17 个')
})

test('parser rejects 100, -100 and reports the position', () => {
  assertError('100', '超出范围')
  assertError('-100', '超出范围')
  assertError('1 100', '第 2 个数 100 超出范围')
})

test('parser rejects non-integers and reports the position', () => {
  assertError('1.5', '第 1 个数「1.5」不是整数')
  assertError('abc', '第 1 个数「abc」不是整数')
  assertError('1 2 x', '第 3 个数「x」不是整数')
})

test('parser accepts mixed separators and trims spaces', () => {
  assert.deepEqual(parseQuickSortInput(' 7, 2 6,3 ,5 '), { values: [7, 2, 6, 3, 5] })
  assert.deepEqual(parseQuickSortInput('1，2 ，3'), { values: [1, 2, 3] })
  assert.deepEqual(parseQuickSortInput('-99 99'), { values: [-99, 99] })
  assert.deepEqual(parseQuickSortInput('3 3'), { values: [3, 3] })
})

test('parser accepts exactly 2 and exactly 16 values', () => {
  assert.deepEqual(parseQuickSortInput('1 2'), { values: [1, 2] })
  assert.equal(
    parseQuickSortInput(Array.from({ length: 16 }, (_, k) => k).join(',')).values.length,
    16,
  )
})

console.log(`Verified quicksort Lomuto trace: ${passed} cases passed.`)
