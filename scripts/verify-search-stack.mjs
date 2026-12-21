import assert from 'node:assert/strict'
import { createPinia } from 'pinia'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createServer } from 'vite'

import {
  binarySearchAnchors,
  binarySearchDefaultSample,
  binarySearchMissSample,
  binarySearchSingleElementMissSample,
  createBinarySearchSteps,
  parseBinarySearchInput,
} from '../src/algorithms/binary-search.ts'
import {
  binarySearchAnchorLines,
  binarySearchWorkbenchDemo,
  buildBinarySearchFrames,
} from '../src/algorithms/binary-search-workbench.ts'
import {
  SEQ_STACK_MAX_SIZE,
  createSeqStackSteps,
  parseSeqStackInput,
  seqStackAnchors,
  seqStackDefaultSample,
  seqStackOverflowSample,
  seqStackUnderflowSample,
} from '../src/algorithms/seq-stack.ts'
import {
  buildSeqStackFrames,
  buildSeqStackTrack,
  seqStackAnchorLines,
  seqStackWorkbenchDemo,
} from '../src/algorithms/seq-stack-workbench.ts'
import {
  binarySearchQuizzes,
  makeBinarySearchMissQuiz,
  makeBinarySearchRangeQuiz,
  restoreBinarySearchQuiz,
} from '../src/practice/binarySearchQuiz.ts'
import {
  makeSeqStackOverflowQuiz,
  makeSeqStackPopQuiz,
  restoreSeqStackQuiz,
  seqStackQuizzes,
} from '../src/practice/seqStackQuiz.ts'
import { makeCodeListings } from '../src/data/algo/code-listings.js'

if (process.argv.includes('--samples')) {
  const all = [...binarySearchQuizzes, ...seqStackQuizzes]
  const payload = Object.fromEntries(
    all.map((quiz) => [
      quiz.id,
      {
        id: quiz.id,
        slug: quiz.slug,
        title: quiz.title,
        values: quiz.values,
        prompt: quiz.prompt,
        options: quiz.options,
        answer: quiz.answer,
        explanation: quiz.explanation,
        optionFeedback: quiz.optionFeedback,
        reach: quiz.reach,
        revealAt: quiz.revealAt,
        recipe: quiz.recipe,
        recipeJson: JSON.stringify(quiz.recipe),
        beforeFrame: quiz.frames[quiz.reach],
        revealFrame: quiz.frames[quiz.revealAt],
      },
    ]),
  )
  console.log(JSON.stringify(payload, null, 2))
  process.exit(0)
}

let passed = 0
async function check(name, fn) {
  try {
    await fn()
  } catch (error) {
    console.error(`FAIL - ${name}`)
    throw error
  }
  passed += 1
  console.log(`ok - ${name}`)
}

/** 独立手写的折半查找参考实现，返回命中下标（或 -1）、最终 low、比较次数。 */
function referenceBinarySearch(values, key) {
  let low = 0
  let high = values.length - 1
  let comparisons = 0
  while (low <= high) {
    const mid = Math.floor((low + high) / 2)
    comparisons += 1
    if (values[mid] === key) return { result: mid, low, high, comparisons, insertIndex: null }
    if (values[mid] > key) high = mid - 1
    else low = mid + 1
  }
  return { result: -1, low, high, comparisons, insertIndex: low }
}

/** 独立手写的顺序栈参考实现，每条操作完成后记录 top、底层数组、返回值与读出值。 */
function referenceSeqStack(capacity, ops) {
  const data = Array.from({ length: capacity }, () => null)
  let top = -1
  const outcomes = []
  for (const item of ops) {
    if (item.op === 'push') {
      if (top === capacity - 1) {
        outcomes.push({ ok: false, top, data: [...data], readValue: null })
      } else {
        top += 1
        data[top] = item.value
        outcomes.push({ ok: true, top, data: [...data], readValue: null })
      }
    } else {
      if (top === -1) {
        outcomes.push({ ok: false, top, data: [...data], readValue: null })
      } else {
        const x = data[top]
        top -= 1
        outcomes.push({ ok: true, top, data: [...data], readValue: x })
      }
    }
  }
  return { top, data, outcomes }
}

// ==================== 1. 折半查找参考实现对照 ====================

