import assert from 'node:assert/strict'
import { createPinia } from 'pinia'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createServer } from 'vite'

import {
  createKmpSteps,
  kmpAnchors,
  kmpDefaultSample,
  kmpPresets,
  parseKmpInput,
} from '../src/algorithms/kmp.ts'
import { kmpAnchorLines, kmpCode, kmpWorkbenchDemo } from '../src/algorithms/kmp-workbench.ts'
import {
  kmpQuizzes,
  makeKmpFallbackQuiz,
  makeKmpNextQuiz,
  restoreKmpFallbackQuiz,
  restoreKmpNextQuiz,
  restoreKmpQuiz,
} from '../src/practice/kmpQuiz.ts'

import {
  avlAnchors,
  avlDefaultSample,
  avlPresets,
  createAvlSteps,
  parseAvlInput,
} from '../src/algorithms/avl.ts'
import { avlAnchorLines, avlCode, avlWorkbenchDemo } from '../src/algorithms/avl-workbench.ts'
import {
  avlLrQuizzes,
  avlQuizzes,
  makeAvlNewRootQuiz,
  makeAvlRotationTypeQuiz,
  restoreAvlNewRootQuiz,
  restoreAvlQuiz,
  restoreAvlRotationTypeQuiz,
} from '../src/practice/avlQuiz.ts'

import { makeCodeListings } from '../src/data/algo/code-listings.js'
import { trackQuizPlayback } from '../src/practice/trackQuiz.ts'

/* ==================== 独立参考实现：KMP ==================== */

function refGetNext(pattern) {
  const m = pattern.length
  const next = Array(m).fill(0)
  next[0] = -1
  let i = 0
  let j = -1
  let comparisons = 0
  while (i < m - 1) {
    if (j === -1) {
      i += 1
      j += 1
      next[i] = j
    } else {
      comparisons += 1
      if (pattern[i] === pattern[j]) {
        i += 1
        j += 1
        next[i] = j
      } else {
        j = next[j]
      }
    }
  }
  return { next, comparisons }
}

function refIndexKmp(text, pattern) {
  const { next, comparisons: nextComparisons } = refGetNext(pattern)
  let i = 0
  let j = 0
  let matchComparisons = 0
  while (i < text.length && j < pattern.length) {
    if (j === -1) {
      i += 1
      j += 1
    } else {
      matchComparisons += 1
      if (text[i] === pattern[j]) {
        i += 1
        j += 1
      } else {
        j = next[j]
      }
    }
  }
  const index = j >= pattern.length ? i - pattern.length : -1
  return { next, index, nextComparisons, matchComparisons }
}

/* ==================== 独立参考实现：AVL ==================== */

function refBuildAvlSequence(keys) {
  const H = (n) => (n ? n.h : 0)
  const BF = (n) => (n ? H(n.l) - H(n.r) : 0)
  const upd = (n) => {
    n.h = 1 + Math.max(H(n.l), H(n.r))
  }
  const rotRight = (A) => {
    const B = A.l
    A.l = B.r
    B.r = A
    upd(A)
    upd(B)
    return B
  }
  const rotLeft = (A) => {
    const B = A.r
    A.r = B.l
    B.l = A
    upd(A)
    upd(B)
    return B
  }

  let root = null
  const rotations = []
  const afterEachKey = []

  function insert(node, key) {
    if (!node) return { v: key, l: null, r: null, h: 1 }
    if (key < node.v) node.l = insert(node.l, key)
    else node.r = insert(node.r, key)
    upd(node)
    const bf = BF(node)
    if (bf > 1) {
      if (BF(node.l) >= 0) {
        rotations.push('LL')
        return rotRight(node)
      }
      rotations.push('LR')
      node.l = rotLeft(node.l)
      return rotRight(node)
    }
    if (bf < -1) {
      if (BF(node.r) <= 0) {
        rotations.push('RR')
        return rotLeft(node)
      }
      rotations.push('RL')
      node.r = rotRight(node.r)
      return rotLeft(node)
    }
    return node
  }

  function collectState(node) {
    const inorder = []
    const meta = new Map()
    function walk(cur) {
      if (!cur) return
      walk(cur.l)
      inorder.push(cur.v)
      meta.set(cur.v, { height: cur.h, bf: BF(cur) })
      walk(cur.r)
    }
    walk(node)
    return { inorder, meta, height: H(node) }
  }

  for (const key of keys) {
    root = insert(root, key)
    afterEachKey.push(collectState(root))
  }

  return { rotations, afterEachKey }
}

function collectSnapshotTree(snapshot) {
  const byId = new Map(snapshot.nodes.map((node) => [node.id, node]))
  const inorder = []
  const meta = new Map()
  const seen = new Set()
  function walk(id) {
    if (id === null) return
    assert(!seen.has(id), `cycle or duplicate node reference: ${id}`)
    seen.add(id)
    const node = byId.get(id)
    assert(node, `missing node ${id}`)
    walk(node.leftId)
    inorder.push(node.value)
    meta.set(node.value, { height: node.height, bf: node.bf })
    walk(node.rightId)
  }
  walk(snapshot.rootId)
  assert.equal(
    seen.size,
    snapshot.nodes.length,
    'all live nodes must be reachable after insertion settles',
  )
  return { inorder, meta }
}

/* ==================== 样例输出模式（--samples） ==================== */