const binaryCases = [
  ['default hit middle (key=41)', binarySearchDefaultSample],
  ['hit first element (key=7)', { values: binarySearchDefaultSample.values, key: 7 }],
  ['hit last element (key=88)', { values: binarySearchDefaultSample.values, key: 88 }],
  ['hit exact first mid (key=33)', { values: binarySearchDefaultSample.values, key: 33 }],
  ['miss fixed sample (key=40)', binarySearchMissSample],
  ['miss via low==high (key=55)', binarySearchSingleElementMissSample],
  ['miss smaller than min (key=-10)', { values: binarySearchDefaultSample.values, key: -10 }],
  ['miss larger than max (key=99)', { values: binarySearchDefaultSample.values, key: 99 }],
  ['2 elements hit first', { values: [-99, 99], key: -99 }],
  ['2 elements hit second', { values: [-99, 99], key: 99 }],
  ['2 elements miss middle', { values: [-99, 99], key: 0 }],
  ['2 elements miss below', { values: [-99, 99], key: -99 + 0 - 0, keyOverride: -98 }],
  ['16 elements hit first', { values: Array.from({ length: 16 }, (_, i) => i * 5 - 30), key: -30 }],
  ['16 elements hit last', { values: Array.from({ length: 16 }, (_, i) => i * 5 - 30), key: 45 }],
  [
    '16 elements miss middle',
    { values: Array.from({ length: 16 }, (_, i) => i * 5 - 30), key: 12 },
  ],
  ['16 elements miss above', { values: Array.from({ length: 16 }, (_, i) => i * 5 - 30), key: 90 }],
].map(([label, cfg]) => [label, { values: cfg.values, key: cfg.keyOverride ?? cfg.key }])

for (const [label, input] of binaryCases) {
  await check(`binary-search reference match: ${label}`, () => {
    const steps = createBinarySearchSteps(input)
    const frames = buildBinarySearchFrames(input)
    const ref = referenceBinarySearch(input.values, input.key)
    const expectedIds = input.values.map((_, index) => `e${index}`)

    assert.equal(steps.length, frames.length)
    assert.equal(steps[0].action.kind, 'init')
    assert.equal(steps[0].snapshot.comparisons, 0)
    assert.equal(steps[0].snapshot.low, 0)
    assert.equal(steps[0].snapshot.high, input.values.length - 1)
    assert.deepEqual(steps[0].snapshot.excluded, [])

    const last = steps.at(-1)
    assert.equal(last.snapshot.result, ref.result)
    assert.equal(last.snapshot.comparisons, ref.comparisons)
    assert.equal(last.snapshot.low, ref.low)
    assert.equal(last.snapshot.high, ref.high)
    assert.equal(last.snapshot.insertIndex, ref.insertIndex)
    if (ref.result >= 0) {
      assert.equal(last.action.kind, 'found')
      assert.equal(last.action.index, ref.result)
    } else {
      assert.equal(last.action.kind, 'notFound')
      assert.equal(last.action.insertIndex, ref.low)
      assert(last.snapshot.low > last.snapshot.high)
      assert.equal(last.snapshot.excluded.length, input.values.length)
    }

    // 锚点、行号、ID 集合不变性、快照独立性
    const listings = makeCodeListings('binary-search', binarySearchWorkbenchDemo.code)
    for (const [index, step] of steps.entries()) {
      assert(step.codeAnchors.length >= 1)
      for (const anchor of step.codeAnchors) assert(binarySearchAnchors.includes(anchor))
      assert(typeof step.explanation === 'string' && step.explanation.length > 0)
      assert.deepEqual(
        step.snapshot.elements.map((e) => e.id),
        expectedIds,
      )
      const frame = frames[index]
      assert.equal(frame.step, index)
      assert.equal(frame.line, binarySearchAnchorLines[step.codeAnchors[0]])
      assert(frame.line >= 0 && frame.line < binarySearchWorkbenchDemo.code.length)
      assert.equal(
        listings.cpp.lines[frame.line + listings.cpp.lineOffset],
        binarySearchWorkbenchDemo.code[frame.line],
      )
      assert.deepEqual(frame.state.ids, expectedIds)
      assert.deepEqual(frame.state.elementIds, expectedIds)
    }

    // 快照独立性：修改中段快照不影响其他步
    const serialized = steps.map((s) => JSON.stringify(s.snapshot))
    const pivotStep = Math.floor(steps.length / 2)
    steps[pivotStep].snapshot.elements[0].value = 99999
    steps[pivotStep].snapshot.excluded.push(999)
    steps.forEach((s, index) => {
      if (index !== pivotStep) assert.equal(JSON.stringify(s.snapshot), serialized[index])
    })
  })
}

// ==================== 2. 顺序栈参考实现逐步对照 ====================