if (process.argv.includes('--samples')) {
  const serializeQuiz = (quiz) => ({
    id: quiz.id,
    title: quiz.title,
    values: quiz.values,
    prompt: quiz.prompt,
    options: quiz.options,
    answer: quiz.answer,
    optionFeedback: quiz.optionFeedback,
    reach: quiz.reach,
    revealAt: quiz.revealAt,
    recipe: quiz.recipe,
    reachFrame: quiz.frames[quiz.reach],
    revealFrame: quiz.frames[quiz.revealAt],
  })

  const kmpStats = kmpPresets.map((preset) => {
    const steps = createKmpSteps(preset)
    const last = steps.at(-1).snapshot
    return {
      id: preset.id,
      text: preset.text,
      pattern: preset.pattern,
      stepCount: steps.length,
      next: last.next,
      foundIndex: last.foundIndex,
      nextComparisons: last.nextComparisons,
      matchComparisons: last.matchComparisons,
    }
  })

  const avlStats = [
    ...avlPresets.map((preset) => ({ id: preset.id, values: preset.values })),
    { id: 'eight-nodes-mixed', values: [30, 20, 10, 50, 70, 25, 5, 15] },
    { id: 'eight-nodes-asc', values: [1, 2, 3, 4, 5, 6, 7, 8] },
  ].map((item) => {
    const steps = createAvlSteps(item.values)
    const rotations = steps
      .filter((step) => step.action.kind === 'detectImbalance')
      .map((step) => `${step.action.rotationType}@${step.action.unbalancedValue}`)
    return {
      id: item.id,
      values: item.values,
      stepCount: steps.length,
      rotations,
    }
  })

  console.log(
    JSON.stringify(
      {
        stats: { kmp: kmpStats, avl: avlStats },
        quizzes: {
          kmpFallback: serializeQuiz(kmpQuizzes[0]),
          kmpNext: serializeQuiz(kmpQuizzes[1]),
          avlRotationType: serializeQuiz(avlQuizzes[0]),
          avlNewRoot: serializeQuiz(avlQuizzes[1]),
          avlLrRotationType: serializeQuiz(avlLrQuizzes[0]),
          avlLrNewRoot: serializeQuiz(avlLrQuizzes[1]),
        },
      },
      null,
      2,
    ),
  )
  process.exit(0)
}

/* ==================== 测试运行器 ==================== */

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

/* ==================== 1. KMP 轨迹与参考实现核对 ==================== */

await check(
  'KMP next array matches reference GetNext across classic, multi-fallback, single and repeated patterns',
  () => {
    const patterns = ['ABABC', 'AAAAB', 'AAAABA', 'ABCABD', 'A', 'AAAAA']
    for (const pattern of patterns) {
      const text = pattern + 'Z'.repeat(Math.max(0, 6 - pattern.length))
      const steps = createKmpSteps({ text, pattern })
      const ref = refGetNext(pattern)
      const startMatch = steps.find((step) => step.action.kind === 'startMatch')
      assert(startMatch, `missing startMatch for ${pattern}`)
      assert.deepEqual(startMatch.snapshot.next, ref.next, `next mismatch for ${pattern}`)
      assert.deepEqual(startMatch.action.next, ref.next, `action.next mismatch for ${pattern}`)
      assert.equal(
        startMatch.snapshot.nextComparisons,
        ref.comparisons,
        `nextComparisons mismatch for ${pattern}`,
      )
      assert(startMatch.milestone?.label.includes('next'), `missing phase milestone for ${pattern}`)
    }
    // 核对任务书手算数字：ABABC 的 next = [-1, 0, 0, 1, 2]
    assert.deepEqual(refGetNext('ABABC').next, [-1, 0, 0, 1, 2])
  },
)

await check(
  'KMP matching agrees with both reference Index_KMP and String.prototype.indexOf across all positions',
  () => {
    const cases = [
      { name: 'default found in middle', text: 'ABABABCABAB', pattern: 'ABABC' },
      { name: 'not found', text: 'ABABABABAB', pattern: 'ABABC' },
      { name: 'pattern at start', text: 'ABCABDX', pattern: 'ABCAB' },
      { name: 'pattern at end', text: 'XYZAAAAB', pattern: 'AAAAB' },
      { name: 'pattern equals text', text: 'ABABAC', pattern: 'ABABAC' },
      { name: 'single char found', text: 'BCAD', pattern: 'A' },
      { name: 'single char not found', text: 'BCD', pattern: 'A' },
      { name: 'all identical chars', text: 'AAAAAAA', pattern: 'AAAA' },
      { name: 'multi-fallback preset', text: kmpPresets[2].text, pattern: kmpPresets[2].pattern },
      { name: 'j resets to -1 and advances both pointers', text: 'XYZABABC', pattern: 'ABABC' },
    ]

    for (const item of cases) {
      const steps = createKmpSteps(item)
      const ref = refIndexKmp(item.text, item.pattern)
      const nativeIndex = item.text.indexOf(item.pattern)
      const last = steps.at(-1)

      assert.equal(ref.index, nativeIndex, `ref vs indexOf (${item.name})`)
      assert.equal(last.snapshot.foundIndex, nativeIndex, `trace vs indexOf (${item.name})`)
      assert.equal(
        last.snapshot.nextComparisons,
        ref.nextComparisons,
        `nextComparisons (${item.name})`,
      )
      assert.equal(
        last.snapshot.matchComparisons,
        ref.matchComparisons,
        `matchComparisons (${item.name})`,
      )
      if (nativeIndex >= 0) {
        assert.equal(last.action.kind, 'matchFound')
        assert.equal(last.action.startIndex, nativeIndex)
      } else {
        assert.equal(last.action.kind, 'matchNotFound')
      }

      // 每次失配回退后，主串指针 i 严格不变；且匹配阶段 i 单调不减
      let prevMatchI = 0
      for (let idx = 1; idx < steps.length; idx += 1) {
        const prev = steps[idx - 1]
        const cur = steps[idx]
        if (cur.snapshot.phase === 'match') {
          assert(
            cur.snapshot.matchI >= prevMatchI,
            `matchI moved backward at step ${idx} (${item.name})`,
          )
          prevMatchI = cur.snapshot.matchI
        }
        if (cur.action.kind === 'matchFallback') {
          assert.equal(
            prev.action.kind,
            'matchCompare',
            `fallback must follow compare (${item.name})`,
          )
          assert.equal(prev.action.equal, false)
          assert.equal(
            cur.snapshot.matchI,
            prev.snapshot.matchI,
            `i changed on mismatch (${item.name})`,
          )
          assert.equal(cur.action.i, prev.snapshot.matchI)
          assert.equal(cur.snapshot.matchJ, ref.next[cur.action.fromJ])
          assert.equal(cur.snapshot.alignment, cur.snapshot.matchI - cur.snapshot.matchJ)
        }
      }
    }
  },
)