const stackCases = [
  ['default sample (4 pushes + 1 pop, stale retention)', seqStackDefaultSample],
  ['overflow sample (cap=3, 4 pushes -> pushFail)', seqStackOverflowSample],
  ['underflow sample (cap=4, push+pop+pop -> popFail)', seqStackUnderflowSample],
  ['empty stack pop directly', { capacity: 4, ops: [{ op: 'pop' }] }],
  [
    'alternating push/pop with stale overwrite and full/empty bounds',
    {
      capacity: 3,
      ops: [
        { op: 'pop' },
        { op: 'push', value: -99 },
        { op: 'push', value: 0 },
        { op: 'pop' },
        { op: 'push', value: 42 },
        { op: 'push', value: 99 },
        { op: 'push', value: 7 },
        { op: 'pop' },
        { op: 'pop' },
        { op: 'pop' },
        { op: 'pop' },
      ],
    },
  ],
  [
    'capacity 1 boundary',
    {
      capacity: 1,
      ops: [
        { op: 'push', value: 5 },
        { op: 'push', value: 6 },
        { op: 'pop' },
        { op: 'push', value: -3 },
      ],
    },
  ],
]

for (const [label, input] of stackCases) {
  await check(`seq-stack step-by-step reference match: ${label}`, () => {
    const steps = createSeqStackSteps(input)
    const { frames, code } = buildSeqStackTrack(input)
    const ref = referenceSeqStack(input.capacity, input.ops)
    const expectedIds = Array.from({ length: input.capacity }, (_, i) => `slot${i}`)

    assert.equal(steps.length, frames.length)
    assert.equal(steps.length, 1 + input.ops.length * 2)
    assert.equal(steps[0].action.kind, 'init')
    assert.equal(steps[0].snapshot.top, -1)
    assert.equal(steps[0].snapshot.size, 0)
    assert.equal(steps[0].snapshot.lastOk, null)
    assert.equal(frames[0].state.lastOk, null)
    assert.equal(frames[0].vars.find((entry) => entry.k === '返回值')?.v, '—')
    assert(steps[0].snapshot.slots.every((slot) => slot.value === null && !slot.inStack))

    // 每条操作的判定帧（步骤 1, 3, 5...）不得显示上一次操作的返回值；完成帧（步骤 2, 4, 6...）与参考实现逐一对齐
    for (let opIndex = 0; opIndex < input.ops.length; opIndex += 1) {
      const checkStep = steps[1 + opIndex * 2]
      const checkFrame = frames[1 + opIndex * 2]
      assert(checkStep.action.kind === 'pushCheck' || checkStep.action.kind === 'popCheck')
      assert.equal(
        checkStep.snapshot.lastOk,
        null,
        `check step ${1 + opIndex * 2} must clear lastOk`,
      )
      assert.equal(
        checkFrame.state.lastOk,
        null,
        `check frame ${1 + opIndex * 2} must clear state.lastOk`,
      )
      assert.equal(
        checkFrame.vars.find((entry) => entry.k === '返回值')?.v,
        '—',
        `check frame ${1 + opIndex * 2} must display "—" for 返回值`,
      )

      const resultStep = steps[2 + opIndex * 2]
      const expected = ref.outcomes[opIndex]
      assert.equal(resultStep.snapshot.top, expected.top)
      assert.equal(resultStep.snapshot.size, expected.top + 1)
      assert.equal(resultStep.snapshot.lastOk, expected.ok)
      assert.equal(resultStep.snapshot.readValue, expected.readValue)
      assert.deepEqual(
        resultStep.snapshot.slots.map((s) => s.value),
        expected.data,
      )
      assert.deepEqual(
        resultStep.snapshot.slots.map((s) => s.inStack),
        expected.data.map((_, idx) => idx <= expected.top),
      )

      const frame = frames[2 + opIndex * 2]
      assert.equal(frame.state.lastOk, expected.ok)
      assert.equal(frame.vars.find((entry) => entry.k === '返回值')?.v, String(expected.ok))
      assert.equal(frame.state.stackTop, expected.top >= 0 ? expected.top : null)
      const expectedExcluded = expected.data
        .map((v, idx) => (idx > expected.top && v !== null ? idx : -1))
        .filter((idx) => idx >= 0)
      assert.deepEqual(frame.state.excluded, expectedExcluded)
    }

    // 锚点、行号、C++ 偏移、槽位 ID 集合不变性、快照独立性
    const listings = makeCodeListings('stack-array', code)
    assert.equal(listings.c, undefined)
    for (const [index, step] of steps.entries()) {
      assert(step.codeAnchors.length >= 1)
      for (const anchor of step.codeAnchors) assert(seqStackAnchors.includes(anchor))
      assert(typeof step.explanation === 'string' && step.explanation.length > 0)
      assert.deepEqual(
        step.snapshot.slots.map((s) => s.id),
        expectedIds,
      )
      const frame = frames[index]
      assert.equal(frame.step, index)
      assert.equal(frame.line, seqStackAnchorLines[step.codeAnchors[0]])
      assert(frame.line >= 0 && frame.line < code.length)
      assert.equal(listings.cpp.lines[frame.line + listings.cpp.lineOffset], code[frame.line])
      assert.deepEqual(frame.state.ids, expectedIds)
      assert.deepEqual(frame.state.elementIds, expectedIds)
    }

    const serialized = steps.map((s) => JSON.stringify(s.snapshot))
    const pivotStep = Math.floor(steps.length / 2)
    steps[pivotStep].snapshot.slots[0].value = 77777
    steps.forEach((s, index) => {
      if (index !== pivotStep) assert.equal(JSON.stringify(s.snapshot), serialized[index])
    })
  })
}