await check(
  'KMP covers all required actions including j == -1 reset advance and multi-fallback in GetNext',
  () => {
    const resetSteps = createKmpSteps({ text: 'XYZABABC', pattern: 'ABABC' })
    assert(
      resetSteps.some((step) => step.action.kind === 'matchResetAdvance'),
      'expected matchResetAdvance',
    )
    const multiSteps = createKmpSteps(kmpPresets[2])
    const nextFallbacks = multiSteps.filter((step) => step.action.kind === 'nextFallback')
    assert(
      nextFallbacks.length >= 3,
      `expected >= 3 nextFallbacks for ${kmpPresets[2].pattern}, got ${nextFallbacks.length}`,
    )
  },
)

/* ==================== 2. AVL 轨迹与参考实现核对 ==================== */

await check(
  'AVL matches reference tree (inorder, heights, BF, rotation types) after every key across all 4 rotations',
  () => {
    const allSeenRotations = new Set()
    const sequences = [
      ...avlPresets.map((preset) => ({
        name: preset.id,
        values: preset.values,
        expected: preset.expectedRotations,
      })),
      { name: 'pure-LL', values: [30, 20, 10], expected: ['LL'] },
      { name: 'pure-RR', values: [10, 20, 30], expected: ['RR'] },
      { name: 'pure-LR', values: [30, 10, 20], expected: ['LR'] },
      { name: 'pure-RL', values: [10, 30, 20], expected: ['RL'] },
      { name: 'eight-nodes-mixed', values: [30, 20, 10, 50, 70, 25, 5, 15] },
      { name: 'eight-nodes-negative', values: [-10, -50, -30, 0, 99, -99, 25, 10] },
      { name: 'single-node', values: [42], expected: [] },
    ]

    for (const seq of sequences) {
      const steps = createAvlSteps(seq.values)
      assert(steps.length <= 400, `step count ${steps.length} exceeds 400 for ${seq.name}`)

      const ref = refBuildAvlSequence(seq.values)
      const traceRotations = steps
        .filter((step) => step.action.kind === 'detectImbalance')
        .map((step) => step.action.rotationType)

      assert.deepEqual(traceRotations, ref.rotations, `rotations mismatch for ${seq.name}`)
      if (seq.expected) {
        assert.deepEqual(
          traceRotations,
          [...seq.expected],
          `preset expected rotations mismatch for ${seq.name}`,
        )
      }
      for (const r of traceRotations) allSeenRotations.add(r)

      // 每插入一个键之后（即下一个 startInsert 的前一帧，以及最后一帧 done）逐节点核对中序、高度、BF
      const startIndices = steps
        .map((step, index) => (step.action.kind === 'startInsert' ? index : -1))
        .filter((index) => index >= 0)
      assert.equal(startIndices.length, seq.values.length)

      for (let k = 0; k < seq.values.length; k += 1) {
        const settleStep =
          k + 1 < startIndices.length ? steps[startIndices[k + 1] - 1] : steps.at(-1)
        const actual = collectSnapshotTree(settleStep.snapshot)
        const expected = ref.afterEachKey[k]
        assert.deepEqual(
          actual.inorder,
          expected.inorder,
          `inorder after key #${k + 1} (${seq.name})`,
        )
        for (const [val, info] of expected.meta.entries()) {
          assert.deepEqual(
            actual.meta.get(val),
            info,
            `node ${val} height/BF after key #${k + 1} (${seq.name})`,
          )
          assert(Math.abs(info.bf) <= 1, `unbalanced node ${val} after key #${k + 1}`)
        }
      }

      // 节点 ID 集合只增不减，且同一个值从出现到结束始终绑定同一个 ID
      const valToId = new Map()
      let prevIds = new Set()
      for (const [stepIndex, step] of steps.entries()) {
        const currentIds = new Set(step.snapshot.nodes.map((node) => node.id))
        for (const id of prevIds) {
          assert(currentIds.has(id), `node id ${id} disappeared at step ${stepIndex} (${seq.name})`)
        }
        for (const node of step.snapshot.nodes) {
          if (valToId.has(node.value)) {
            assert.equal(
              node.id,
              valToId.get(node.value),
              `value ${node.value} changed id at step ${stepIndex}`,
            )
          } else {
            valToId.set(node.value, node.id)
          }
        }
        prevIds = currentIds
      }

      // 验证每次旋转都包含指针改写中间态和 rotateDone
      if (traceRotations.length > 0) {
        const rewrites = steps.filter((step) => step.action.kind === 'rewritePointer')
        assert(
          rewrites.length >= 2 * traceRotations.length,
          `expected pointer rewrites for ${seq.name}`,
        )
        for (const step of rewrites) {
          assert(
            step.snapshot.changedPointers.length >= 1,
            'rewritePointer must record changedPointers',
          )
        }
      }
    }

    // 四种旋转类型全部在预设中覆盖
    const presetRotations = new Set(
      avlPresets.flatMap((preset) =>
        createAvlSteps(preset.values)
          .filter((step) => step.action.kind === 'detectImbalance')
          .map((step) => step.action.rotationType),
      ),
    )
    assert.deepEqual([...presetRotations].sort(), ['LL', 'LR', 'RL', 'RR'])
    assert.deepEqual([...allSeenRotations].sort(), ['LL', 'LR', 'RL', 'RR'])
  },
)