await check(
  'seq-stack default sample retains popped value outside stack and marks excluded',
  () => {
    const frames = buildSeqStackFrames(seqStackDefaultSample)
    const popFrame = frames.find(({ action }) => action.kind === 'popOk')
    assert(popFrame)
    assert.equal(popFrame.state.top, 2)
    assert.equal(popFrame.state.stackTop, 2)
    assert.equal(popFrame.state.arr[3], 40)
    assert.deepEqual(popFrame.state.excluded, [3])
    assert.deepEqual(popFrame.state.empty, [4, 5, 6, 7])
  },
)

// ==================== 3. 解析器合法与非法输入 ====================

await check('binary-search parser accepts valid single-string and two-arg inputs', () => {
  assert.deepEqual(
    parseBinarySearchInput(' 7, 11，18 25,33,41,52,66,79,88 | 41 '),
    binarySearchDefaultSample,
  )
  assert.deepEqual(parseBinarySearchInput('-99, 0, 99 : -0'), { values: [-99, 0, 99], key: 0 })
  assert.deepEqual(parseBinarySearchInput('1 2', '2'), { values: [1, 2], key: 2 })
  const sixteen = Array.from({ length: 16 }, (_, i) => i * 2 - 15)
  assert.deepEqual(parseBinarySearchInput(sixteen.join(','), '15'), { values: sixteen, key: 15 })
})

await check(
  'binary-search parser rejects malformed, unsorted, duplicate and out-of-bounds inputs with Chinese messages',
  () => {
    const invalidCases = [
      ['', /请输入有序整数数组/],
      ['   ', /请输入有序整数数组/],
      ['1,2,3', /分隔数组和查找键/],
      ['1,2 | 3 | 4', /只能包含一个/],
      [' | 5', /数组不能为空/],
      ['1,2 | ', /请输入查找键/],
      ['1,,2 | 1', /分隔符两侧/],
      ['1, 2.5, 3 | 2', /数组第 2 个数「2\.5」不是整数/],
      ['1, abc, 3 | 2', /数组第 2 个数「abc」不是整数/],
      ['1, 100 | 1', /数组第 2 个数 100 超出范围/],
      ['-100, 1 | 1', /数组第 1 个数 -100 超出范围/],
      ['5 | 5', /2–16 个整数.*当前识别到 1 个/],
      [`${Array.from({ length: 17 }, (_, i) => i).join(',')} | 5`, /2–16 个整数.*当前识别到 17 个/],
      ['1, 5, 5, 9 | 5', /严格升序.*第 3 个数 5 与第 2 个数重复/],
      ['1, 8, 4, 9 | 4', /严格升序.*第 3 个数 4 小于第 2 个数 8/],
      ['1, 2, 3 | 1.5', /查找键「1\.5」不是整数/],
      ['1, 2, 3 | 100', /查找键 100 超出范围/],
      ['1, 2, 3 | -100', /查找键 -100 超出范围/],
    ]
    for (const [text, pattern] of invalidCases) {
      const result = parseBinarySearchInput(text)
      assert('error' in result, `expected error for ${JSON.stringify(text)}`)
      assert.match(result.error, pattern, `${text} -> ${result.error}`)
    }
    assert.throws(() => binarySearchWorkbenchDemo.build({ values: [5, 2], key: 2 }), /严格升序/)
    assert.throws(() => binarySearchWorkbenchDemo.build('1,2,2 | 2'), /重复/)
  },
)