/* ==================== 3. 输入解析器校验 ==================== */

await check(
  'KMP and AVL parsers reject all invalid inputs with localized Chinese errors without throwing',
  () => {
    const badKmp = [
      [['ababc', 'AB'], /小写字母/],
      [['ABABC', 'ab'], /小写字母/],
      [['AB1BC', 'AB'], /数字/],
      [['ABABC', 'A2'], /数字/],
      [['', 'AB'], /主串不能为空/],
      [['ABABC', ''], /模式串不能为空/],
      [['A'.repeat(21), 'AA'], /不能超过 20/],
      [['A'.repeat(12), 'A'.repeat(9)], /不能超过 8/],
      [['ABC', 'ABCD'], /不能大于主串长度/],
      [[''], /请输入主串和模式串/],
      [['ABAB,'], /分隔符两侧/],
    ]
    for (const [args, pattern] of badKmp) {
      const res = args.length === 2 ? parseKmpInput(args[0], args[1]) : parseKmpInput(args[0])
      assert('error' in res, `expected KMP error for ${JSON.stringify(args)}`)
      assert.match(res.error, pattern, `unexpected KMP error: ${res.error}`)
    }
    assert.deepEqual(parseKmpInput(' ABABABCABAB , ABABC '), kmpDefaultSample)
    assert.deepEqual(parseKmpInput('ABABABCABAB', 'ABABC'), kmpDefaultSample)
    assert.throws(() => kmpWorkbenchDemo.build(['abc', 'A']), /小写字母/)

    const badAvl = [
      ['', /当前识别到 0 个/],
      ['30,20,30', /重复/],
      ['100,10', /超出范围/],
      ['-100,10', /超出范围/],
      ['1,2,3,4,5,6,7,8,9', /当前识别到 9 个/],
      ['10,abc,20', /不是整数/],
      ['10,1.5', /不是整数/],
      ['10,,20', /分隔符/],
    ]
    for (const [text, pattern] of badAvl) {
      const res = parseAvlInput(text)
      assert('error' in res, `expected AVL error for ${JSON.stringify(text)}`)
      assert.match(res.error, pattern, `unexpected AVL error: ${res.error}`)
    }
    assert.deepEqual(parseAvlInput(' -99，0 99 '), { values: [-99, 0, 99] })
    assert.throws(() => avlWorkbenchDemo.build([10, 10]), /重复/)
  },
)

/* ==================== 4. 锚点映射、C++ 行偏移与快照独立性 ==================== */

await check(
  'KMP and AVL frame lines match primary anchors, C++ line offsets, and independent snapshots',
  () => {
    // KMP
    assert.deepEqual(Object.keys(kmpAnchorLines), kmpAnchors)
    const kmpSteps = createKmpSteps(kmpDefaultSample)
    const kmpFrames = kmpWorkbenchDemo.build(kmpWorkbenchDemo.def)
    const kmpListings = makeCodeListings('string-kmp', kmpWorkbenchDemo.code)
    assert.equal(kmpFrames.length, kmpSteps.length)
    assert.equal(kmpCode.length, 21)

    for (const [index, frame] of kmpFrames.entries()) {
      const step = kmpSteps[index]
      assert.equal(frame.step, index)
      assert(step.codeAnchors.length >= 1)
      assert.equal(frame.line, kmpAnchorLines[step.codeAnchors[0]])
      assert(frame.line >= 0 && frame.line < kmpCode.length)
      assert.equal(
        kmpListings.cpp.lines[frame.line + kmpListings.cpp.lineOffset],
        kmpCode[frame.line],
      )
      assert.deepEqual(
        frame.state.textIds,
        Array.from({ length: kmpDefaultSample.text.length }, (_, k) => `t${k}`),
      )
      assert.deepEqual(
        frame.state.patternIds,
        Array.from({ length: kmpDefaultSample.pattern.length }, (_, k) => `p${k}`),
      )
    }

    // 快照独立性（修改中间一帧不影响其他帧）
    const kmpBeforeJson = kmpSteps.map((step) => JSON.stringify(step.snapshot))
    const kmpMid = Math.floor(kmpSteps.length / 2)
    kmpSteps[kmpMid].snapshot.next[0] = 999
    kmpSteps.forEach((step, idx) => {
      if (idx !== kmpMid)
        assert.equal(
          JSON.stringify(step.snapshot),
          kmpBeforeJson[idx],
          `KMP snapshot shared at ${idx}`,
        )
    })
    assert.equal(new Set(kmpFrames.map((frame) => frame.state)).size, kmpFrames.length)

    // AVL
    assert.deepEqual(Object.keys(avlAnchorLines), avlAnchors)
    const avlSteps = createAvlSteps(avlDefaultSample)
    const avlFrames = avlWorkbenchDemo.build(avlWorkbenchDemo.def)
    const avlListings = makeCodeListings('tree-avl', avlWorkbenchDemo.code)
    assert.equal(avlFrames.length, avlSteps.length)
    assert.equal(avlCode.length, 46)

    for (const [index, frame] of avlFrames.entries()) {
      const step = avlSteps[index]
      assert.equal(frame.step, index)
      assert(step.codeAnchors.length >= 1)
      assert.equal(frame.line, avlAnchorLines[step.codeAnchors[0]])
      assert(frame.line >= 0 && frame.line < avlCode.length)
      assert.equal(
        avlListings.cpp.lines[frame.line + avlListings.cpp.lineOffset],
        avlCode[frame.line],
      )
      assert.deepEqual(
        frame.state.nodeIds,
        step.snapshot.nodes.map((node) => node.id),
      )
    }

    const avlBeforeJson = avlSteps.map((step) => JSON.stringify(step.snapshot))
    const avlMid = Math.floor(avlSteps.length / 2)
    avlSteps[avlMid].snapshot.nodes[0].value = 9999
    avlSteps.forEach((step, idx) => {
      if (idx !== avlMid)
        assert.equal(
          JSON.stringify(step.snapshot),
          avlBeforeJson[idx],
          `AVL snapshot shared at ${idx}`,
        )
    })
    assert.equal(new Set(avlFrames.map((frame) => frame.state)).size, avlFrames.length)
  },
)

/* ==================== 5. 预测题检查点、防剧透、反馈与恢复 ==================== */

function varValue(frame, key) {
  return frame.vars.find((entry) => entry.k === key)?.v
}

/**
 * 校验作答前一帧（reachFrame）不提前剧透答案。
 *
 * 合理信息与剧透的区分标准：
 * - kmp-mismatch-fallback-v1：允许且必须展示已求出的 next 表（state.next / nextValues）及当前失配位 nextOn，
 *   因为查 next[j] 本身就是题目要求学生完成的推理；但不得提前执行回退，也不得在 desc/note/vars 中出现回退目标或答案文本。
 * - kmp-next-value-v1：答案是单个整数（如 "2" / "3"），一般输入下当前指针 i 或累计比较次数偶尔可能与待写值巧合同号
 *   （如 AAAABA 在 i=3, j=2 时写入 next[4]=3），属于合理上下文；防剧透标准是目标槽位 next[index] 仍为占位符 '—'/null、
 *   指针尚未自增到 ++i/++j，且 desc/note 未写出 next[index] 或写入结果。默认样例额外断言所有文本字段均不含答案数字。
 * - avl-rotation-type-v1：允许展示失衡节点与孩子的 BF 供学生判断；但 desc/note/vars/state 均不得出现任何旋转类型字样。
 * - avl-new-root-v1：停在 detectImbalance 判定帧，允许展示已判定的旋转类型与当前插入键（三节点 LR/RL 样例中当前插入键
 *   恰好也是孙节点）；防剧透标准是本次旋转在 reach 及之前零次 rewritePointer、desc/note/vars 不含答案文本与指针改写描述、
 *   state.root / state.active / vars['根'] 不等于新根，且树中父子指针尚未改写。
 */