await check(
  'seq-stack parser accepts valid sequences and rejects invalid inputs with clear Chinese errors',
  () => {
    assert.deepEqual(parseSeqStackInput('Push 10, push -20；POP、push +0\npush 99'), {
      capacity: SEQ_STACK_MAX_SIZE,
      ops: [
        { op: 'push', value: 10 },
        { op: 'push', value: -20 },
        { op: 'pop' },
        { op: 'push', value: 0 },
        { op: 'push', value: 99 },
      ],
    })
    assert.deepEqual(parseSeqStackInput('pop', 1), { capacity: 1, ops: [{ op: 'pop' }] })
    assert.equal(parseSeqStackInput(Array(24).fill('pop').join(',')).ops.length, 24)

    const invalidCases = [
      ['', 8, /至少 1 条栈操作/],
      ['   ', 8, /至少 1 条栈操作/],
      ['push 10,,pop', 8, /分隔符两侧/],
      ['push 10,', 8, /分隔符两侧/],
      ['peek', 8, /第 1 条操作「peek」不支持/],
      ['push 10, enqueue 5', 8, /第 2 条操作「enqueue」不支持/],
      ['push', 8, /第 1 条操作「push」缺少整数参数/],
      ['push 1 2', 8, /第 1 条操作「push 1 2」参数过多/],
      ['pop 10', 8, /第 1 条操作「pop 10」不接受参数/],
      ['push 1.5', 8, /第 1 条操作的值「1\.5」不是整数/],
      ['push 10, push abc', 8, /第 2 条操作的值「abc」不是整数/],
      ['push 100', 8, /第 1 条操作的值 100 超出范围/],
      ['push -100', 8, /第 1 条操作的值 -100 超出范围/],
      [Array(25).fill('pop').join(','), 8, /最多支持 24 条栈操作.*25 条/],
      ['push 10', 0, /栈容量 0 超出范围/],
      ['push 10', 9, /栈容量 9 超出范围/],
      ['push 10', 2.5, /栈容量必须是/],
    ]
    for (const [text, cap, pattern] of invalidCases) {
      const result = parseSeqStackInput(text, cap)
      assert('error' in result, `expected error for ${JSON.stringify(text)} cap=${cap}`)
      assert.match(result.error, pattern, `${text} -> ${result.error}`)
    }
    assert.throws(() => seqStackWorkbenchDemo.build('peek'), /不支持/)
    assert.throws(
      () => seqStackWorkbenchDemo.build({ capacity: 9, ops: [{ op: 'pop' }] }),
      /栈容量/,
    )
  },
)

// ==================== 4. 预测题、防剧透、错误反馈与 recipe 恢复 ====================

function varValue(frame, key) {
  return frame.vars.find((entry) => entry.k === key)?.v
}

/**
 * 校验作答前一帧（frames[reach]）不提前泄露答案，也不展示误导性的上一次操作返回值。
 *
 * 合理信息与剧透的区分标准：
 * - binary-next-range-v1 / binary-miss-stop-v1：作答前一帧（compare）的 desc 与 state.note 中出现
 *   「33 < 41」「52 < 55」这类比较条件，以及当前 low/high/mid，是学生推导边界更新与退出条件的必要前提，
 *   属于合理信息而非剧透；真正的防剧透标准是 desc/note/vars 均不含答案文本，且下一轮缩减后的边界、
 *   循环退出状态（low > high）、失败结果与插入位尚未生效。
 * - stack-pop-retention-v1 / stack-push-full-v1：作答前一帧（popCheck / pushCheck）展示当前 top、
 *   容量与栈顶元素供学生判断边界；防剧透与防误导标准是 desc/note/vars 均不含答案文本，出栈/栈满结果
 *   尚未发生，且 state.lastOk 为 null、变量面板「返回值」为 '—'（不残留上一次操作的 true，也不提前显示 false）。
 */