function verifyQuizNoSpoiler(quiz, { strictSingleDigitTextCheck = false } = {}) {
  const reachFrame = quiz.frames[quiz.reach]
  const revealFrame = quiz.frames[quiz.revealAt]
  assert(reachFrame && revealFrame, `${quiz.id}: missing reach/reveal frame`)

  const visibleTexts = [
    ['desc', reachFrame.desc],
    ['state.note', reachFrame.state.note],
    ...reachFrame.vars.map((entry) => [`vars.${entry.k}`, String(entry.v)]),
  ]

  if (quiz.id !== 'kmp-next-value-v1' || strictSingleDigitTextCheck) {
    for (const [field, text] of visibleTexts) {
      assert(
        !String(text).includes(quiz.answer),
        `${quiz.id}: reachFrame.${field} ("${text}") must not contain answer "${quiz.answer}"`,
      )
    }
  }

  if (quiz.id === 'kmp-mismatch-fallback-v1') {
    const { i, fromJ, toJ } = revealFrame.action
    assert.equal(reachFrame.action.kind, 'matchCompare')
    assert.equal(reachFrame.action.equal, false)
    // 合理信息：next 表已完整展示供学生查表
    assert(Array.isArray(reachFrame.state.next) && reachFrame.state.next.length > fromJ)
    // 防剧透：指针与对齐尚未回退，desc/note 未写出回退目标
    assert.equal(reachFrame.state.ti, i)
    assert.equal(reachFrame.state.pi, fromJ)
    assert.equal(reachFrame.state.alignment, i - fromJ)
    assert.equal(varValue(reachFrame, 'j'), fromJ)
    assert.notEqual(varValue(reachFrame, 'j'), toJ)
    assert(!reachFrame.desc.includes(`退到 ${toJ}`), `${quiz.id}: desc leaks fallback target`)
    assert(
      !reachFrame.desc.includes(`next[${fromJ}] = ${toJ}`),
      `${quiz.id}: desc leaks next value`,
    )
    assert(!reachFrame.state.note.includes(`退到 ${toJ}`), `${quiz.id}: note leaks fallback target`)
    return
  }

  if (quiz.id === 'kmp-next-value-v1') {
    const { index, value, prevI, prevJ } = revealFrame.action
    // 目标槽位尚未写入，i/j 尚未自增
    assert.equal(
      reachFrame.state.next[index],
      '—',
      `${quiz.id}: state.next[${index}] already populated`,
    )
    assert.equal(
      reachFrame.state.nextValues[index],
      null,
      `${quiz.id}: state.nextValues[${index}] already populated`,
    )
    assert.equal(reachFrame.state.nextI, prevI)
    assert.equal(reachFrame.state.nextJ, prevJ)
    assert.equal(varValue(reachFrame, 'i'), prevI)
    assert.equal(varValue(reachFrame, 'j'), prevJ)
    assert.notEqual(reachFrame.state.nextJ, value)
    assert(
      !reachFrame.desc.includes(`next[${index}]`),
      `${quiz.id}: desc mentions target next[${index}]`,
    )
    assert(!reachFrame.desc.includes('写入'), `${quiz.id}: desc mentions write`)
    assert(
      !reachFrame.state.note.includes(`next[${index}]`),
      `${quiz.id}: note mentions target next[${index}]`,
    )
    assert(!reachFrame.state.note.includes('写入'), `${quiz.id}: note mentions write`)
    return
  }

  if (quiz.id === 'avl-rotation-type-v1') {
    assert.equal(reachFrame.action.kind, 'calcBalance')
    assert.equal(reachFrame.action.balanced, false)
    assert.equal(reachFrame.state.rotationType, null)
    assert.equal(reachFrame.state.unbalancedNodeId, null)
    assert.equal(reachFrame.state.changedPointers.length, 0)
    assert.equal(varValue(reachFrame, '旋转类型'), '—')
    for (const [field, text] of visibleTexts) {
      assert(
        !/\b(LL|RR|LR|RL)\b/.test(String(text)),
        `${quiz.id}: reachFrame.${field} ("${text}") leaks rotation type`,
      )
    }
    return
  }

  if (quiz.id === 'avl-new-root-v1') {
    const { unbalancedId, newSubtreeRootId, newSubtreeRootValue, rotationType } = revealFrame.action
    assert.equal(
      reachFrame.action.kind,
      'detectImbalance',
      `${quiz.id}: reach must be detectImbalance`,
    )
    assert.equal(reachFrame.action.unbalancedId, unbalancedId)
    assert.equal(reachFrame.action.rotationType, rotationType)

    // 关键约束：本次旋转在 reach 帧及之前不得出现任何 rewritePointer（也不得已出现 rotateDone）
    let segmentStart = 0
    for (let idx = quiz.reach - 1; idx >= 0; idx -= 1) {
      const kind = quiz.frames[idx].action.kind
      if (kind === 'startInsert' || (kind === 'rotateDone' && quiz.frames[idx].action.isFinal)) {
        segmentStart = idx + 1
        break
      }
    }
    for (let idx = segmentStart; idx <= quiz.reach; idx += 1) {
      const kind = quiz.frames[idx].action.kind
      assert.notEqual(
        kind,
        'rewritePointer',
        `${quiz.id}: found rewritePointer at step ${idx} <= reach (${quiz.reach})`,
      )
      assert.notEqual(
        kind,
        'rotateDone',
        `${quiz.id}: found rotateDone at step ${idx} <= reach (${quiz.reach})`,
      )
    }
    assert.equal(
      quiz.frames[quiz.reach + 1]?.action.kind,
      'rewritePointer',
      `${quiz.id}: rotation should start right after reach`,
    )
    assert.equal(
      reachFrame.state.changedPointers.length,
      0,
      `${quiz.id}: reachFrame must have no changedPointers`,
    )
    assert.equal(
      varValue(reachFrame, '改写指针'),
      undefined,
      `${quiz.id}: reachFrame vars must not show 改写指针`,
    )

    // 说明与提示不得剧透新根或指针改写
    for (const forbidden of ['新根', '上位', '指向', '改写']) {
      assert(
        !reachFrame.desc.includes(forbidden),
        `${quiz.id}: desc must not include "${forbidden}"`,
      )
    }
    for (const forbidden of ['新根', '改写']) {
      assert(
        !reachFrame.state.note.includes(forbidden),
        `${quiz.id}: note must not include "${forbidden}"`,
      )
    }

    // 树根、焦点、变量面板的「根」以及树拓扑均未透露新根
    assert.notEqual(
      reachFrame.state.root,
      newSubtreeRootId,
      `${quiz.id}: state.root already equals newSubtreeRootId`,
    )
    assert.notEqual(
      reachFrame.state.active,
      newSubtreeRootId,
      `${quiz.id}: state.active already equals newSubtreeRootId`,
    )
    assert.notEqual(
      varValue(reachFrame, '根'),
      newSubtreeRootValue,
      `${quiz.id}: vars.根 already equals newSubtreeRootValue`,
    )
    const reachNewRootNode = reachFrame.state.nodes.find((n) => n.id === newSubtreeRootId)
    assert(reachNewRootNode, `${quiz.id}: missing new root node in reachFrame`)
    assert(
      reachNewRootNode.left !== unbalancedId && reachNewRootNode.right !== unbalancedId,
      `${quiz.id}: new root node is already parent of unbalanced node at reach`,
    )
    const revealNewRootNode = revealFrame.state.nodes.find((n) => n.id === newSubtreeRootId)
    assert(
      revealNewRootNode &&
        (revealNewRootNode.left === unbalancedId || revealNewRootNode.right === unbalancedId),
      `${quiz.id}: revealFrame should show new root as parent of unbalanced node`,
    )
  }
}

function verifyQuizContract(
  quiz,
  restoreFn,
  { allowMultiStepGap = false, strictSingleDigitTextCheck = false } = {},
) {
  assert(quiz, 'quiz should not be null')
  if (allowMultiStepGap) {
    assert(quiz.reach < quiz.revealAt, `${quiz.id}: reach < revealAt`)
  } else {
    assert.equal(quiz.reach + 1, quiz.revealAt, `${quiz.id}: reach + 1 === revealAt`)
  }
  assert(quiz.reach >= 0 && quiz.revealAt < quiz.frames.length, `${quiz.id}: bounds`)
  assert(quiz.options.includes(quiz.answer), `${quiz.id}: answer must be in options`)
  assert.equal(
    new Set(quiz.options).size,
    quiz.options.length,
    `${quiz.id}: options must be unique`,
  )
  assert.equal(
    quiz.optionFeedback[quiz.answer],
    undefined,
    `${quiz.id}: answer should not have error feedback`,
  )
  for (const option of quiz.options) {
    if (option === quiz.answer) continue
    assert(
      typeof quiz.optionFeedback[option] === 'string' && quiz.optionFeedback[option].length >= 8,
      `${quiz.id}: missing optionFeedback for "${option}"`,
    )
  }
  assert(typeof quiz.explanation === 'string' && quiz.explanation.length > 0)

  // 验证与现有 trackQuizPlayback 兼容：作答前截断到 reach，揭示后跳到 revealAt
  const beforePlayback = trackQuizPlayback(quiz, false)
  assert.equal(beforePlayback.frames.length, quiz.reach + 1)
  assert.equal(beforePlayback.step, quiz.reach)
  const afterPlayback = trackQuizPlayback(quiz, true)
  assert.equal(afterPlayback.frames.length, quiz.frames.length)
  assert.equal(afterPlayback.step, quiz.revealAt)

  verifyQuizNoSpoiler(quiz, { strictSingleDigitTextCheck })

  const serialized = JSON.stringify(quiz.recipe)
  const restored = restoreFn(serialized)
  assert(restored, `${quiz.id}: restore failed`)
  assert.equal(restored.id, quiz.id)
  assert.equal(restored.answer, quiz.answer)
  assert.equal(restored.reach, quiz.reach)
  assert.equal(restored.revealAt, quiz.revealAt)
  assert.equal(restored.prompt, quiz.prompt)
  assert.deepEqual(restored.options, quiz.options)
  assert.deepEqual(restored.optionFeedback, quiz.optionFeedback)
  assert.deepEqual(restored.recipe, quiz.recipe)
}