function verifyQuizNoSpoiler(quiz) {
  const before = quiz.frames[quiz.reach]
  const reveal = quiz.frames[quiz.revealAt]
  assert(before && reveal, `${quiz.id}: missing before/reveal frame`)

  const visibleTexts = [
    ['desc', before.desc],
    ['state.note', before.state.note],
    ...before.vars.map((entry) => [`vars.${entry.k}`, String(entry.v)]),
  ]
  for (const [field, text] of visibleTexts) {
    assert(
      !String(text).includes(quiz.answer),
      `${quiz.id}: beforeFrame.${field} ("${text}") must not contain answer "${quiz.answer}"`,
    )
  }

  if (quiz.id === 'binary-next-range-v1') {
    assert.equal(before.action.kind, 'compare')
    // 合理前提：比较结果已展示；防剧透：边界尚未缩减到下一轮区间，中点尚未进入 excluded
    assert(
      !(before.state.low === reveal.action.nextLow && before.state.high === reveal.action.nextHigh),
      `${quiz.id}: beforeFrame range already shrunk to answer`,
    )
    assert(
      !(
        varValue(before, 'low') === reveal.action.nextLow &&
        varValue(before, 'high') === reveal.action.nextHigh
      ),
      `${quiz.id}: vars low/high already shrunk to answer`,
    )
    assert(
      !before.state.excluded.includes(before.action.mid),
      `${quiz.id}: mid already excluded before reveal`,
    )
    return
  }

  if (quiz.id === 'binary-miss-stop-v1') {
    assert.equal(before.action.kind, 'compare')
    // 合理前提：如 "52 < 55" 属于推理条件；防剧透：循环尚未退出，失败结果与最终越界边界均未暴露
    assert(before.state.low <= before.state.high, `${quiz.id}: loop already exited in beforeFrame`)
    assert.equal(before.state.result, null)
    assert.equal(before.state.insertIndex, null)
    assert.equal(varValue(before, '结果'), '查找中')
    if (reveal.action.kind === 'shrinkRight') {
      assert.notEqual(before.state.low, reveal.action.nextLow)
    } else {
      assert.notEqual(before.state.high, reveal.action.nextHigh)
    }
    for (const forbidden of ['low > high', '未找到', '返回 -1', '插入位置']) {
      assert(!before.desc.includes(forbidden), `${quiz.id}: desc must not contain "${forbidden}"`)
      assert(
        !before.state.note.includes(forbidden),
        `${quiz.id}: note must not contain "${forbidden}"`,
      )
    }
    return
  }

  if (quiz.id === 'stack-pop-retention-v1') {
    const { previousTop, top: nextTop } = reveal.action
    assert.equal(before.action.kind, 'popCheck')
    assert.equal(before.state.top, previousTop)
    assert.notEqual(before.state.top, nextTop)
    assert.equal(before.state.readValue, null)
    assert.equal(before.state.lastOk, null)
    assert(
      !before.state.excluded.includes(previousTop),
      `${quiz.id}: slot already excluded before pop`,
    )
    assert.equal(before.state.inStack[previousTop], true)
    assert.equal(varValue(before, 'x (读出)'), '—')
    assert.equal(varValue(before, '返回值'), '—')
    for (const forbidden of ['已出栈', `top = ${nextTop}`]) {
      assert(!before.desc.includes(forbidden), `${quiz.id}: desc must not contain "${forbidden}"`)
      assert(
        !before.state.note.includes(forbidden),
        `${quiz.id}: note must not contain "${forbidden}"`,
      )
    }
    return
  }

  if (quiz.id === 'stack-push-full-v1') {
    assert.equal(before.action.kind, 'pushCheck')
    assert.equal(before.state.lastOk, null)
    assert.deepEqual(before.state.compare, [])
    assert.equal(varValue(before, '返回值'), '—')
    for (const [field, text] of visibleTexts) {
      assert(
        !/\b(true|false)\b/i.test(String(text)),
        `${quiz.id}: beforeFrame.${field} ("${text}") must not expose boolean return value`,
      )
    }
  }
}

function verifyQuizContract(quiz, restoreFn, expectedRevealMatcher) {
  assert(quiz, 'quiz should be constructed')
  assert.match(quiz.id, /-v1$/)
  assert.equal(quiz.reach + 1, quiz.revealAt)
  assert(quiz.reach >= 0 && quiz.revealAt < quiz.frames.length)
  assert(
    expectedRevealMatcher(quiz.frames[quiz.revealAt].action),
    `unexpected reveal action for ${quiz.id}`,
  )
  assert(quiz.options.includes(quiz.answer), `${quiz.id}: answer not in options`)
  assert.equal(new Set(quiz.options).size, quiz.options.length, `${quiz.id}: duplicate options`)
  assert(
    !Object.hasOwn(quiz.optionFeedback, quiz.answer),
    `${quiz.id}: answer should not have error feedback`,
  )
  for (const option of quiz.options) {
    if (option === quiz.answer) continue
    const fb = quiz.optionFeedback[option]
    assert(typeof fb === 'string' && fb.length > 0, `${quiz.id}: missing feedback for ${option}`)
    assert(
      fb.includes('选这个说明你') && fb.includes('实际上'),
      `${quiz.id}: feedback should explain misconception: ${fb}`,
    )
  }
  assert(typeof quiz.explanation === 'string' && quiz.explanation.length > 0)
  assert(quiz.code.length > 0)

  verifyQuizNoSpoiler(quiz)

  const raw = JSON.stringify(quiz.recipe)
  assert(raw.length <= 240, `${quiz.id}: recipe length ${raw.length} > 240`)
  const restored = restoreFn(raw)
  assert(restored, `${quiz.id}: restore returned null`)
  assert.equal(restored.id, quiz.id)
  assert.equal(restored.answer, quiz.answer)
  assert.equal(restored.revealAt, quiz.revealAt)
  assert.equal(restored.reach, quiz.reach)
  assert.deepEqual(restored.options, quiz.options)
  assert.deepEqual(restored.optionFeedback, quiz.optionFeedback)
  assert.equal(restored.explanation, quiz.explanation)
  assert.equal(restoreFn(raw, quiz.id)?.id, quiz.id)
  assert.equal(restoreFn(raw, 'wrong-id-v1'), null)
}