await check(
  'KMP prediction quizzes satisfy reach/revealAt, no-spoiler, optionFeedback, restore, and null on non-triggering input',
  () => {
    verifyQuizContract(kmpQuizzes[0], restoreKmpFallbackQuiz)
    verifyQuizContract(kmpQuizzes[1], restoreKmpNextQuiz, { strictSingleDigitTextCheck: true })
    assert.equal(kmpQuizzes[0].answer, 'i 保持 4，j 退到 2')
    assert.equal(kmpQuizzes[1].answer, '2')

    // 自定义输入也能动态推导答案，不写死
    const customFallback = makeKmpFallbackQuiz({ text: 'AAACAAAAB', pattern: 'AAAAB' })
    verifyQuizContract(customFallback, restoreKmpFallbackQuiz)
    assert.equal(customFallback.answer, 'i 保持 3，j 退到 2')

    const customNext = makeKmpNextQuiz({ text: 'AAAAABAAAABA', pattern: 'AAAABA' })
    verifyQuizContract(customNext, restoreKmpNextQuiz)
    assert.equal(customNext.answer, '3')

    // 触发不了检查点的输入返回 null
    assert.equal(makeKmpFallbackQuiz({ text: 'ABCDE', pattern: 'AB' }), null)
    assert.equal(makeKmpNextQuiz({ text: 'ABCDE', pattern: 'AB' }), null)
    assert.equal(makeKmpNextQuiz({ text: 'ABCDE', pattern: 'A' }), null)

    // 非法 / 过长 / 越界 recipe 返回 null，不抛异常
    const badRecipes = [
      null,
      undefined,
      '',
      '{bad json',
      '{}',
      'x'.repeat(241),
      JSON.stringify({ kind: 'wrong-id', text: 'ABAB', pattern: 'AB' }),
      JSON.stringify({ kind: 'kmp-mismatch-fallback-v1', text: 'ab', pattern: 'a' }),
      JSON.stringify({ kind: 'kmp-mismatch-fallback-v1', text: 'ABC', pattern: 'ABCD' }),
      JSON.stringify({ kind: 'kmp-mismatch-fallback-v1', text: 'ABCDE', pattern: 'AB' }),
      JSON.stringify({ kind: 'kmp-next-value-v1', text: 'A'.repeat(25), pattern: 'AAA' }),
    ]
    for (const bad of badRecipes) {
      assert.equal(restoreKmpFallbackQuiz(bad), null)
      assert.equal(restoreKmpNextQuiz(bad), null)
      assert.equal(restoreKmpQuiz('kmp-mismatch-fallback-v1', bad), null)
    }
  },
)

await check(
  'AVL prediction quizzes satisfy reach/revealAt, no-spoiler, optionFeedback, restore, all 4 rotation types, and null on balanced input',
  () => {
    verifyQuizContract(avlQuizzes[0], restoreAvlRotationTypeQuiz)
    verifyQuizContract(avlQuizzes[1], restoreAvlNewRootQuiz, { allowMultiStepGap: true })
    assert.equal(avlQuizzes[0].answer, 'LL')
    assert.equal(avlQuizzes[1].answer, '节点 20')
    assert.equal(avlQuizzes[1].reach, 16)
    assert.equal(avlQuizzes[1].revealAt, 19)

    verifyQuizContract(avlLrQuizzes[0], restoreAvlRotationTypeQuiz)
    verifyQuizContract(avlLrQuizzes[1], restoreAvlNewRootQuiz, { allowMultiStepGap: true })
    assert.equal(avlLrQuizzes[0].answer, 'LR')
    assert.equal(avlLrQuizzes[1].answer, '节点 20')
    assert.equal(avlLrQuizzes[1].reach, 16)
    assert.equal(avlLrQuizzes[1].revealAt, 22)

    // 默认样例的第 2 次（RR）与第 3 次（RL）旋转同样可生成预测题并满足防剧透与恢复
    const rrType = makeAvlRotationTypeQuiz(avlDefaultSample, undefined, 1)
    const rrRoot = makeAvlNewRootQuiz(avlDefaultSample, undefined, 1)
    verifyQuizContract(rrType, restoreAvlRotationTypeQuiz)
    verifyQuizContract(rrRoot, restoreAvlNewRootQuiz, { allowMultiStepGap: true })
    assert.equal(rrType.answer, 'RR')
    assert.equal(rrRoot.answer, '节点 50')

    const rlType = makeAvlRotationTypeQuiz(avlDefaultSample, undefined, 2)
    const rlRoot = makeAvlNewRootQuiz(avlDefaultSample, undefined, 2)
    verifyQuizContract(rlType, restoreAvlRotationTypeQuiz)
    verifyQuizContract(rlRoot, restoreAvlNewRootQuiz, { allowMultiStepGap: true })
    assert.equal(rlType.answer, 'RL')
    assert.equal(rlRoot.answer, '节点 30')

    // 非根子树内的 LR 双旋也满足防剧透
    const lrSubtreeType = makeAvlRotationTypeQuiz(avlPresets[2].values)
    const lrSubtreeRoot = makeAvlNewRootQuiz(avlPresets[2].values)
    verifyQuizContract(lrSubtreeType, restoreAvlRotationTypeQuiz)
    verifyQuizContract(lrSubtreeRoot, restoreAvlNewRootQuiz, { allowMultiStepGap: true })
    assert.equal(lrSubtreeType.answer, 'LR')
    assert.equal(lrSubtreeRoot.answer, '节点 20')

    // 不触发任何旋转的输入返回 null
    assert.equal(makeAvlRotationTypeQuiz([20, 10, 30]), null)
    assert.equal(makeAvlNewRootQuiz([20, 10, 30]), null)
    assert.equal(makeAvlRotationTypeQuiz([30, 10, 20], undefined, 5), null)

    // 坏 recipe 返回 null，不抛异常
    const badRecipes = [
      null,
      undefined,
      '',
      '{bad',
      'x'.repeat(241),
      JSON.stringify({ kind: 'avl-rotation-type-v1', values: [10, 10, 20] }),
      JSON.stringify({ kind: 'avl-rotation-type-v1', values: [1, 2, 3, 4, 5, 6, 7, 8, 9] }),
      JSON.stringify({ kind: 'avl-rotation-type-v1', values: [100, 50, 25] }),
      JSON.stringify({ kind: 'avl-rotation-type-v1', values: [20, 10, 30] }),
      JSON.stringify({ kind: 'avl-new-root-v1', values: [30, 10, 20], rotationIndex: -1 }),
      JSON.stringify({ kind: 'avl-new-root-v1', values: [30, 10, 20], rotationIndex: 99 }),
    ]
    for (const bad of badRecipes) {
      assert.equal(restoreAvlRotationTypeQuiz(bad), null)
      assert.equal(restoreAvlNewRootQuiz(bad), null)
      assert.equal(restoreAvlQuiz('avl-rotation-type-v1', bad), null)
    }
  },
)

/* ==================== 6. Vite SSR 内存注册与画布/Pinia 兼容验证 ==================== */

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null } })
try {
  await check(
    'existing buildSteps, Pinia player store and VisualCanvas render KMP and AVL track frames via SSR',
    async () => {
      const { demos, buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { usePlayerStore } = await vite.ssrLoadModule('/src/stores/player.js')
      const { default: VisualCanvas } = await vite.ssrLoadModule('/src/components/VisualCanvas.vue')

      const originalKmp = demos['string-kmp']
      const originalAvl = demos['tree-avl']
      const player = usePlayerStore(createPinia())
      const renderCanvas = (state) =>
        renderToString(
          createSSRApp({
            render: () => h(VisualCanvas, { state }),
          }),
        )

      try {
        demos['string-kmp'] = kmpWorkbenchDemo
        demos['tree-avl'] = avlWorkbenchDemo

        // 验证 KMP：buildSteps + Pinia + CvString SSR
        const kmpBuilt = buildSteps('string-kmp', [])
        assert.equal(kmpBuilt.code.length, kmpCode.length)
        assert(kmpBuilt.frames.length > 10)
        assert.equal(player.load('string-kmp'), true)
        assert.equal(player.total, kmpBuilt.frames.length)
        // 渲染求 next 阶段帧、失配回退帧、匹配成功帧
        const kmpFallbackIdx = kmpBuilt.frames.findIndex(
          (frame) => frame.action.kind === 'matchFallback',
        )
        for (const idx of [0, 2, kmpFallbackIdx, kmpBuilt.frames.length - 1]) {
          player.seek(idx)
          const svg = await renderCanvas(player.canvasState)
          assert.match(svg, /<svg/)
          assert.match(svg, /主串/)
          assert.match(svg, /next/)
        }
        // 自定义二元数组输入通过 player.load
        assert.equal(player.load('string-kmp', ['AAAAB', 'AAAB']), true)
        assert.equal(player.frames.at(-1).state.foundIndex, 1)

        // 验证 AVL：buildSteps + Pinia + CvTree SSR
        const avlBuilt = buildSteps('tree-avl', [])
        assert.equal(avlBuilt.code.length, avlCode.length)
        assert(avlBuilt.frames.length > 20)
        assert.equal(player.load('tree-avl'), true)
        assert.equal(player.total, avlBuilt.frames.length)
        // 渲染初态、指针改写中间态、旋转完成态、终态
        const avlRewriteIdx = avlBuilt.frames.findIndex(
          (frame) => frame.action.kind === 'rewritePointer',
        )
        const avlRotateDoneIdx = avlBuilt.frames.findIndex(
          (frame) => frame.action.kind === 'rotateDone',
        )
        for (const idx of [0, avlRewriteIdx, avlRotateDoneIdx, avlBuilt.frames.length - 1]) {
          player.seek(idx)
          const svg = await renderCanvas(player.canvasState)
          assert.match(svg, /<svg/)
        }
        // 自定义 LR 输入通过 player.load
        assert.equal(player.load('tree-avl', [30, 10, 20]), true)
        player.seek(player.total - 1)
        const lrSvg = await renderCanvas(player.canvasState)
        assert.match(lrSvg, /BF=0/)
      } finally {
        player.pause()
        demos['string-kmp'] = originalKmp
        demos['tree-avl'] = originalAvl
      }
    },
  )
} finally {
  await vite.close()
}

console.log(`Verified KMP and AVL tracks: ${passed} cases passed.`)