await check(
  'binary-search default and custom quizzes satisfy reveal, feedback and restore contracts',
  () => {
    const [rangeQuiz, missQuiz] = binarySearchQuizzes
    verifyQuizContract(
      rangeQuiz,
      restoreBinarySearchQuiz,
      (action) => action.kind === 'shrinkRight' && action.nextLow === 5 && action.nextHigh === 9,
    )
    assert.equal(rangeQuiz.answer, '[5, 9]')

    verifyQuizContract(
      missQuiz,
      restoreBinarySearchQuiz,
      (action) => action.kind === 'shrinkRight' && action.nextLow === 7 && action.nextHigh === 6,
    )
    assert.equal(missQuiz.answer, 'low > high 时结束，最终 low = 7')

    // 自定义左半区缩减与 key=40 失败样例
    const leftShrink = makeBinarySearchRangeQuiz({ values: [10, 20, 30, 40, 50], key: 10 })
    verifyQuizContract(
      leftShrink,
      restoreBinarySearchQuiz,
      (action) => action.kind === 'shrinkLeft' && action.nextLow === 0 && action.nextHigh === 1,
    )
    assert.equal(leftShrink.answer, '[0, 1]')

    const miss40 = makeBinarySearchMissQuiz(binarySearchMissSample)
    verifyQuizContract(
      miss40,
      restoreBinarySearchQuiz,
      (action) => action.kind === 'shrinkLeft' && action.nextLow === 5 && action.nextHigh === 4,
    )
    assert.equal(miss40.answer, 'low > high 时结束，最终 low = 5')

    // 无对应检查点时返回 null
    assert.equal(makeBinarySearchRangeQuiz({ values: [10, 20, 30], key: 20 }), null)
    assert.equal(makeBinarySearchMissQuiz(binarySearchDefaultSample), null)

    // 坏 recipe 返回 null 不抛异常
    const badRecipes = [
      null,
      undefined,
      123,
      '',
      '{bad json',
      '{}',
      '[]',
      'x'.repeat(241),
      JSON.stringify({ kind: 'unknown-v1', values: [1, 2], key: 1 }),
      JSON.stringify({ kind: 'binary-next-range-v1', values: [5, 2], key: 2 }),
      JSON.stringify({ kind: 'binary-next-range-v1', values: [1, 1], key: 1 }),
      JSON.stringify({ kind: 'binary-next-range-v1', values: [1, 100], key: 1 }),
      JSON.stringify({ kind: 'binary-next-range-v1', values: [1, 2, 3], key: 2 }),
      JSON.stringify({ kind: 'binary-miss-stop-v1', values: [1, 2, 3], key: 2 }),
    ]
    for (const bad of badRecipes) {
      assert.equal(restoreBinarySearchQuiz(bad), null, `expected null for ${String(bad)}`)
    }
  },
)

await check(
  'seq-stack default and custom quizzes satisfy reveal, feedback and restore contracts',
  () => {
    const [popQuiz, overflowQuiz] = seqStackQuizzes
    verifyQuizContract(
      popQuiz,
      restoreSeqStackQuiz,
      (action) =>
        action.kind === 'popOk' &&
        action.previousTop === 3 &&
        action.top === 2 &&
        action.retainedValue === 40,
    )
    assert.equal(popQuiz.answer, 'top = 2，data[3] 仍为 40（已出栈）')

    verifyQuizContract(
      overflowQuiz,
      restoreSeqStackQuiz,
      (action) =>
        action.kind === 'pushFail' &&
        action.capacity === 3 &&
        action.top === 2 &&
        action.returned === false,
    )
    assert.equal(overflowQuiz.answer, '返回 false，top 保持 2，data[2] 仍为 30')

    // 自定义单元素出栈到空与容量 2 栈满
    const popToEmpty = makeSeqStackPopQuiz({
      capacity: 4,
      ops: [{ op: 'push', value: 7 }, { op: 'pop' }],
    })
    verifyQuizContract(
      popToEmpty,
      restoreSeqStackQuiz,
      (action) =>
        action.kind === 'popOk' &&
        action.previousTop === 0 &&
        action.top === -1 &&
        action.retainedValue === 7,
    )
    assert.equal(popToEmpty.answer, 'top = -1，data[0] 仍为 7（已出栈）')

    const cap2Overflow = makeSeqStackOverflowQuiz({
      capacity: 2,
      ops: [
        { op: 'push', value: 5 },
        { op: 'push', value: 5 },
        { op: 'push', value: 5 },
      ],
    })
    verifyQuizContract(
      cap2Overflow,
      restoreSeqStackQuiz,
      (action) => action.kind === 'pushFail' && action.capacity === 2 && action.top === 1,
    )

    // 无对应检查点时返回 null
    assert.equal(makeSeqStackPopQuiz({ capacity: 4, ops: [{ op: 'push', value: 10 }] }), null)
    assert.equal(makeSeqStackPopQuiz({ capacity: 4, ops: [{ op: 'pop' }] }), null)
    assert.equal(makeSeqStackOverflowQuiz(seqStackDefaultSample), null)

    // 坏 recipe 返回 null 不抛异常
    const badRecipes = [
      null,
      undefined,
      42,
      '',
      '{bad json',
      '{}',
      '[]',
      'x'.repeat(241),
      JSON.stringify({ kind: 'unknown-v1', capacity: 8, ops: 'push 10, pop' }),
      JSON.stringify({ kind: 'stack-pop-retention-v1', capacity: 9, ops: 'push 10, pop' }),
      JSON.stringify({ kind: 'stack-pop-retention-v1', capacity: 4, ops: 'peek' }),
      JSON.stringify({ kind: 'stack-pop-retention-v1', capacity: 4, ops: 'push 100, pop' }),
      JSON.stringify({ kind: 'stack-pop-retention-v1', capacity: 4, ops: 'push 10' }),
      JSON.stringify({ kind: 'stack-push-full-v1', capacity: 4, ops: 'push 10, pop' }),
    ]
    for (const bad of badRecipes) {
      assert.equal(restoreSeqStackQuiz(bad), null, `expected null for ${String(bad)}`)
    }
  },
)

// ==================== 5. Vite SSR 内存临时注册：buildSteps / Pinia / VisualCanvas ====================

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null } })
try {
  await check(
    'temporary in-memory registration works with buildSteps, Pinia and VisualCanvas SSR',
    async () => {
      const { demos, buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { usePlayerStore } = await vite.ssrLoadModule('/src/stores/player.js')
      const { default: VisualCanvas } = await vite.ssrLoadModule('/src/components/VisualCanvas.vue')

      const originalBinary = demos['binary-search']
      const originalStack = demos['stack-array']
      demos['binary-search'] = binarySearchWorkbenchDemo
      demos['stack-array'] = seqStackWorkbenchDemo

      const player = usePlayerStore(createPinia())
      const renderCanvas = (state) =>
        renderToString(createSSRApp({ render: () => h(VisualCanvas, { state }) }))

      try {
        // 折半查找：buildSteps + Pinia + VisualCanvas
        const builtBin = buildSteps('binary-search', [])
        assert.equal(builtBin.code, binarySearchWorkbenchDemo.code)
        assert(builtBin.frames.length > 0)
        assert.equal(builtBin.frames.at(-1).action.kind, 'found')

        assert.equal(player.load('binary-search'), true)
        assert.equal(player.total, builtBin.frames.length)
        const midCompareIdx = builtBin.frames.findIndex(
          (f, i) => i > 3 && f.action.kind === 'compare',
        )
        player.seek(midCompareIdx)
        assert.equal(
          player.currentLine,
          binarySearchAnchorLines[builtBin.frames[midCompareIdx].anchors[0]],
        )
        const binSvg = await renderCanvas(player.canvasState)
        assert.match(binSvg, /<svg/)
        assert.match(binSvg, /cv__cell/)
        assert.match(binSvg, /is-excluded/)
        assert.match(binSvg, /cv__ptr[^>]*>low<\/text>/)
        assert.match(binSvg, /cv__ptr[^>]*>mid<\/text>/)
        assert.match(binSvg, /cv__ptr[^>]*>high<\/text>/)

        // 顺序栈：buildSteps + Pinia + VisualCanvas
        const builtStack = buildSteps('stack-array', [])
        assert.equal(builtStack.code, seqStackWorkbenchDemo.code)
        assert.equal(builtStack.frames.length, 1 + seqStackDefaultSample.ops.length * 2)

        assert.equal(player.load('stack-array'), true)
        const popIdx = builtStack.frames.findIndex((f) => f.action.kind === 'popOk')
        player.seek(popIdx)
        assert.equal(player.currentLine, seqStackAnchorLines['stack.popOk'])
        const stackSvg = await renderCanvas(player.canvasState)
        assert.match(stackSvg, /<svg/)
        assert.match(stackSvg, /cv__cell/)
        assert.match(stackSvg, /is-excluded/)
        assert.match(stackSvg, /is-blank/)
        assert.match(stackSvg, /cv__badge[^>]*>\s*top\s*<\/text>/)

        // 满栈失败帧渲染
        const overflowTrack = buildSeqStackTrack(seqStackOverflowSample)
        player.loadFrames(overflowTrack.frames, overflowTrack.code, 'stack-array')
        const failIdx = overflowTrack.frames.findIndex((f) => f.action.kind === 'pushFail')
        player.seek(failIdx)
        const failSvg = await renderCanvas(player.canvasState)
        assert.match(failSvg, /<svg/)
        assert.match(failSvg, /is-hot/)
        assert.match(failSvg, /cv__badge[^>]*>\s*top\s*<\/text>/)
      } finally {
        player.pause()
        demos['binary-search'] = originalBinary
        demos['stack-array'] = originalStack
      }
    },
  )
} finally {
  await vite.close()
}

console.log(`Verified binary-search and seq-stack tracks: ${passed} cases passed.`)
