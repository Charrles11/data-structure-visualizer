import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { createPinia } from 'pinia'
import { createSSRApp, effectScope, h, ref, shallowRef } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { createServer } from 'vite'
import { compareNodeEvent, eventName, nodeEvents } from '../src/algorithms/bfs-trace.ts'
import { createBfsSteps } from '../src/algorithms/bfs.ts'
import { predictQueue, predictPlacement, nextTarget } from '../src/practice/prediction.ts'
import {
  variableChanges,
  lastChange,
  nextMatch,
  objectEvents,
  framePreview,
} from '../src/workbench/inspection.js'
import { useNodeSelection } from '../src/composables/useNodeSelection.js'
import { bfsPresets } from '../src/algorithms/bfs-presets.ts'
import { createQuickSortSteps, quickSortAnchors } from '../src/algorithms/quicksort-lomuto.ts'
import {
  lomutoAnchorLines,
  lomutoWorkbenchDemo as demo,
  parseQuickSortInput,
} from '../src/algorithms/quicksort-lomuto-workbench.ts'
import { useStepPlayback } from '../src/composables/useStepPlayback.ts'
import { makeCodeListings } from '../src/data/algo/code-listings.js'
import { readContinueLearning, saveProgress } from '../src/progress/learningProgress.ts'
import { toPlayerFrames } from '../src/workbench/track.ts'
import { trackQuizPlayback, trackQuizzes } from '../src/practice/trackQuiz.ts'

const steps = createQuickSortSteps(demo.def)
const frames = demo.build(demo.def)
const questions = [
  { checkpoint: 2, revealAt: 3, prompt: '分区开始时先比较哪个索引？' },
  { checkpoint: 10, revealAt: 11, prompt: '扫描结束后基准 5 会归位到哪个索引？' },
]

function memoryStorage() {
  const data = new Map()
  return {
    get length() {
      return data.size
    },
    key: (index) => [...data.keys()][index] ?? null,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  }
}

function continueLearningSample() {
  const storage = memoryStorage()
  assert.equal(
    saveProgress(
      {
        input: { ...bfsPresets[0], order: 'asc' },
        presetId: 'diamond',
        step: 5,
      },
      storage,
      () => new Date('2026-01-01T00:00:00Z'),
    ),
    true,
  )
  return storage
}

if (process.argv.includes('--samples')) {
  console.log(
    JSON.stringify(
      {
        huang: [frames[0], frames[11], frames.at(-1)],
        liu: questions.map((question) => ({
          ...question,
          snapshot: steps[question.checkpoint].snapshot,
        })),
        jiang: readContinueLearning(continueLearningSample()),
      },
      null,
      2,
    ),
  )
  process.exit(0)
}

let passed = 0
async function check(name, verify) {
  await verify()
  passed++
  console.log(`ok - ${name}`)
}

await check('frame lines map the primary anchor, including the C++ line offset', () => {
  assert.deepEqual(Object.keys(lomutoAnchorLines), quickSortAnchors)
  const listings = makeCodeListings('quick-sort-lomuto', demo.code)
  assert.deepEqual(listings.c, { lines: demo.code, lineOffset: 0 })
  assert.match(demo.code[lomutoAnchorLines['quick.pickPivot']], /arr\[high\]/)
  assert.match(demo.code[lomutoAnchorLines['quick.compare']], /arr\[j\] <= pivot/)
  assert.equal(frames.length, steps.length)
  for (const [index, frame] of frames.entries()) {
    assert.equal(frame.step, index)
    assert.deepEqual(frame.anchors, steps[index].codeAnchors)
    assert.equal(frame.line, lomutoAnchorLines[steps[index].codeAnchors[0]])
    assert(frame.line >= 0 && frame.line < demo.code.length)
    assert.equal(listings.cpp.lines[frame.line + listings.cpp.lineOffset], demo.code[frame.line])
  }
})

await check('generic conversion keeps all anchors, the action, milestone and checkpoint ID', () => {
  const step = {
    snapshot: { value: 4 },
    codeAnchors: ['second', 'first'],
    action: { kind: 'inspect' },
    explanation: 'inspect',
    milestone: { label: '起点', group: '分区' },
    checkpointId: 'checkpoint',
  }
  const options = {
    anchorLines: { first: 3, second: 8 },
    toState: ({ snapshot }) => ({ value: snapshot.value }),
    toVars: (_, state) => [{ k: '值', v: state.value }],
  }
  assert.deepEqual(toPlayerFrames([step], options), [
    {
      line: 8,
      desc: 'inspect',
      state: { value: 4 },
      vars: [{ k: '值', v: 4 }],
      step: 0,
      anchors: ['second', 'first'],
      action: { kind: 'inspect' },
      milestone: { label: '起点', group: '分区' },
      checkpointId: 'checkpoint',
    },
  ])
  assert.throws(
    () => toPlayerFrames([step], { ...options, anchorLines: { second: 8 } }),
    /第 0 步.*first/,
  )
  assert.throws(
    () => toPlayerFrames([step], { ...options, anchorLines: { first: -1, second: 8 } }),
    /first/,
  )
  assert.throws(() => toPlayerFrames([{ ...step, codeAnchors: [] }], options), /没有代码锚点/)
})

await check('default sample: first partition, pivot marker, milestone and full totals', () => {
  assert.equal(demo.input, '7,2,6,3,5')
  assert.deepEqual(demo.def, [7, 2, 6, 3, 5])
  const frame = frames.find(({ action }) => action.kind === 'placePivot')
  assert.equal(frame.step, 11)
  assert.equal(frame.action.to, 2)
  assert.equal(frame.action.from, 4)
  assert.deepEqual(frame.state.arr, [2, 3, 5, 7, 6])
  assert.deepEqual(frame.state.sorted, [2])
  assert.equal(frame.state.ids[2], frame.state.pivotId)
  assert.deepEqual(
    frame.state.markers.find(({ label }) => label === 'pivot'),
    { i: 2, label: 'pivot', tone: 'gold' },
  )
  assert.match(frame.milestone.label, /下标 2/)
  assert.deepEqual(Object.fromEntries(frame.vars.map(({ k, v }) => [k, v])), {
    区间: '[0, 4]',
    基准: 5,
    i: 1,
    j: '—',
    比较次数: 4,
    交换次数: 3,
  })
  assert.deepEqual(
    [frames.length, frames.at(-1).state.comparisons, frames.at(-1).state.swaps],
    [23, 6, 4],
  )
})

for (const [name, values] of [
  ['ascending 16', Array.from({ length: 16 }, (_, index) => index)],
  ['16 equal values', Array(16).fill(7)],
]) {
  await check(`${name}: 287 frames, 120 comparisons, zero exchanges`, () => {
    const track = demo.build(values)
    const { arr, comparisons, swaps, sorted } = track.at(-1).state
    assert.deepEqual([track.length, comparisons, swaps], [287, 120, 0])
    assert.deepEqual(arr, values)
    assert.equal(sorted.length, values.length)
  })
}

await check(
  'every frame has independent state and position-aligned stable IDs, including duplicates',
  () => {
    for (const values of [demo.def, [5, -2, 5, 0, -2], Array(16).fill(7)]) {
      const track = demo.build(values)
      const ids = values.map((_, index) => `e${index}`)
      for (const name of ['arr', 'ids', 'highlight', 'compare', 'sorted', 'markers', 'empty']) {
        assert.equal(new Set(track.map(({ state }) => state[name])).size, track.length)
      }
      assert.equal(new Set(track.map(({ state }) => state)).size, track.length)
      for (const { state } of track) {
        assert.deepEqual([...state.ids].sort(), [...ids].sort())
        assert.deepEqual(
          state.ids.map((id) => values[Number(id.slice(1))]),
          state.arr,
        )
        assert(state.markers.every(({ i }) => i >= 0 && i < values.length))
      }
      assert.equal(track[0].state.bars, !values.some((value) => value < 0))
    }
  },
)

await check('nextJ stays within this partition and resets between subranges', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 8, 9, 10, 11, 17, 18, 19, 21, 22].map((index) => frames[index].state.nextJ),
    [null, 0, 0, 1, 1, 3, null, null, null, 3, 3, null, null, null],
  )
  for (const index of [2, 18]) {
    const { i, low, markers } = frames[index].state
    assert.equal(i, low - 1)
    assert.equal(
      markers.some(({ label }) => label === 'i'),
      false,
    )
  }
  assert.deepEqual(frames[9].state.compare, [3, 4])
  assert.deepEqual(frames[15].state.highlight, [0])
})

await check('invalid raw inputs return localized errors without throwing', () => {
  for (const [text, error] of [
    ['1.5', /不是整数/],
    ['abc', /不是整数/],
    [Array(17).fill(2).join(','), /17 个/],
    ['1,100', /超出范围/],
  ]) {
    assert.match(parseQuickSortInput(text).error, error)
  }
  assert.deepEqual(parseQuickSortInput(' 7，2 6,3,5 '), { values: demo.def })
  assert.throws(() => demo.build([1.5, 2]), /不是整数/)
})

await check(
  'real teaching playback enforces both example checkpoints and clears a previous run',
  async () => {
    const priorWindow = globalThis.window
    let scheduled
    globalThis.window = {
      clearTimeout() {},
      setTimeout(callback) {
        scheduled = callback
        return 1
      },
    }
    const scope = effectScope()
    try {
      const limit = ref(questions[0].checkpoint)
      const track = shallowRef(steps)
      const player = scope.run(() =>
        useStepPlayback(track, () => ({ motion: 100, reading: 180 }), ref(false), { limit }),
      )
      for (const { checkpoint, revealAt } of questions) {
        limit.value = checkpoint
        player.restore(checkpoint)
        player.jump(revealAt)
        player.preview(revealAt)
        player.move(1)
        player.toggle()
        assert.equal(player.reach.value, checkpoint)
        assert.equal(player.cursor.value, checkpoint)
        assert.equal(player.playing.value, false)
        limit.value = null
        player.jump(revealAt, true)
        assert.equal(player.cursor.value, revealAt)
        assert.equal(player.motion.value.run, player.runId.value)
      }
      await Promise.resolve()
      player.toggle()
      const stale = scheduled
      const run = player.runId.value
      track.value = createQuickSortSteps([2, 1])
      stale()
      assert.equal(player.cursor.value, 0)
      assert.equal(player.playing.value, false)
      assert.equal(player.motion.value, null)
      assert.notEqual(player.runId.value, run)
    } finally {
      scope.stop()
      if (priorWindow === undefined) delete globalThis.window
      else globalThis.window = priorWindow
    }
  },
)

await check('continue-learning reads only, with valid/invalid/missing/unavailable storage', () => {
  const source = continueLearningSample()
  const readOnly = {
    getItem: source.getItem,
    setItem() {
      assert.fail('readContinueLearning wrote storage')
    },
    removeItem() {
      assert.fail('readContinueLearning removed storage')
    },
  }
  const info = readContinueLearning(readOnly)
  assert.equal(info.courseId, 'graph/bfs')
  assert.equal(info.step, 5)
  assert.equal(info.stepLabel, '第 5 / 26 步')
  assert.deepEqual(info.to, { name: 'workbench', params: { category: 'graph', slug: 'bfs' } })
  assert.equal(info.finished, false)
  assert.equal(readContinueLearning({ ...readOnly, getItem: () => '{bad json' }), null)
  assert.equal(
    readContinueLearning({
      ...readOnly,
      getItem() {
        throw new Error('storage blocked')
      },
    }),
    null,
  )
  assert.equal(readContinueLearning(null), null)
})

await check('BFS tracks discovery by event instead of sharing frame numbers', () => {
  const graph = { ...bfsPresets[0], order: 'asc' }
  const history = nodeEvents(createBfsSteps(graph), 'D')
  assert.deepEqual(
    history.map((x) => x.index),
    [12, 18, 20, 25],
  )
  assert.deepEqual(
    nodeEvents(createBfsSteps({ ...graph, order: 'desc' }), 'D').map((x) => x.index),
    [10, 16, 20, 25],
  )
  const compare = (event) => compareNodeEvent(graph, 'D', event).map(({ event }) => event)
  assert.deepEqual(
    compare(history[0]).map((x) => [x.index, x.parent, x.distance]),
    [
      [12, 'B', 2],
      [10, 'C', 2],
    ],
  )
  assert.deepEqual(
    compare(history[1]).map((x) => [x.index, x.label, x.parent]),
    [
      [18, 'C 跳过', 'B'],
      [16, 'B 跳过', 'C'],
    ],
  )
  assert.equal(eventName(history[1]), '第 1 次被跳过')
  assert.deepEqual(
    compare(history[2]).map((x) => [x.index, x.beforeQueue, x.queue]),
    [
      [20, ['D'], []],
      [20, ['D'], []],
    ],
  )
  assert(compareNodeEvent({ ...bfsPresets[1], order: 'asc' }, 'E').every((x) => !x.event))
  assert(
    compareNodeEvent(graph, 'A').every(
      ({ event }) => event.parent === null && event.distance === 0,
    ),
  )
  const repeating = { ...bfsPresets[0], order: 'asc', edges: [...bfsPresets[0].edges, ['A', 'D']] }
  const skips = nodeEvents(createBfsSteps(repeating), 'D').filter((x) => x.kind === 'skip')
  assert.equal(skips.length, 2)
  assert(compareNodeEvent(repeating, 'D', skips[1]).every(({ event }) => event.occurrence === 2))
})

await check('prediction previews do not mutate the checkpoint or reveal a future frame', () => {
  const q = trackQuizzes[1]
  const before = q.frames[q.reach].state.arr
  assert.equal(predictPlacement(before, 4, 1), '[2, 5, 6, 7, 3]')
  assert.equal(predictPlacement(before, 4, 2), '[2, 3, 5, 7, 6]')
  assert.deepEqual(before, [2, 3, 6, 7, 5])
  assert.equal(predictQueue(['B', 'C'], 'C'), '[B]')
  assert.match(nextTarget('节点 30（自身）', 30), /自环/)
  assert.match(nextTarget('NULL', 30), /NULL/)
  for (const quiz of trackQuizzes) {
    const locked = trackQuizPlayback(quiz, false).frames
    assert.equal(framePreview(locked, quiz.revealAt), '')
    assert.equal(
      nextMatch(locked, 0, (frame) => frame === quiz.frames[quiz.revealAt]),
      -1,
    )
  }
})

await check('line navigation wraps and variables never trace through a missing binding', () => {
  const trace = [0, 1, 1, null, 2].map((v, line) => ({
    line: line % 2,
    vars: v === null ? [] : [{ k: 'i', v }],
  }))
  assert.equal(
    nextMatch(trace, 0, (f) => f.line === 0),
    2,
  )
  assert.equal(
    nextMatch(trace, 4, (f) => f.line === 0),
    0,
  )
  assert.equal(lastChange(trace, 2, 'i'), 1)
  assert.equal(lastChange(trace, 4, 'i'), -1)
  assert.equal(variableChanges(trace, 1)[0].before, 0)
  assert.match(framePreview(trace, 1), /0 → 1/)
})

await check('object histories follow identities across equal values and pointer changes', () => {
  const array = [
    ['a', 'b'],
    ['a', 'b'],
    ['b', 'a'],
  ].map((elementIds) => ({ state: { arr: [5, 5], elementIds } }))
  assert.deepEqual(objectEvents(array, { array: true, id: 'b' }), [0, 2])
  const list = [2, 2, 1].map((next) => ({ state: { nodes: [{ id: 0, next }] } }))
  assert.deepEqual(objectEvents(list, { id: 0 }), [0, 2])
})

await check('keyboard selection preserves numeric id zero and clears on escape', () => {
  const scope = effectScope()
  const selectedIds = []
  const nodes = ref([{ id: 0 }, { id: 1 }])
  const selection = scope.run(() =>
    useNodeSelection(
      nodes,
      (event, id) => {
        if (event === 'select') selectedIds.push(id)
      },
      {},
    ),
  )
  const press = (key) =>
    selection
      .nodeProps(nodes.value[0], 0)
      .onKeydown({ key, preventDefault() {}, stopPropagation() {} })
  press('Enter')
  assert(selection.incident(1, 0))
  press('Escape')
  press(' ')
  assert.deepEqual(selectedIds, [0, null, 0])
  scope.stop()
})

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null } })
try {
  await check('sorting comparison uses identical input and real operation counts', async () => {
    const { compareSorts, sortCounts } = await vite.ssrLoadModule(
      '/src/workbench/sort-comparison.js',
    )
    const result = compareSorts('4, 1, 4, -2')
    assert.deepEqual(result.values, [4, 1, 4, -2])
    for (const run of result.runs) {
      assert.deepEqual(run.frames[0].state.arr, result.values)
      assert.deepEqual(run.frames.at(-1).state.arr, [-2, 1, 4, 4])
      assert.deepEqual(sortCounts(run, 0), { comparisons: 0, swaps: 0 })
      assert(run.frames.every((_, index) => typeof sortCounts(run, index).comparisons === 'number'))
    }
    const sorted = compareSorts('1, 2, 3, 4').runs
    assert.deepEqual(sortCounts(sorted[0], sorted[0].frames.length - 1), {
      comparisons: 3,
      swaps: 0,
    })
    assert.deepEqual(sortCounts(sorted[1], sorted[1].frames.length - 1), {
      comparisons: 6,
      swaps: 0,
    })
    for (const source of ['', '5', '3,x,1', '1,2,3,4,5,6,7,8,9,10,11']) {
      assert(compareSorts(source).error, source)
    }
  })

  await check(
    'existing registry and Pinia store play the registered Lomuto entry without changing the legacy demo',
    async () => {
      const { demos, buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { usePlayerStore } = await vite.ssrLoadModule('/src/stores/player.js')
      const key = 'quick-sort-lomuto'
      assert.equal(Object.hasOwn(demos, key), true)
      const legacy = demos['quick-sort']
      const player = usePlayerStore(createPinia())
      const warn = console.warn
      try {
        assert.deepEqual(buildSteps(key, []), { code: demo.code, frames })
        console.warn = (_, error) => assert.match(error.message, /不是整数/)
        assert.deepEqual(buildSteps(key, [1.5, 2]), { code: demo.code, frames: [] })
        console.warn = warn
        player.load(key)
        assert.equal(player.total, 23)
        player.seek(11)
        assert.deepEqual(player.canvasState.arr, [2, 3, 5, 7, 6])
        assert.equal(player.currentLine, lomutoAnchorLines['quick.placePivot'])
        player.stepBack()
        assert.equal(player.frame.step, 10)
        player.setSpeed(40)
        player.play()
        assert(player.timer)
        player.load(key, [2, 1])
        await delay(60)
        assert.equal(player.frame.step, 0)
        assert.equal(player.playing, false)
        assert.equal(player.timer, null)
        assert.deepEqual(player.canvasState.arr, [2, 1])
        player.loadFrames(frames, demo.code)
        assert.equal(player.frames, frames)
        player.play()
        player.release()
        assert.equal(player.timer, null)
        assert.equal(player.playing, false)
        assert.equal(player.total, 0)
        assert.equal(player.frame, null)
        assert.equal(player.code.length, 0)
        assert.equal(player.speed, 40)
        assert.equal(demos['quick-sort'], legacy)
        assert.match(buildSteps('quick-sort', []).code[0], /首元素/)
      } finally {
        console.warn = warn
        player.pause()
      }
    },
  )

  await check(
    '60 门课程摘要和完整简介齐全，31 门通用输入、9 门字段输入与 20 门专用交互',
    async () => {
      const { demoMeta } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { allAlgorithms } = await vite.ssrLoadModule('/src/data/algorithms.js')
      const counts = { custom: 0, special: 0, fixed: 0, fields: 0 }
      for (const { slug, shortDesc, desc } of allAlgorithms) {
        const summary = (shortDesc || desc)?.trim()
        assert(summary && desc?.trim(), slug)
        assert(!/(…|\.\.\.)$/.test(summary), slug)
        const meta = demoMeta(slug)
        if (meta.canvas || ['linked-list-insert', 'tree-binary-link', 'bfs'].includes(slug))
          counts.special++
        else if (meta.form) counts.fields++
        else if (!meta.noInput && meta.parseInput) counts.custom++
        else counts.fixed++
      }
      assert.deepEqual(counts, { custom: 31, special: 20, fixed: 0, fields: 9 })
    },
  )

  await check('60 门输入能力逐项匹配，默认轨迹可重建，双语言高亮落在对应语句', async () => {
    const { allAlgorithms, matchesAlgorithm } = await vite.ssrLoadModule('/src/data/algorithms.js')
    const { demoMeta, buildSteps, demos } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { sequenceEditors } = await vite.ssrLoadModule('/src/data/algo/sequenceEditor.js')
    const { bfsCppLines, bfsPseudocode } = await vite.ssrLoadModule('/src/algorithms/bfs-code.ts')
    assert.equal(allAlgorithms.length, 60)
    assert.deepEqual(new Set(allAlgorithms.map((x) => x.slug)), new Set(Object.keys(demos)))
    for (const lesson of allAlgorithms) {
      const { slug, inputMode } = lesson
      const m = demoMeta(slug)
      const mode =
        slug === 'bfs' || ['dfs', 'network'].includes(m.canvas)
          ? '图编辑'
          : slug === 'linked-list-insert'
            ? '链表间隙'
            : m.canvas === 'binary'
              ? '层序建树'
              : ['store', 'sym', 'upper', 'band', 'sparse'].includes(m.canvas)
                ? '矩阵编辑'
                : m.form?.parse
                  ? '字段输入'
                  : m.listMode || m.operations
                    ? '操作序列'
                    : sequenceEditors[slug]?.tree
                      ? '树编辑'
                      : sequenceEditors[slug]
                        ? '数组编辑'
                        : null
      assert.ok(mode, slug)
      assert.equal(inputMode, mode, slug)
      assert.ok(matchesAlgorithm(lesson, mode), slug)
      if (sequenceEditors[slug] || m.operations || m.listMode)
        assert.deepEqual(m.parseInput(m.input).values, m.def, slug)
      const { frames, code } = buildSteps(slug, [])
      assert.ok(frames.length > 1 && frames.length < 400, slug)
      assert.deepEqual(buildSteps(slug, m.def).frames, frames, slug)
      const listings = makeCodeListings(slug, code)
      if (slug !== 'bfs') assert.ok(listings.cpp.lines.includes('using namespace std;'), slug)
      for (const [i, f] of frames.entries()) {
        const at = slug + ' #' + (i + 1)
        assert.ok(f.state?.kind && f.desc?.trim() && f.vars?.length, at)
        assert.ok(Number.isInteger(f.line) && code[f.line]?.trim(), at)
        if (slug === 'bfs')
          assert.ok(
            bfsCppLines.some((l) => l.anchor === bfsPseudocode[f.line].anchor),
            at,
          )
        for (const [lang, { lines, lineOffset }] of Object.entries(listings)) {
          assert.equal(
            lines[f.line + lineOffset],
            lang === 'cpp' ? code[f.line].replace(/\bNULL\b/g, 'nullptr') : code[f.line],
            at,
          )
        }
      }
    }
    const one = buildSteps('quick-sort', [7])
    assert.match(one.code[one.frames.at(-1).line], /n < 2/)
    const lomuto = buildSteps('quick-sort-lomuto', [1, 1])
    assert.match(lomuto.code[lomuto.frames.at(-1).line], /return;/)
  })
  await check('17、26–27、44–46 自定义输入：结构、指针、提前结束及代码落点', async () => {
    const { demos, buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const vars = (f) => Object.fromEntries(f.vars.map(({ k, v }) => [k, v]))
    const run = (slug, ...args) => {
      const { frames, code } = buildSteps(slug, args)
      assert.ok(frames.length > 1, slug)
      for (const f of frames) {
        assert.ok(code[f.line]?.trim() && f.desc && f.vars?.length, slug)
        assert.doesNotMatch(f.desc, /undefined|NaN/)
      }
      assert.match(code[frames.at(-1).line], /return/)
      return frames
    }
    const reject = (slug, ...args) => assert.throws(() => demos[slug].build(args), RangeError)
    for (const slug of ['search-unsorted', 'search-sorted', 'binary-search']) {
      for (const invalid of ['', '1,,2', '1.5', '1000', '1 2 3 4 5 6 7 8 9 10 11'])
        reject(slug, invalid, '0')
      for (const key of ['', '-1000', '2a']) reject(slug, '1', key)
      if (slug !== 'search-unsorted') reject(slug, '2 1', '1')
      for (const a of [
        [0],
        [-999, -7, -7, 0, 1, 2, 3, 4, 5, 999],
        ...(slug === 'search-unsorted' ? [[2, -7, 2]] : []),
      ])
        for (const key of [-999, -7, -1, 0, 2, 999]) {
          const frames = run(slug, a.join('，'), String(key)),
            end = frames.at(-1),
            v = vars(end)
          assert.equal(v.key, String(key))
          if (slug === 'binary-search') {
            if (a.includes(key)) assert.equal(a[Number(v.结果)], key)
            else {
              assert.equal(v.结果, '-1')
              assert.ok(end.state.low > end.state.high)
              assert.deepEqual(end.state.markers, [])
            }
            for (const f of frames.filter((f) => f.line === 4))
              assert.equal(f.state.mid, Math.floor((f.state.low + f.state.high) / 2))
          } else {
            assert.equal(Number(v.返回值), a.indexOf(key))
            const stop = a.findIndex((n) => n === key || (slug === 'search-sorted' && n > key))
            assert.equal(Number(v.比较次数), stop < 0 ? a.length : stop + 1)
            if (stop < 0) assert.deepEqual(end.state.highlight, [])
          }
        }
    }
    assert.equal(run('search-sorted', '1 3 5', '2').at(-1).line, 4)
    for (const value of ['', '()x', '(((((((((']) reject('stack-bracket', value)
    for (const [s, line, result, left] of [
      [')', 7, '不匹配', ''],
      ['([)]', 9, '不匹配', '('],
      ['((((((((', 12, '不匹配', '(((((((('],
      ['[{}]()', 12, '匹配', ''],
    ]) {
      const frames = run('stack-bracket', s),
        last = frames.at(-1)
      assert.equal(frames[0].line, 2)
      assert.equal(last.line, line)
      assert.equal(vars(last).结论, result)
      assert.equal(last.state.expression.brackets.join(''), left)
      for (const f of frames) assert.equal(vars(f).栈, f.state.expression.brackets.join('') || '空')
    }
    for (const slug of ['string-naive', 'string-kmp']) {
      for (const bad of [
        ['', 'A'],
        ['A', ''],
        ['A ', 'B'],
        ['A', '中文'],
        ['A'.repeat(13), 'A'],
        ['B', 'B'.repeat(9)],
      ])
        reject(slug, ...bad)
      for (const text of ['A', 'ABABA', 'ABABABCABAB', 'AAAAAAAAAAAA', 'a1A', 'BBBA'])
        for (const pattern of [
          'A',
          'a',
          'A1',
          'ABABC',
          'BA',
          'AAAB',
          'AAAAAAAB',
          'BABA',
          'ABABABAB',
        ]) {
          const frames = run(slug, text, pattern),
            end = vars(frames.at(-1))
          assert.equal(Number(end.返回值 ?? end.起点), text.indexOf(pattern), text + '/' + pattern)
          let count = 0
          for (const [i, f] of frames.entries()) {
            const s = f.state,
              v = vars(f)
            if (v.i === undefined) continue
            assert.equal(+v.i, s.ti)
            assert.equal(+v.j, s.pi)
            assert.ok(s.columns >= s.ti - s.pi + pattern.length)
            if (
              i > 0 &&
              i < frames.length - 1 &&
              frames[i - 1].state.pi !== -1 &&
              !(slug === 'string-kmp' && i === 1)
            )
              count++
            assert.equal(+v.比较次数, count)
            if (s.fail) {
              const { ti, pi } = s.fail
              assert.notEqual(text[ti], pattern[pi])
              assert.match(f.desc, /失配/)
              if (slug === 'string-kmp') {
                assert.equal(f.line, 16)
                assert.equal(s.ti, ti)
                assert.equal(s.pi, s.next[pi])
              } else {
                assert.equal(f.line, 6)
                assert.equal(s.ti, ti - pi + 1)
                assert.equal(s.pi, 0)
              }
            }
          }
        }
    }
  })
  await check('八门操作序列复用原输入并按指令更新结构、变量和代码', async () => {
    const { demos } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { teachingChange } = await vite.ssrLoadModule('/src/algorithms/teaching-motion.js')
    const vars = (f) => Object.fromEntries(f.vars.map((v) => [v.k, v.v]))
    function run(slug, ...tokens) {
      const d = demos[slug],
        frames = d.build(tokens)
      for (const f of frames) {
        assert.ok(d.code[f.line]?.trim() && f.desc && f.vars?.length, slug)
        assert.doesNotMatch(f.desc, /undefined|NaN/)
        const v = vars(f)
        for (const [k, field] of [
          ['rear', 'queueRear'],
          ['front', 'queueFront'],
        ])
          if (k in v && field in f.state) assert.equal(+v[k], f.state[field])
        if (v.返回值 === 'false') {
          assert.match(d.code[f.line], /return false/)
          assert.match(f.desc, /false/)
        }
      }
      return frames
    }
    const entries = Object.entries(demos).filter(([, d]) => d.operations)
    assert.equal(entries.length, 8)
    for (const [slug, d] of entries) {
      const { labels, sample } = d.operations
      const pop = labels.at(-1)
      for (const bad of [
        ['错误'],
        [pop + ' 1'],
        [labels[0] + ' 1.2'],
        [labels[0] + ' 2147483648'],
        Array(33).fill(pop),
      ])
        assert.throws(() => d.build(bad), RangeError)
      assert.equal(run(slug, ...Array(32).fill(pop)).length, 33)
      assert.deepEqual(
        run(slug, ...sample(d.def)).map((f) => f.state),
        d
          .build(d.def)
          .slice(
            0,
            ['queue-array', 'queue-circular', 'queue-deque'].includes(slug) ? -1 : undefined,
          )
          .map((f) => f.state),
      )
    }
    for (const slug of [
      'stack-link-head',
      'stack-link-no-head',
      'queue-link-head',
      'queue-link-no-head',
    ]) {
      const {
        labels: [put, get],
        limit,
      } = demos[slug].operations
      const head = !slug.includes('no-head')
      const stack = slug.startsWith('stack')
      assert.throws(() => demos[slug].build(Array(limit + 1).fill(put + ' 1')), /画布/)
      const steps = [get, put + ' 9', put + ' 9', get, put + ' -1', get, get, get, put + ' 0']
      const f = run(slug, ...steps)
      assert.equal(f.length, steps.length + 1)
      const model = []
      let id = 0
      for (const [i, op] of steps.entries()) {
        const frame = f[i + 1],
          { nodes, pointers } = frame.state
        if (op === get) {
          const old = model.shift()
          if (old) assert.equal(vars(frame)[stack ? 'x' : '出队元素'], String(old.val))
          else assert.equal(vars(frame).返回值, 'false')
        } else model[stack ? 'unshift' : 'push']({ id: ++id, val: Number(op.split(' ')[1]) })
        assert.deepEqual(
          nodes.slice(+head).map(({ id, val }) => ({ id, val })),
          model,
        )
        for (const [k, n] of nodes.entries()) assert.equal(n.next, nodes[k + 1]?.id ?? null)
        assert.equal(pointers[0]?.id, nodes[0]?.id)
        if (!stack) assert.equal(pointers.at(-1)?.id, nodes.at(-1)?.id)
        assert.equal(+vars(frame).元素个数, model.length)
      }
    }
    const stack = run(
      'stack-array',
      '出栈',
      ...Array.from({ length: 9 }, (_, i) => '入栈 ' + i),
      '出栈',
      '入栈 -1',
    )
    assert.equal(stack[10].line, 7)
    assert.deepEqual(stack[10].state.arr, [0, 1, 2, 3, 4, 5, 6, 7])
    assert.equal(vars(stack[12]).x, '7')
    assert.equal(vars(stack.at(-1)).top, '7')
    assert.equal(stack.at(-1).state.arr[7], -1)
    const puts = Array.from({ length: 8 }, (_, i) => '入队 ' + i)
    const seq = run('queue-array', ...puts, '出队', '入队 99')
    assert.match(seq.at(-1).desc, /假溢出/)
    assert.equal(seq.at(-1).state.queueRear, 8)
    const circ = run('queue-circular', ...puts, '出队', '入队 99', ...Array(7).fill('出队'), '出队')
    assert.equal(circ[8].line, 4)
    assert.equal(circ[10].state.queueRear, 0)
    assert.equal(circ[10].state.arr[7], 99)
    assert.equal(circ[17].state.queueFront, 0)
    assert.equal(vars(circ[17]).出队元素, '99')
    assert.equal(circ[18].line, 9)
    const ops = [
      '队尾出队',
      '队头出队',
      ...Array(4).fill('队头入队 3'),
      ...Array(3).fill('队尾入队 -1'),
      '队头入队 4',
      '队尾入队 5',
      '队头出队',
      ...Array(6).fill('队尾出队'),
    ]
    const frames = run('queue-deque', ...ops)
    const queue = []
    let idx = 0
    for (const op of ops) {
      const left = op.startsWith('队头'),
        push = op.includes('入队')
      const fail = push ? queue.length === 7 : queue.length === 0
      idx += push && !fail ? 2 : 1
      const frame = frames[idx],
        s = frame.state
      if (fail) assert.equal(vars(frame).返回值, 'false')
      else if (push) queue[left ? 'unshift' : 'push'](Number(op.split(' ')[1]))
      else {
        assert.equal(+vars(frame).x, queue[left ? 'shift' : 'pop']())
        const change = teachingChange('queue-deque', frames[idx - 1].state, s)
        assert.equal(change.stackQueue.leave.to, left ? 'left' : 'right')
      }
      assert.equal((s.queueRear - s.queueFront + 8) % 8, queue.length)
      assert.deepEqual(
        queue.map((_, i) => s.arr[(s.queueFront + i) % 8]),
        queue,
      )
    }
    assert.equal(idx, frames.length - 1)
  })
  await check('目录课程与演示一致，通用工作台每种可选语言均有可定位的教学片段', async () => {
    const { demos } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { allAlgorithms } = await vite.ssrLoadModule('/src/data/algorithms.js')
    assert.deepEqual(allAlgorithms.map((a) => a.slug).sort(), Object.keys(demos).sort())
    for (const [key, d] of Object.entries(demos)) {
      const listings = makeCodeListings(key, d.code)
      if (key === 'bfs') {
        assert.deepEqual(listings, {})
        continue
      }
      assert.ok(listings.cpp.lines.includes('using namespace std;'), key)
      for (const [lang, listing] of Object.entries(listings)) {
        assert.ok(['c', 'cpp'].includes(lang))
        assert.equal(listing.lines.length, d.code.length + listing.lineOffset)
        for (const frame of d.build(d.def))
          assert.ok(listing.lines[frame.line + listing.lineOffset]?.trim(), key)
      }
    }
    assert.deepEqual(
      Object.keys(makeCodeListings('linked-list-insert', demos['linked-list-insert'].code)),
      ['cpp'],
    )
  })

  await check('循环单链表、双端队列与基数排序的代码锚点和结构同步', async () => {
    const { demos } = await vite.ssrLoadModule('/src/data/algo/index.js')
    for (const [slug, demo] of Object.entries(demos)) {
      for (const frame of demo.build(demo.def))
        assert.ok(demo.code[frame.line]?.trim(), slug + ' 不应定位到空行')
    }
    for (const values of [[7], [10, 20, 30]]) {
      const d = demos['link-circular']
      const f = d.build(values)
      for (const [i, code] of [
        [3, 'while (p != pHead)'],
        [5, 's->next = pHead;'],
        [6, 'pTail->next = s;'],
        [7, 'pHead->next = first->next;'],
      ])
        assert.ok(d.code[f[i].line].includes(code))
      const tail = values.length
      assert.equal(f[5].state.nodes[tail].next, 0)
      assert.equal(f[5].state.nodes[tail + 1].next, 0)
      assert.equal(f[6].state.nodes[tail].next, tail + 1)
      assert.equal(f[6].state.pointers.find((p) => p.label === 'pTail').id, tail)
      const nodes = f[7].state.nodes
      assert.equal(nodes[0].next, 2)
      assert.equal(nodes.at(-1).next, 0)
      assert.deepEqual(
        nodes.slice(1).map((n) => n.val),
        [...values.slice(1), 'X'],
      )
    }
    for (const values of [[7], [1, 2, 3, 4, 5]]) {
      const d = demos['queue-deque']
      const f = d.build(values)
      let rear = 3,
        front = 3
      for (const [i, v] of values.entries()) {
        const write = f[1 + i * 2],
          move = f[2 + i * 2]
        assert.match(d.code[write.line], /D.data\[D.rear\]/)
        assert.equal(write.state.arr[rear], v)
        assert.equal(write.state.queueRear, rear)
        rear = (rear + 1) % 8
        assert.equal(move.state.queueRear, rear)
      }
      for (const [i, v] of [5, 1].entries()) {
        const move = f[1 + 2 * (values.length + i)],
          write = f[2 + 2 * (values.length + i)]
        front--
        assert.equal(move.state.queueFront, front)
        assert.equal(move.state.arr[front], null)
        assert.equal(write.state.arr[front], v)
        assert.match(d.code[write.line], /D.data\[D.front\]/)
      }
      assert.equal(f.at(-1).vars[1].v, String(values.length + 2))
    }
    for (const slug of [
      'insert-sort',
      'binary-insert-sort',
      'shell-sort',
      'bubble-sort',
      'select-sort',
    ]) {
      const demo = demos[slug]
      for (const values of [[5], [1, 2, 3], [3, 2, 1]]) {
        const last = demo.build(values).at(-1)
        const early = slug === 'bubble-sort' && values.length > 1 && values[0] === 1
        assert.match(
          demo.code[last.line].trim(),
          early ? /^if \(!flag\) return;/ : /^return;/,
          slug,
        )
      }
    }
    const d = demos['radix-sort']
    const f = d.build([12, 21, 1000, 12])
    assert.match(d.code[f.at(-1).line], /return;/)
    assert.deepEqual(f.at(-1).state.arr, [12, 12, 21, 1000])
    assert.ok(f.some((x) => x.desc.includes('千位')))
    assert.ok(!f[0].desc.includes('低位仍然有序'))
  })

  await check(
    'all basic sorting demos preserve valid inputs and reject inputs that would have been truncated',
    async () => {
      const { demos, demoMeta } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { categories } = await vite.ssrLoadModule('/src/data/algorithms.js')
      const eightItems = new Set(['quick-sort', 'heap-sort', 'merge-sort', 'radix-sort'])
      const sorting = categories
        .find(({ id }) => id === 'sort')
        .items.filter(({ slug }) => slug !== 'quick-sort-lomuto')
      for (const { slug } of sorting) {
        const maxItems = eightItems.has(slug) ? 8 : 10
        const { parseInput } = demoMeta(slug)
        assert.match(parseInput('').error, /至少 1 个/, slug)
        assert.match(parseInput('3,abc,5').error, /第 2 项/, slug)
        assert.match(parseInput('1,,2').error, /分隔符/, slug)
        assert.match(parseInput('3,1.2').error, /第 2 项/, slug)
        const boundary = Array.from({ length: maxItems }, (_, index) =>
          index ? maxItems - index : maxItems - 1,
        )
        assert.deepEqual(parseInput(boundary.join('，')).values, boundary, slug)
        const overflow = [...boundary, 1]
        assert.match(
          parseInput(overflow.join(',')).error,
          new RegExp(`最多支持 ${maxItems} 个`),
          slug,
        )
        assert.throws(() => demos[slug].build(overflow), /最多支持/, slug)
        const sorted = boundary.slice().sort((a, b) => a - b)
        const frames = demos[slug].build(boundary)
        assert.deepEqual(frames.at(-1).state.arr, sorted, slug)
      }
      assert.match(demoMeta('radix-sort').parseInput('1,-2').error, /非负整数/)
      assert.deepEqual(demoMeta('quick-sort').parseInput('-1,0,+2').values, [-1, 0, 2])
    },
  )

  await check(
    'integer lessons enforce their code domain in both parser and frame generation',
    async () => {
      const { demos } = await vite.ssrLoadModule('/src/data/algo/index.js')
      for (const [slug, demo] of Object.entries(demos)) {
        if (
          !demo.parseInput ||
          ['linked-list-insert', 'quick-sort-lomuto', 'radix-sort'].includes(slug)
        )
          continue
        const low = slug === 'tree-huffman' ? 0 : -2147483648
        const valid = [low, 2147483647]
        assert.deepEqual(demo.parseInput(valid.join(',')).values, valid, slug)
        assert.ok(demo.build(valid).length, slug)
        for (const n of [-2147483649, 2147483648]) {
          assert.match(demo.parseInput('1,' + n).error, /第 2 项/, slug)
          assert.throws(() => demo.build([1, n]), RangeError, slug)
        }
      }
      const huffman = demos['tree-huffman']
      assert.match(huffman.parseInput('2147483647,1').error, /权值总和/)
      assert.throws(() => huffman.build([1, 2147483647]), /权值总和/)
      const radix = demos['radix-sort']
      const large = [Number.MAX_SAFE_INTEGER, 2147483648]
      assert.deepEqual(radix.parseInput(large.join(',')).values, large)
      assert.deepEqual(radix.build(large).at(-1).state.arr, large.slice().reverse())
      assert.match(radix.parseInput('9007199254740992').error, /安全整数/)
    },
  )
  await check(
    'every editable demo validates the whole input and consumes the submitted values',
    async () => {
      const { buildSteps, demoMeta } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { allAlgorithms } = await vite.ssrLoadModule('/src/data/algorithms.js')
      for (const { slug } of allAlgorithms) {
        const meta = demoMeta(slug)
        if (meta.noInput || meta.form || meta.canvas) continue
        assert.equal(typeof meta.parseInput, 'function', slug)
        assert.deepEqual(meta.parseInput(meta.input).values, meta.def, slug)
        for (const invalid of ['', '91,错,92', '91,,92', '91,', ',92', '0x16,92', '1.5,92']) {
          assert(meta.parseInput(invalid).error, `${slug}: ${invalid}`)
        }

        const values = meta.def.map((_, index) => 91 + index)
        const { frames } = buildSteps(slug, meta.parseInput(values.join('，')).values)
        const drawn = new Set(
          frames.flatMap(({ state }) =>
            [
              ...(state.arr ?? []),
              ...(state.nodes ?? []).flatMap(({ val, keys }) => keys ?? [val]),
              ...(state.cells ?? []).flat().map(({ v }) => v),
            ].map(String),
          ),
        )
        for (const value of values) assert(drawn.has(String(value)), `${slug}: missing ${value}`)
      }

      const stack = demoMeta('stack-array')
      assert.deepEqual(stack.parseInput(' 12  0，-34  ').values, [12, 0, -34])
      assert.match(stack.parseInput('1,2,3,4,5').error, /最多支持 4 个/)
      for (const slug of ['tree-bst', 'tree-avl', 'red-black-tree', 'b-tree']) {
        assert.match(demoMeta(slug).parseInput('91,91').error, /重复/, slug)
        const { nodes } = buildSteps(slug, [91]).frames.at(-1).state
        assert.deepEqual(nodes.flatMap(({ val, keys }) => keys ?? [val]).map(String), ['91'], slug)
      }
      for (const weights of [
        [5, 29, 7, 8, 14, 23, 3, 11],
        [2, 2],
        [0, 0],
        [0, 0, 1, 1],
        [0, 2147483647],
        Array(8).fill(268435455),
      ]) {
        const frames = buildSteps('tree-huffman', weights).frames
        const n = weights.length
        const pool = weights.map((w, i) => ({ w, id: i + 1 }))
        let sum = 0
        for (let i = 0; i < n - 1; i++) {
          const [select, join, add] = frames.slice(1 + 3 * i, 4 + 3 * i)
          pool.sort((a, b) => a.w - b.w || a.id - b.id)
          const [l, r] = pool.splice(0, 2)
          assert.deepEqual(select.state.focus, [l.id, r.id])
          const parent = join.state.nodes.at(-1)
          assert.equal(parent.w, l.w + r.w)
          assert.equal(parent.left, l.id)
          assert.equal(parent.right, r.id)
          for (const { id } of [l, r]) assert.equal(join.state.nodes[id - 1].parent, parent.id)
          assert.equal(join.state.wpl, sum)
          sum += parent.w
          assert.equal(add.state.wpl, sum)
          pool.push(parent)
        }
        const { nodes, wpl } = frames.at(-1).state
        assert.equal(nodes.length, 2 * n - 1)
        assert.equal(
          nodes.at(-1).w,
          weights.reduce((a, b) => a + b),
        )
        assert.equal(nodes.at(-1).parent, 0)
        const leaves = nodes.slice(0, n)
        assert.equal(
          wpl,
          leaves.reduce((s, l) => s + l.w * l.code.length, 0),
        )
        assert.equal(wpl, sum)
        if (weights[0] === 5) assert.equal(wpl, 271)
        for (const leaf of leaves) {
          let p = nodes.at(-1)
          for (const bit of leaf.code) p = nodes[(bit === '0' ? p.left : p.right) - 1]
          assert.equal(p.id, leaf.id)
          assert.ok(!leaves.some((x) => x !== leaf && x.code.startsWith(leaf.code)))
          assert.equal(frames[3 * (n - 1) + leaf.id].state.nodes[leaf.id - 1].code, leaf.code)
        }
      }
      const huffman = buildSteps('tree-huffman', [1, 2, 3, 4]).frames
      assert.deepEqual(huffman[0].state.arr, [1, 2, 3, 4])
      assert.deepEqual(huffman.at(-1).state.arr, [10])
      assert.match(demoMeta('tree-huffman').parseInput('1').error, /至少 2 个/)
      assert.match(demoMeta('tree-huffman').parseInput('1,-2').error, /非负整数/)
      assert(demoMeta('binary-search').form)
    },
  )

  await check(
    'B-tree root splits preserve every key and the B-tree invariants after each insertion',
    async () => {
      const { buildSteps, demoMeta } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const sorted = (values) => values.slice().sort((a, b) => a - b)
      for (const input of [
        demoMeta('b-tree').def,
        [91, 92, 93, 94, 95, 96, 97, 98],
        [8, 7, 6, 5, 4, 3, 2, 1],
        [6, -1, 9, 2, 0, 5, 8, 3],
      ]) {
        for (let length = 1; length <= input.length; length += 1) {
          const inserted = input.slice(0, length)
          const { nodes, root } = buildSteps('b-tree', inserted).frames.at(-1).state
          const byId = new Map(nodes.map((node) => [node.id, node]))
          const visited = new Set()
          const leafDepths = new Set()
          function visit(id, lower, upper, depth) {
            assert(!visited.has(id), `node re-used: ${id}`)
            visited.add(id)
            const { keys, kids } = byId.get(id)
            assert(keys.length >= 1 && keys.length <= 2)
            assert(keys.every((key, index) => key > (keys[index - 1] ?? lower) && key < upper))
            if (!kids.length) {
              leafDepths.add(depth)
              return
            }
            assert.equal(kids.length, keys.length + 1)
            kids.forEach((child, index) =>
              visit(child, keys[index - 1] ?? lower, keys[index] ?? upper, depth + 1),
            )
          }
          visit(root, -Infinity, Infinity, 1)
          assert.equal(visited.size, nodes.length)
          assert.equal(leafDepths.size, 1)
          assert.deepEqual(sorted(nodes.flatMap(({ keys }) => keys)), sorted(inserted))
        }
      }
    },
  )

  await check(
    'rejected workbench input leaves the previous data and playback frame intact',
    async () => {
      const { usePlayerStore } = await vite.ssrLoadModule('/src/stores/player.js')
      const player = usePlayerStore(createPinia())
      assert(player.load('stack-array', [12, 34]))
      player.seek(2)
      const previous = player.frames
      const originalWarn = console.warn
      try {
        console.warn = () => {}
        assert.equal(player.load('stack-array', [1, 2, 3, 4, 5]), false)
      } finally {
        console.warn = originalWarn
      }
      assert.equal(player.frames, previous)
      assert.equal(player.cursor, 2)
      assert.deepEqual(player.values, [12, 34])
    },
  )

  await check(
    'array storage maps the actual value to each computed address in both layouts',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { frames, code } = buildSteps('array-store', [])
      for (const [i, j, k, address] of [
        [0, 0, 0, 1000],
        [1, 2, 6, 1024],
        [2, 3, 11, 1044],
        [1, 2, 7, 1028],
      ]) {
        const frame = frames.find((f) =>
          f.vars.some((v) => v.k === '地址' && v.v === String(address)),
        )
        assert(frame.desc.includes(String(address)))
        const { cells, linear } = frame.state
        assert.equal(cells[i][j].state, 'on')
        assert.deepEqual(
          linear.filter((v) => v.on),
          [{ i: k, v: cells[i][j].v, on: true }],
        )
        const term = k === 7 ? 'j * m + i' : 'i * n + j'
        for (const listing of Object.values(makeCodeListings('array-store', code))) {
          assert.equal(
            listing.lines[frame.line + listing.lineOffset].trim(),
            'return base + (' + term + ') * L;',
          )
        }
      }
      assert.deepEqual(
        frames[4].state.linear.map((x) => x.v),
        [0, 4, 8, 1, 5, 9, 2, 6, 10, 3, 7, 11],
      )
      frames.slice(5, 8).forEach(({ state }, i) => {
        assert.deepEqual(
          state.linear.filter((x) => x.on).map((x) => x.i),
          [0, 1, 2, 3].map((j) => 4 * i + j),
        )
      })
    },
  )

  await check(
    'stack Pop checks, decrements once and returns without erasing the backing slot',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      for (const input of [[10, 20, 30, 40], [0], [-1, -1]]) {
        const { frames, code } = buildSteps('stack-array', input)
        const [before, pop, done] = frames.slice(-3)
        assert.match(code[before.line], /if \(S.top == -1\)/)
        assert.match(code[pop.line], /x = S.data\[S.top--\]/)
        assert.equal(done.line, pop.line + 1)
        assert.match(code[done.line], /return true;/)
        assert.equal(before.state.stackTop, input.length - 1)
        assert.deepEqual(before.state.excluded, [])
        for (const { state, vars } of [pop, done]) {
          assert.deepEqual(state.arr.slice(0, input.length), input)
          assert.deepEqual(state.excluded, [input.length - 1])
          assert.equal(state.stackTop, input.length === 1 ? null : input.length - 2)
          assert.deepEqual(state.highlight, input.length === 1 ? [] : [input.length - 2])
          assert.equal(vars.find((v) => v.k === 'x').v, String(input.at(-1)))
          assert.equal(vars.find((v) => v.k === 'top').v, String(input.length - 2))
        }
      }
    },
  )

  await check('四种遍历以 visit 为输出时机，层序的队首与实际访问一致', async () => {
    const { binaryTraversal } = await vite.ssrLoadModule('/src/data/algo/tree.js')
    for (const [mode, sequence] of Object.entries({
      pre: '1245367',
      in: '4251637',
      post: '4526731',
      level: '1234567',
    })) {
      const { frames, code } = binaryTraversal(mode)
      const output = []
      for (const [i, { state, line }] of frames.entries()) {
        assert(code[line]?.trim())
        if (state.visitId != null) {
          assert.match(code[line], /visit\(/)
          assert.equal(state.active, state.visitId)
          if (mode === 'level') {
            assert.match(code[frames[i - 1].line], /front\+\+/)
            assert.equal(Number(frames[i - 2].vars[1].v.split(' → ')[0]), state.visitId)
          }
          output.push(state.visitId)
        }
        assert.deepEqual(state.visited, output)
        if (mode === 'level') {
          assert.equal(state.queue.join(' → ') || '空', frames[i].vars[1].v)
          assert(state.queue.every((id) => !output.includes(id)))
          if (state.active) assert.equal(state.level, Math.floor(Math.log2(state.active)) + 1)
        } else if (state.returned) {
          assert.equal(state.active, Math.floor(state.returned / 2))
          assert(state.visited.includes(state.returned))
        }
      }
      assert.equal(output.join(''), sequence)
    }
  })

  await check(
    'AVL snapshots preserve the BST, live root, heights and BF across all rotations',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const cases = [
        ['LL', [30, 20, 10]],
        ['RR', [10, 20, 30]],
        ['LR', [30, 10, 20]],
        ['RL', [10, 30, 20]],
        ['RR', [30, 20, 10, 50, 70, 25, 5]],
        ['LR', [50, 30, 70, 10, 20]],
      ]
      for (const [kind, input] of cases) {
        const { frames, code } = buildSteps('tree-avl', input)
        assert(frames.some((f) => f.desc.includes(kind + ' 型失衡')))
        const rotations = frames.map((f) => f.state.rotation).filter(Boolean)
        if (input.length === 3) {
          const expected = {
            LL: ['右旋'],
            RR: ['左旋'],
            LR: ['左旋', '右旋'],
            RL: ['右旋', '左旋'],
          }
          assert.deepEqual(
            rotations.map((r) => r.direction),
            expected[kind],
          )
          assert.deepEqual(
            rotations.map((r) => r.step),
            expected[kind].map((_, i) => i + 1),
          )
          assert.equal(frames.at(-1).state.root, input.indexOf(20) + 1)
        }
        let count = 0
        for (const [index, frame] of frames.entries()) {
          const { nodes, root, active, hint, rotation, adjustment } = frame.state
          if (adjustment) {
            assert.equal(adjustment.steps, adjustment.kind[0] === adjustment.kind[1] ? 1 : 2)
            if (rotation) assert.equal(adjustment.pivotId, rotation.to)
            else assert.equal(Math.abs(nodes.find((n) => n.id === active).balance), 2)
          }
          if (frame.vars.some((v) => v.k === '步骤' || v.k === '子树新根')) assert(rotation)
          if (rotation) {
            const { from, to, direction } = rotation
            const before = frames[index - 1].state.nodes
            const side = direction === '左旋' ? 'right' : 'left'
            const other = side === 'right' ? 'left' : 'right'
            assert.equal(before.find((n) => n.id === from)[side], to)
            assert.equal(nodes.find((n) => n.id === to)[other], from)
            assert.equal(
              nodes.find((n) => n.id === from)[side],
              before.find((n) => n.id === to)[other],
            )
            assert.equal(active, to)
          }
          const line = code[frame.line]
          const vars = Object.fromEntries(frame.vars.map(({ k, v }) => [k, v]))
          const map = new Map(nodes.map((n) => [n.id, n]))
          if (vars.插入) {
            assert.match(line, /return NewNode/)
            assert.equal(Number(map.get(active).val), input[count++])
          }
          if (vars.BF) assert.match(line, /UpdateHeight\(T\)/)
          if (vars.类型) assert.match(line, /return Rebalance/)
          if (vars.步骤)
            assert.match(
              line,
              frame.desc.startsWith('LR') ? /lchild = RotateRR/ : /rchild = RotateLL/,
            )
          if (vars.子树新根) {
            const starts = { LL: 'RotateLL', RR: 'RotateRR', LR: 'RotateLR', RL: 'RotateRL' }
            const type = frame.desc.slice(0, 2)
            assert(
              code
                .slice(0, frame.line)
                .findLast((s) => s.startsWith('BiTree '))
                .includes(starts[type]),
            )
            assert.match(line, /return (B|RotateLL\(T\)|RotateRR\(T\));/)
            assert.equal(map.get(active).val, vars.子树新根)
          }
          assert.equal(nodes.length, count)
          assert.equal(vars.根, map.get(root)?.val ?? '—')
          const ordered = []
          const seen = new Set()
          function visit(id) {
            if (id === null) return 0
            assert(!seen.has(id))
            seen.add(id)
            const n = map.get(id)
            const left = visit(n.left)
            ordered.push(Number(n.val))
            const right = visit(n.right)
            assert.equal(n.balance, left - right)
            assert.equal(Number(n.val), input[n.id - 1])
            assert.equal(hint.find((h) => h.id === id).text, 'BF=' + (left - right))
            if (frame === frames.at(-1)) assert(Math.abs(left - right) <= 1)
            return 1 + Math.max(left, right)
          }
          assert.equal(visit(root), Number(vars.树高))
          assert.deepEqual(
            ordered,
            input.slice(0, count).sort((a, b) => a - b),
          )
        }
        assert.equal(count, input.length)
      }
    },
  )

  await check(
    'KMP and binary search keyframes agree with the executed C and C++ statements',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      function lesson(slug, statements) {
        const { frames, code } = buildSteps(slug, [])
        const listings = makeCodeListings(slug, code)
        assert.equal(frames.length, statements.length)
        for (const { lines, lineOffset } of [listings.c, listings.cpp]) {
          frames.forEach(({ line }, i) => {
            assert(lines[line + lineOffset].includes(statements[i]), slug + ' frame ' + (i + 1))
          })
        }
        return frames
      }
      const advance = 'i++; j++;'
      const kmp = lesson('string-kmp', [
        'void GetNext',
        'int i = 0, j = 0',
        advance,
        advance,
        advance,
        advance,
        'else j = next[j]',
        advance,
        advance,
        advance,
        'return i - m;',
      ])
      assert.deepEqual(kmp[0].state.next, [-1, 0, 0, 1, 2])
      for (const index of [2, 3, 4, 5, 7, 8, 9]) {
        const { ti, pi, text, pattern } = kmp[index - 1].state
        const { state, desc } = kmp[index]
        assert.equal(text[ti], pattern[pi])
        assert.match(desc, /相等/)
        assert.deepEqual([state.ti, state.pi, state.matched.length], [ti + 1, pi + 1, pi + 1])
        assert.equal(state.nextOn, undefined)
      }
      const fallback = kmp[6].state
      assert(kmp[6].line > kmp[5].line, 'fallback belongs to Index_KMP, not GetNext')
      assert.deepEqual(fallback.fail, { ti: 4, pi: 4 })
      assert.deepEqual([fallback.ti, fallback.pi, fallback.nextOn], [4, 2, 4])
      assert.deepEqual(fallback.matched, [0, 1])
      assert.match(kmp[6].desc, /i 保持 4，j 从 4 退到 next\[4\] = 2/)
      const values = (frame) => Object.fromEntries(frame.vars.map(({ k, v }) => [k, v]))
      assert.deepEqual(values(kmp[10]), { i: '7', j: '5', 比较次数: '8', 起点: '2' })

      const { buildBinarySearch } = await vite.ssrLoadModule('/src/data/algo/search.js')
      for (const key of [0, 42, 90]) {
        const end = buildBinarySearch(key).at(-1)
        assert(end.state.low > end.state.high)
        assert.equal(end.state.excluded.length, end.state.arr.length)
        assert.deepEqual(end.state.markers, [])
        assert.equal(values(end).结果, '-1')
      }
      const mid = 'mid = (low + high) / 2'
      const search = lesson('binary-search', [
        'int low = 0',
        mid,
        'low = mid + 1',
        mid,
        'high = mid - 1',
        mid,
        'return mid;',
        'return mid;',
      ])
      for (const [index, low, high, removed] of [
        [2, 5, 9, 5],
        [4, 5, 6, 3],
      ]) {
        const { state, desc } = search[index]
        const prev = search[index - 1].state
        assert.deepEqual(prev.highlight, [Math.floor((prev.low + prev.high) / 2)])
        assert.deepEqual([state.low, state.high], [low, high])
        assert.equal(state.excluded.length - prev.excluded.length, removed)
        assert(state.excluded.includes(prev.mid))
        assert.deepEqual(state.highlight, [])
        assert(desc.includes('排除 ' + removed + ' 个元素'))
      }
      for (const frame of search.slice(6)) {
        assert.deepEqual(frame.state.highlight, [5])
        assert.equal(frame.state.arr[frame.state.mid], 41)
        assert.equal(values(frame).结果, '5')
        assert.equal(values(frame).比较次数, '3')
      }
    },
  )

  await check('18 · 括号消费、左结合、double、语法与除零', async () => {
    const { demos } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const d = demos['stack-expression']
    for (const text of [
      '',
      '10',
      '(3+4',
      '3+',
      '3/(2-2)',
      '3**2',
      '-3',
      '()',
      '3(2)',
      '2#',
      '2+3)',
      '1+2+3+4+5+6+7',
      '8/0',
      '3e2',
      '(((1+))))',
    ]) {
      assert.ok(d.form.parse([text]).error, text)
      assert.throws(() => d.build([text]), RangeError)
    }
    for (const [source, answer] of [
      ['7', 7],
      [' 2 * (3 + 4) ', 14],
      ['8/4/2', 1],
      ['1/3', 1 / 3],
      ['9-(8-3)', 4],
      ['((1+2)*3)/2', 4.5],
      ['(((2)))', 2],
      ['1-(2*4)', -7],
      ['1+2*3-4/5+6', 12.2],
    ]) {
      const frames = d.build([source])
      assert.ok(frames.length <= 36)
      for (const f of frames) {
        const s = f.state.expression
        const vars = Object.fromEntries(f.vars.map((v) => [v.k, v.v]))
        assert.equal(vars['i（下标）'], String(s.pointer))
        if ('OPTR' in vars) assert.equal(vars.OPTR, s.operators.join(' '))
        if ('OPND' in vars) assert.equal(vars.OPND, s.operands.join(' '))
        if (f.line === 13) {
          assert.equal(s.input[s.pointer - 1], ')')
          assert.match(d.code[f.line], /Pop.*i\+\+/)
        }
        if (f.line === 12) assert.match(d.code[f.line], /Operate/)
      }
      assert.deepEqual(frames.at(-1).state.expression.operands, [answer])
      assert.deepEqual(frames.at(-1).state.expression.operators, ['#'])
      assert.equal(frames.at(-1).state.expression.pointer, source.replace(/\s/g, '').length)
    }
  })
  await check('20、28、31 · 同树四种遍历、单侧队列、前驱后继与空位往返', async () => {
    const { demos } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { parseTree, serializeTree } = await vite.ssrLoadModule('/src/data/algo/treeInput.js')
    const { binaryTraversal } = await vite.ssrLoadModule('/src/data/algo/tree.js')
    for (const t of [
      '',
      '#',
      '1,,2',
      '1,1',
      '1,#,#,2',
      '1,2,3,4,5,6,7,8',
      '1,2,#,3,#,4,#,5',
      '0',
      '100',
      '1,-1',
    ])
      assert.throws(() => parseTree(t), RangeError)
    for (const [text, pre, mid, post, level] of [
      ['9', [9], [9], [9], [9]],
      ['8,#,4,2,7', [8, 4, 2, 7], [8, 2, 4, 7], [2, 7, 4, 8], [8, 4, 2, 7]],
      [
        '91,52,28,#,36,78,#,32,77',
        [91, 52, 36, 32, 77, 28, 78],
        [52, 32, 36, 77, 91, 78, 28],
        [32, 77, 36, 52, 78, 28, 91],
        [91, 52, 28, 36, 78, 32, 77],
      ],
      ['7,#,9,#,8,#,5', [7, 9, 8, 5], [7, 9, 8, 5], [5, 8, 9, 7], [7, 9, 8, 5]],
    ]) {
      const tree = parseTree(text)
      assert.equal(serializeTree(tree), text)
      for (const [mode, sequence] of Object.entries({ pre, in: mid, post, level })) {
        const { frames, code } = binaryTraversal(mode, tree)
        const visits = frames.filter((f) => f.state.visitId != null)
        assert.deepEqual(
          visits.map((f) => f.state.visitId),
          sequence,
        )
        for (const f of visits) {
          assert.match(code[f.line], /visit\(/)
          if (mode === 'level')
            assert.equal(f.state.level, tree.nodes.find((n) => n.id === f.state.active).level)
        }
      }
      const q = demos['queue-level-order']
      const queue = []
      const visited = []
      for (const f of q.build([text])) {
        const s = f.state
        if ([3, 7, 8].includes(f.line)) queue.push(s.active)
        if (f.line === 5) assert.equal(queue.shift(), s.active)
        if (f.line === 6) visited.push(s.visitId)
        assert.deepEqual(s.queue, queue)
        assert.deepEqual(s.visited, visited)
        if (f.line === 8) assert.match(q.code[f.line], /rchild/)
      }
      assert.deepEqual(visited, level)
      const threaded = demos['tree-threaded'].build([text])
      const last = threaded.at(-1).state
      assert.deepEqual(last.visited, mid)
      for (const n of last.nodes) {
        const i = mid.indexOf(n.id)
        if (!n.left) {
          assert.equal(n.ltag, 1)
          assert.equal(n.leftThread, mid[i - 1] ?? null)
        } else assert.ok(!('leftThread' in n))
        if (!n.right) {
          assert.equal(n.rtag, 1)
          assert.equal(n.thread, mid[i + 1] ?? null)
        } else assert.ok(!('thread' in n))
      }
      assert.ok(threaded[0].state.nodes.every((n) => !n.ltag && !n.rtag))
    }
  })
  await check('图输入 · 九门课独立约束、反例、远端点与教学语句', async () => {
    const { demos } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { buildDijkstra } = await vite.ssrLoadModule('/src/data/algo/graph2.js')
    const run = (key, e, ids = 'A,B,C,D', start = 'A') => {
      const d = demos[key]
      const frames = d.build([ids, e, start])
      assert.ok(frames.length && frames.length < 400)
      for (const f of frames) {
        assert.ok(d.code[f.line]?.trim(), key)
        assert.ok(f.desc && f.vars.length)
      }
      return frames
    }
    const last = (...args) => run(...args).at(-1)
    const vars = (f) => Object.fromEntries(f.vars.map((v) => [v.k, v.v]))
    const labels = (f) => f.state.labels.map((l) => l.text)
    for (const args of [
      ['graph-matrix', 'A-A'],
      ['graph-matrix', 'A-B,B-A'],
      ['prim', 'B-A:1,A-B:2'],
      ['graph-link', 'A-X:0'],
      ['dijkstra', 'A-B:-1'],
      ['dijkstra', '', 'A,B', 'Z'],
      ['critical-path', 'A-B:1,B-A:1'],
      ['critical-path', 'A-C:2,B-C:2,C-D:1'],
      ['critical-path', 'A-B:1,A-C:1,A-D:1'],
      ['critical-path', 'A-B:0', 'A,B'],
      ['bellman', 'A-B:-100'],
      ['topological', 'A-B,A-B'],
      ['floyd', '', 'A,B,C'],
      ['graph-link', 'A-B:3', 'A,A'],
      ['graph-link', 'A-B:', 'A,B'],
      [
        'floyd',
        'A-B:1,A-C:2,A-D:3,A-E:4,A-F:5,B-A:3,B-C:2,B-D:4,B-E:5,B-F:1,C-A:1,C-B:2,C-D:3',
        'A,B,C,D,E,F',
      ],
    ])
      assert.throws(() => run(...args), RangeError)
    const m = run('graph-matrix', 'D-A,B-C')
    assert.equal(m[1].state.cells.flat().filter((c) => c.state === 'on').length, 2)
    assert.equal(
      m
        .at(-1)
        .state.cells.flat()
        .filter((c) => c.v).length,
      4,
    )
    const adj = run('graph-link', 'A-B:0,C-A:-1,D-A:3')
    assert.deepEqual(adj[3].state.adj.A, ['D', 'C', 'B'])
    assert.equal(Object.values(adj[3].state.adj).flat().length, 6)
    assert.equal(vars(adj.at(-1)).返回值, 'true')
    assert.equal(vars(last('graph-link', '', 'Z')).比较次数, '0')
    const tied = 'B-C:0,A-C:0,A-B:0,D-A:-1'
    const prim = run('prim', tied, 'A,B,C,D', 'C')
    assert.deepEqual(prim.at(-1).state.visited, ['C', 'B', 'A', 'D'])
    assert.equal(vars(prim.at(-1)).总权值, '-1')
    assert.equal(vars(last('kruskal', tied)).总权值, '-1')
    assert.match(demos.prim.code[last('prim', 'A-B:1').line], /ReportDisconnected/)
    const forest = last('kruskal', 'A-B:1,D-C:0')
    assert.equal(vars(forest).分量, '2')
    assert.match(demos.kruskal.code[forest.line], /ReportForest/)
    const data = ['A,B,C,D', 'C-B:0,C-A:0,A-B:2', 'C']
    const alt = buildDijkstra([null, 'B'], data)
    assert.deepEqual(alt[1].state.tied, ['A', 'B'])
    assert.equal(alt[1].state.current, 'B')
    assert.deepEqual(labels(alt.at(-1)), ['0', '0', '0', '∞'])
    assert.match(demos.dijkstra.code[alt.at(-2).line], /break/)
    assert.match(demos.floyd.code[last('floyd', 'B-C:-1,C-B:0').line], /NegativeCycle/)
    const fw = last('floyd', 'A-B:0,B-C:-1')
    assert.deepEqual(
      fw.state.cells[0].map((c) => c.v),
      [0, 0, -1, '∞'],
    )
    assert.equal(vars(last('bellman', 'A-B:0,B-A:-1,D-C:2', 'A,B,C,D', 'D'))['dist[A]'], '∞')
    assert.match(demos.bellman.code[last('bellman', 'A-B:0,B-A:-1').line], /return false/)
    assert.equal(vars(last('topological', 'A-B,B-A,C-D')).有环, '是')
    assert.equal(vars(last('topological', 'A-B,A-C,B-D,C-D')).序列, 'A,C,B,D')
    const cp = last('critical-path', 'D-A:4,D-C:2,A-B:2,C-B:4')
    assert.equal(vars(cp).总工期, '6')
    assert.equal(cp.state.edges.filter((e) => e.state === 'hot').length, 4)
    assert.deepEqual(labels(cp), ['4/4', '6/6', '2/2', '0/0'])
  })
  await check('四点无向图全部 64 种边集 · 枚举简单路径和生成树对照', async () => {
    const { demos } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const vertices = ['A', 'B', 'C', 'D']
    const pool = [
      ['A', 'B', 0],
      ['A', 'C', 1],
      ['A', 'D', 2],
      ['B', 'C', 1],
      ['B', 'D', 3],
      ['C', 'D', 0],
    ]
    for (let mask = 0; mask < 64; mask++) {
      const edges = pool.filter((_, i) => mask & (1 << i))
      const source = vertices[mask % 4]
      const input = ['A,B,C,D', edges.map(([a, b, w]) => a + '-' + b + ':' + w).join(','), source]
      const dist = Object.fromEntries(vertices.map((v) => [v, Infinity]))
      function walk(v, path, cost) {
        dist[v] = Math.min(cost, dist[v])
        for (const [a, b, w] of edges) {
          const next = a === v ? b : b === v ? a : null
          if (next && !path.includes(next)) walk(next, [...path, next], cost + w)
        }
      }
      walk(source, [source], 0)
      const shortest = demos.dijkstra.build(input).at(-1)
      assert.deepEqual(
        shortest.state.labels.map((l) => l.text),
        vertices.map((id) => (dist[id] === Infinity ? '∞' : String(dist[id]))),
      )
      let best = Infinity
      for (let subset = 0; subset < 2 ** edges.length; subset++) {
        const picks = edges.filter((_, i) => subset & (1 << i))
        if (picks.length !== 3) continue
        const seen = new Set([source])
        for (let j = 0; j < 3; j++)
          for (const [u, v] of picks)
            if (seen.has(u) || seen.has(v)) {
              seen.add(u)
              seen.add(v)
            }
        if (seen.size === 4)
          best = Math.min(
            best,
            picks.reduce((sum, e) => sum + e[2], 0),
          )
      }
      for (const key of ['prim', 'kruskal']) {
        const end = demos[key].build(input).at(-1)
        if (best === Infinity) assert.match(end.desc, /不连通/)
        else assert.equal(end.vars.find((v) => v.k === '总权值').v, String(best))
      }
    }
  })
  await check(
    'linear programs: stable shifts, sentinel cycles, slot recycling and operation spans',
    async () => {
      const { demos, buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { listProgram } = await vite.ssrLoadModule('/src/data/algo/listActions.js')
      function verify(key, tokens, labels = tokens.slice(1)) {
        const { frames, code } = buildSteps(key, tokens)
        assert.ok(frames.length, key)
        const starts = frames.filter((f, i) => f.operation?.first === i)
        assert.deepEqual(
          starts.map((f) => f.operation.label),
          labels,
          key,
        )
        for (const [i, f] of frames.entries()) {
          assert.ok(f.desc && code[f.line]?.trim() && f.vars?.length, key + ' ' + i)
          if (f.operation) {
            const { first, last, index } = f.operation
            assert.ok(first <= i && i <= last)
            assert.equal(starts[index], frames[first])
            assert.equal(frames[last].operation.index, index)
          }
        }
        return frames
      }
      const arr = verify('array', ['初始 7,7', '插入 1 -2', '插入 4 9'])
      const moves = arr.filter((f) => f.line === 5)
      assert.deepEqual(
        moves.map((f) => f.state.arr),
        [
          [7, null, 7],
          [null, 7, 7],
        ],
      )
      assert.deepEqual(arr[0].state.elementIds, ['e0', 'e1'])
      assert.deepEqual(arr.at(-1).state.elementIds, ['new1', 'e0', 'e1', 'new2'])
      for (const [order, id] of ['new1', 'new2'].entries()) {
        const first = objectEvents(arr, { array: true, id })[0]
        assert.equal(arr[first].line, 6)
        assert.equal(arr[first].operation.index, order)
        assert.ok(arr.slice(0, first).every((f) => !f.state.elementIds.includes(id)))
      }
      assert.deepEqual(arr.at(-1).state.arr, [-2, 7, 7, 9])
      const full = verify('array', ['初始 1,2,3,4,5,6,7,8,9,10,11,12', '插入 13 0']).at(-1)
      assert.equal(full.line, 3)
      assert.equal(full.state.arr.length, 12)
      assert.equal(full.state.elementIds.length, 12)
      assert.ok(full.state.elementIds.every((id) => id.startsWith('e')))
      for (const key of [
        'link-no-head',
        'link-head-node',
        'link-double-head',
        'link-double-no-head',
        'link-circular',
        'link-circular-double',
      ]) {
        const double = key.includes('double'),
          ring = key.includes('circular')
        const head = !key.includes('no-head')
        const tokens = ring
          ? ['初始 1', '删除 1', double ? '插入 1 7' : '尾插 1 7']
          : double
            ? ['初始 1', '插入 2 7', '插入 ' + (head ? 1 : 2) + ' 9']
            : ['初始 ', '尾插 1 7', '头插 1 9']
        const frames = verify(key, tokens)
        for (const [i, f] of frames.entries()) {
          const nodes = f.state.nodes
          for (const n of nodes)
            for (const id of [n.next, n.prior])
              if (id != null) assert.ok(nodes.some((x) => x.id === id))
          if (f.operation?.last !== i) continue
          assert.equal(nodes[0]?.head === true, head)
          for (const [j, n] of nodes.entries()) {
            assert.equal(n.next, nodes[j + 1]?.id ?? (ring ? 0 : null))
            if (double) assert.equal(n.prior, nodes[j - 1]?.id ?? (ring ? nodes.at(-1).id : null))
          }
          assert.deepEqual(
            nodes.filter((n) => !n.head).map((n) => n.val),
            listProgram(key, tokens.slice(0, f.operation.index + 2)).items,
          )
        }
        if (ring) assert.equal(frames.find((f) => f.desc.includes('自环')).state.nodes.length, 1)
      }
      const stat = verify('link-static', [
        '初始 1,2,3,4,5,6,7,8,9',
        '插入 1 6',
        '删除 2',
        '插入 1 5',
      ])
      assert.match(stat[2].desc, /false/)
      for (const f of stat) {
        const { live, free } = f.state
        const slots = [...live, ...free]
        assert.equal(new Set(slots).size, slots.length)
        assert.ok(slots.every((i) => i >= 1 && i <= 9))
        assert.equal(
          slots.length +
            (f.desc.includes('暂时') ||
            f.desc.includes('指向原备用') ||
            f.desc.includes('取出槽') ||
            f.desc.includes('写入槽')
              ? 1
              : 0),
          9,
        )
      }
      assert.deepEqual(stat.at(-1).state.live, [2, 1, 3, 4, 5, 6, 7, 8, 9])
      assert.throws(() => listProgram('link-double-no-head', ['初始 2', '插入 1 3']))
      assert.throws(() => listProgram('link-static', ['初始 ', '删除 1']))
      assert.throws(() => listProgram('array', ['初始 ', '插入 1 2147483648']))
      const repeated = Array(16).fill(['插入 1 7', '删除 1']).flat()
      verify('link-circular-double', ['初始 ', ...repeated])
      assert.throws(() => listProgram('link-static', ['初始 ', ...repeated, '插入 1 7']))
      for (const [key, d] of Object.entries(demos))
        if (d.operations) {
          const [add, take] = d.operations.labels.filter((x) => !x.startsWith('队尾'))
          const tokens = [take, add + ' 3', take]
          verify(key, tokens, tokens)
        }
    },
  )
  await check(
    'sequence editor · 15 lessons, identities, rotation invariants and paired labels',
    async () => {
      const { demos, buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { sequenceEditors, splitOptions } = await vite.ssrLoadModule(
        '/src/data/algo/sequenceEditor.js',
      )
      assert.equal(Object.keys(sequenceEditors).length, 15)
      function trace(key, input) {
        const { frames, code } = buildSteps(key, input)
        assert.ok(frames.length, key)
        for (const f of frames)
          assert.ok(f.desc && code[f.line]?.trim() && f.vars?.length, key + ' ' + f.line)
        return frames
      }
      for (const [key, config] of Object.entries(sequenceEditors)) {
        const parse = demos[key].parseInput
        const max = Array.from({ length: config.max }, (_, i) => config.max - i)
        assert.ok(parse([...max, 0].join(',')).error, key)
        for (const values of [...Object.values(config.samples), max, max.slice(0, config.min)]) {
          assert.deepEqual(parse(values.join(',')).values, values, key)
          const frames = trace(key, values)
          const final = frames.at(-1).state
          const sorted = [...values].sort((a, b) => a - b)
          if (!config.tree) {
            const ids = frames[0].state.elementIds
            assert.deepEqual(final.arr, sorted, key)
            for (const { state: s } of frames) {
              assert.equal(
                new Set(s.elementIds.filter((id) => id != null)).size,
                s.elementIds.filter((id) => id != null).length,
                key,
              )
              s.elementIds.forEach((id, i) => {
                if (id != null) assert.equal(s.arr[i], values[ids.indexOf(id)], key)
              })
              if (['insert-sort', 'binary-insert-sort', 'shell-sort'].includes(key)) {
                assert.equal(s.empty.length, Number(!!s.held))
                if (s.held) assert.equal(values[s.held.id], s.held.value)
              }
            }
            if (
              [
                'insert-sort',
                'binary-insert-sort',
                'bubble-sort',
                'merge-sort',
                'radix-sort',
              ].includes(key)
            )
              assert.deepEqual(
                final.elementIds,
                [...ids].sort((a, b) => values[ids.indexOf(a)] - values[ids.indexOf(b)]),
                key,
              )
          } else if (key === 'b-tree') {
            assert.deepEqual(
              final.nodes.flatMap((n) => n.keys).sort((a, b) => a - b),
              sorted,
            )
          } else if (key !== 'tree-huffman') {
            const map = new Map(final.nodes.map((n) => [n.id, n]))
            const order = []
            const redBlack = key === 'red-black-tree'
            if (redBlack) assert.equal(map.get(final.root).tone, 'black')
            function visit(id) {
              if (id == null) return 0
              const n = map.get(id)
              const l = visit(n.left)
              order.push(Number(n.val))
              const r = visit(n.right)
              if (redBlack) {
                assert.equal(l, r)
                if (n.tone === 'red')
                  for (const child of [n.left, n.right])
                    assert.notEqual(map.get(child)?.tone, 'red')
                return l + Number(n.tone === 'black')
              }
              if (key === 'tree-avl') assert.ok(Math.abs(l - r) <= 1)
              return Math.max(l, r) + 1
            }
            visit(final.root)
            assert.deepEqual(order, sorted)
            for (const f of frames)
              for (const n of f.state.nodes) assert.equal(String(n.val), String(map.get(n.id)?.val))
          }
        }
      }
      const hit = trace('tree-bst', ['查找 3', 4, 2, 3])
      assert.match(hit.at(-1).desc, /命中 3/)
      assert.deepEqual(hit.at(-1).state.path, [1, 2, 3])
      assert.match(trace('tree-bst', ['查找 -2', 4, 2, 3]).at(-1).desc, /未找到/)
      assert.throws(() => splitOptions('tree-bst', ['查找 2147483648', 2]))
      assert.throws(() => splitOptions('tree-huffman', ['字符 aa', 1, 2]))
      const h = trace('tree-huffman', ['字符 甲乙丙丁', 0, 0, 2, 2]).at(-1).state
      const leaves = h.nodes.slice(0, 4)
      assert.equal(leaves.map((n) => n.label).join(''), '甲乙丙丁')
      assert.equal(
        h.wpl,
        leaves.reduce((sum, n) => sum + n.w * n.code.length, 0),
      )
      for (const [slug, line] of [
        ['insert-sort', 7],
        ['binary-insert-sort', 11],
        ['shell-sort', 8],
      ]) {
        const frames = trace(slug, [3, 2, 1])
        const shift = frames.find((f) => f.line === line)
        assert.match(demos[slug].code[line], /A\[j \+ .*\] = A\[j\]/)
        assert.equal(shift.state.empty[0], Number(shift.vars.find((v) => v.k === 'j').v))
        assert.ok(shift.state.held)
      }
      const large = Number.MAX_SAFE_INTEGER
      assert.deepEqual(trace('radix-sort', [large, 0, large - 1, 0]).at(-1).state.arr, [
        0,
        0,
        large - 1,
        large,
      ])
    },
  )
  await check('threading only consumes missing child links in inorder', async () => {
    const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { frames, code } = buildSteps('tree-threaded', [])
    assert.match(frames[0].desc, /7 个空指针/)
    for (const frame of frames) {
      for (const node of frame.state.nodes) {
        if (node.left) assert.ok(!('leftThread' in node))
        if (node.right) assert.ok(!('thread' in node))
      }
    }
    for (const i of [3, 5, 6]) {
      assert.match(frames[i].desc, /保留/)
      assert.match(code[frames[i].line], /p->lchild = pre/)
    }
    for (const i of [2, 4]) assert.match(code[frames[i].line], /pre->rchild = p/)
    const last = frames.at(-1).state
    assert.deepEqual(last.visited, [4, 2, 5, 1, 3, 6])
    assert.deepEqual(
      last.nodes.filter((n) => n.thread).map((n) => [n.id, n.thread]),
      [
        [4, 2],
        [5, 1],
      ],
    )
    assert.deepEqual(
      last.nodes.filter((n) => n.leftThread).map((n) => [n.id, n.leftThread]),
      [
        [3, 1],
        [5, 2],
        [6, 3],
      ],
    )
  })

  await check(
    'Dijkstra distances change by vertex and critical times agree after each reverse step',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { frames, code } = buildSteps('dijkstra', [])
      for (const [i, id, value] of [
        [4, 'E', '7'],
        [5, 'F', '5'],
      ]) {
        assert.deepEqual(
          variableChanges(frames, i).filter((v) => v.changed),
          [{ k: 'dist[' + id + ']', before: '∞', v: value, changed: true }],
        )
        assert.ok(frames[i].state.edges.some((e) => e.state === 'hot' && e.u === 'C' && e.v === id))
        assert.equal(frames[i].state.labels.find((l) => l.id === id).text, value)
        assert.match(code[frames[i].line], /dist\[v\] = candidate/)
      }
      assert.deepEqual(
        frames.at(-1).vars.map((v) => v.v),
        ['0', '6', '1', '5', '7', '5'],
      )
      const cp = buildSteps('critical-path', [])
      for (const [index, value] of ['6', '5', '2', '3', '0'].entries()) {
        const f = cp.frames[9 + index]
        const id = 'v' + (5 - index)
        assert.equal(f.state.current, id)
        assert.equal(f.state.labels.find((l) => l.id === id).text, 'vl' + value)
        assert.deepEqual(f.vars, [{ k: 'vl(' + id + ')', v: value }])
        assert.ok(f.desc.endsWith('= ' + value + '。'))
        assert.match(cp.code[f.line], /vl\[v\] = min/)
      }
      const final = cp.frames.at(-1).state
      assert.deepEqual(
        final.labels.map((l) => l.text),
        ['0/0', '3/3', '2/2', '5/5', '6/6', '8/8'],
      )
      assert.equal(final.edges.filter((e) => e.state === 'hot').length, 7)
    },
  )

  await check(
    'linear search moves forward and keeps the final comparison count on hit and early exit',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      for (const [lesson, result, value] of [
        ['search-unsorted', '3', '27'],
        ['search-sorted', '-1', '38'],
      ]) {
        const { frames, code } = buildSteps(lesson, [])
        assert.deepEqual(
          frames.slice(1, 5).map((f) => f.vars.find((v) => v.k === 'i').v),
          ['0', '1', '2', '3'],
        )
        for (const f of frames.slice(4)) {
          assert.deepEqual(f.state.highlight, [3])
          assert.equal(f.vars.find((v) => v.k === 'a[i]').v, value)
          assert.equal(f.vars.find((v) => v.k === '比较次数').v, '4')
          assert.ok(code[f.line].includes(result === '3' ? 'return i;' : 'return -1;'))
        }
        assert.equal(frames.at(-1).vars.find((v) => v.k === '返回值').v, result)
      }
    },
  )

  await check(
    'red-black comparisons follow the path and rotations publish the new tree',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { frames, code } = buildSteps('red-black-tree', [])
      assert.match(frames[14].desc, /15 < 20，向左/)
      assert.match(frames[15].desc, /15 > 10，向右/)
      for (const f of frames.slice(14, 16)) {
        assert.match(code[f.line], /key < p->key/)
        assert.equal(
          f.state.nodes.find((n) => n.id === f.state.active).val,
          f.vars.find((v) => v.k === 'p').v,
        )
      }
      for (const values of [
        [10, 20, 30],
        [30, 20, 10],
        [10, 30, 20],
        [30, 10, 20],
        [10, 20, 30, 15, 25],
      ]) {
        const trace = buildSteps('red-black-tree', values).frames
        const rotation = trace.find((f) => /Rotate(Left|Right)\(T, g\)/.test(code[f.line]))
        if (values[0] === 10) assert.match(code[rotation.line], /RotateLeft/)
        const root = rotation.state.nodes.find((n) => n.id === rotation.state.root)
        assert.equal(root.val, '20')
        assert.equal(root.tone, 'black')
        const complete = trace.filter((f) => /T.root->color/.test(code[f.line]))
        assert.equal(complete.length, values.length)
        for (const [i, { state }] of complete.entries()) {
          const nodes = new Map(state.nodes.map((n) => [n.id, n]))
          const order = []
          function height(id, redParent = false) {
            if (id === null) return 0
            const n = nodes.get(id)
            const red = n.tone === 'red'
            assert.ok(!red || !redParent)
            const left = height(n.left, red)
            order.push(Number(n.val))
            assert.equal(height(n.right, red), left)
            return left + Number(!red)
          }
          height(state.root, true)
          assert.deepEqual(
            order,
            values.slice(0, i + 1).sort((a, b) => a - b),
          )
        }
      }
    },
  )

  await check('bottom-up merge records buffer writes, stable ties and copy-back', async () => {
    const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { frames, code } = buildSteps('merge-sort', [2, 1, 2])
    assert.match(code[frames[6].line], /width \*= 2/)
    const equal = frames[9]
    assert.match(code[equal.line], /A\[i\] <= A\[j\]/)
    assert.match(equal.desc, /相等时先取左侧/)
    assert.deepEqual(
      equal.vars.map((v) => v.v),
      ['2', '2', '2', '2'],
    )
    assert.deepEqual(equal.state.buffer, [{ value: 1, origin: 1 }, { value: 2, origin: 0 }, null])
    assert.equal(frames[10].state.buffer[2].origin, 2)
    assert.match(code[frames[11].line], /A\[k\] = B\[k\]/)
    for (const vals of [[2, 1, 2], [1], [3, -2, 3, 0, -2], [5, 5, 5, 5]]) {
      const last = buildSteps('merge-sort', vals).frames.at(-1).state
      assert.deepEqual(
        last.arr,
        [...vals].sort((a, b) => a - b),
      )
      assert.deepEqual(
        last.elementIds,
        vals.map((_, i) => i).sort((i, j) => vals[i] - vals[j]),
      )
    }
  })

  const frameVars = (frame) => Object.fromEntries(frame.vars.map(({ k, v }) => [k, v]))

  await check('undirected matrix writes exactly two symmetric cells for each edge', async () => {
    const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { frames, code } = buildSteps('graph-matrix', [])
    assert.match(code[frames[0].line], /G.edge\[i\]\[j\] = 0/)
    assert.deepEqual(frameVars(frames[1]), { 已加边: '1', i: '0', j: '1' })
    for (const [index, f] of frames.slice(1, 9).entries()) {
      const { i, j } = frameVars(f)
      const cells = f.state.cells
      assert.equal(cells[i][j].state, 'on')
      assert.equal(cells[j][i].state, 'on')
      assert.equal(cells.flat().filter((c) => c.v === 1).length, 2 * (index + 1))
      cells.forEach((row, x) => row.forEach((cell, y) => assert.equal(cell.v, cells[y][x].v)))
      assert.ok(code[f.line].includes('G.edge[i][j] = G.edge[j][i] = 1;'))
    }
  })

  await check(
    'adjacency list scans A in head insertion order and fails only at the end',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { frames, code } = buildSteps('graph-link', [])
      assert.deepEqual(
        frames.slice(0, 9).map((f) => f.state.edges.length),
        [0, 1, 2, 3, 4, 5, 6, 7, 8],
      )
      assert.equal(frames[9].state.labels.find((l) => l.id === 'A').text, 'C→B')
      assert.match(code[frames[9].line], /vertices\[i\].first/)
      for (const [index, neighbor] of ['C', 'B'].entries()) {
        const f = frames[10 + index]
        assert.equal(frameVars(f).p, neighbor)
        assert.equal(frameVars(f).比较次数, String(index + 1))
        assert.ok(f.desc.includes(neighbor + ' ≠ F'))
        assert.deepEqual(
          f.state.edges.filter((e) => e.state === 'hot').map((e) => e.u + e.v),
          ['A' + neighbor],
        )
        assert.match(code[f.line], /p->adjvex == target/)
      }
      const end = frames.at(-1)
      assert.equal(frameVars(end).返回值, 'false')
      assert.equal(frameVars(end).p, '空')
      assert.equal(frameVars(end).比较次数, '2')
      assert.match(code[end.line], /return false/)
    },
  )

  await check('21–24 · 两种地址次序、压缩下标、镜像、公共常数和带外分支', async () => {
    const { demos } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { teachingChange } = await vite.ssrLoadModule('/src/algorithms/teaching-motion.js')
    const store = demos['array-store']
    for (const invalid of [
      [3, 0, 'row', 0, 4],
      [0, 4, 'column', 0, 4],
      [1, 1, 'row', -1, 4],
      [1, 1, 'row', 1000000, 1],
      [1, 1, 'row', 1, 3],
      [0, 0, 'other', 0, 4],
    ])
      assert.throws(() => store.build(invalid), RangeError)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++)
        for (const width of [1, 2, 4, 8])
          for (const mode of ['column', 'row']) {
            const base = i === 0 ? 0 : 999999
            const f = store.build([i, j, mode, base, width])
            for (const step of [1, 2]) {
              const col = (mode === 'column') === (step === 1),
                k = col ? j * 3 + i : i * 4 + j
              const frame = f[step]
              assert.equal(frame.line, col ? 9 : 5)
              assert.equal(+frameVars(frame).地址, base + width * k)
              assert.equal(frame.state.linear[k].v, 4 * i + j)
              assert.ok(frame.state.linear[k].on)
              assert.equal(
                teachingChange('array-store', f[step - 1].state, frame.state).transfers[0].index,
                k,
              )
            }
          }
    for (const [slug, type, n] of [
      ['matrix-symmetric', 'sym', 4],
      ['matrix-triangle', 'upper', 4],
      ['matrix-triangle', 'lower', 4],
      ['matrix-tridiagonal', 'band', 5],
    ]) {
      const d = demos[slug],
        tri = slug === 'matrix-triangle'
      const positions = []
      for (let i = 1; i <= n; i++)
        for (let j = 1; j <= n; j++)
          if (type === 'upper' ? i <= j : type === 'band' ? Math.abs(i - j) <= 1 : i >= j)
            positions.push([i, j])
      const data = positions.map((_, k) => (k % 3 === 0 ? -99 : k))
      if (tri) data.push(99)
      for (const bad of [
        [0, 1, type, ...data],
        [1, n + 1, type, ...data],
        [1, 1, type, ...data, 9],
        [1, 1, type, 100, ...data.slice(1)],
      ])
        assert.throws(() => d.build(bad), RangeError)
      for (let i = 1; i <= n; i++)
        for (let j = 1; j <= n; j++) {
          const [a, b] = type === 'sym' && i < j ? [j, i] : [i, j]
          let slot = positions.findIndex(([u, v]) => u === a && v === b)
          if (slot === -1 && tri) slot = 10
          const f = d.build([i, j, type, ...data]),
            step = f[1],
            s = step.state
          assert.equal(s.cells[i - 1][j - 1].state, 'on')
          assert.equal(s.cells[i - 1][j - 1].v, data[slot] ?? 0)
          assert.equal(+frameVars(step).返回值, data[slot] ?? 0)
          assert.deepEqual(
            s.linear.map((t) => t.v),
            data,
          )
          const move = teachingChange(slug, f[0].state, s)
          if (slot < 0) {
            assert.match(d.code[step.line], /return 0/)
            assert.equal(move, null)
            assert.ok(!s.linear.some((t) => t.on))
          } else {
            const k = slot + Number(!tri)
            assert.equal(+frameVars(step).k, k)
            assert.equal(s.linear[slot].on, true)
            assert.match(d.code[step.line], /return B\[/)
            assert.ok(step.desc.includes(String(data[slot])))
            assert.deepEqual(
              move.transfers.map((t) => t.index),
              type === 'sym' && i !== j ? [k, k] : [k],
            )
            if (type === 'lower') assert.equal(step.line, i >= j ? 9 : 10)
          }
        }
    }
  })
  await check('49–50 · 负键、重复、同桶、回绕和满表仅探测一圈', async () => {
    const { demos } = await vite.ssrLoadModule('/src/data/algo/index.js')
    for (const slug of ['hash-chain', 'hash-open']) {
      const d = demos[slug]
      for (const invalid of ['', '1,,2', '100', '-100', '3.1', '1e2', Array(13).fill(2).join(',')])
        assert.throws(() => d.build([invalid]), RangeError)
      for (const values of [
        [0],
        [-99, 99, 0, 0],
        [7, 15, -1, 7],
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 9, 10],
        Array.from({ length: 12 }, (_, i) => -99 + i * 7),
      ]) {
        const frames = d.build([values.join('，')])
        const last = frames.at(-1)
        const unique = [...new Set(values)]
        const chain = slug === 'hash-chain'
        const stored = chain ? unique : unique.slice(0, 8)
        assert.equal(+frameVars(last).已存, stored.length)
        assert.equal(+frameVars(last).α, Number((stored.length / (chain ? 7 : 8)).toFixed(3)))
        if (chain) {
          for (const b of last.state.buckets)
            assert.deepEqual(b.chain, stored.filter((v) => (v - b.idx) % 7 === 0).reverse())
        } else {
          assert.deepEqual(
            last.state.slots
              .map((s) => s.v)
              .filter((v) => v !== '')
              .sort(),
            [...stored].sort(),
          )
          if (values[0] === 7)
            assert.deepEqual(
              [7, 0, 1].map((i) => last.state.slots[i].v),
              [7, 15, -1],
            )
        }
        for (const [i, f] of frames.entries()) {
          const v = frameVars(f)
          if (f.line === 5)
            assert.equal(
              f.state.hi,
              Number(v.key) - Math.floor(Number(v.key) / f.state.m) * f.state.m,
            )
          if (chain && f.line === 7)
            assert.equal(f.state.buckets[f.state.hi].chain[f.state.active], Number(v['p->key']))
          if (!chain && [12, 14].includes(f.line)) {
            assert.deepEqual(f.state.slots, frames[i - 1].state.slots)
            assert.equal(v.返回值, f.line === 12 ? '-1' : '-2')
            if (f.line === 14) assert.equal(new Set(f.state.probe.map((p) => p.i)).size, 8)
          }
          if (!chain && f.line === 8) {
            assert.equal(f.state.hi, (Number(v.h) + Number(v.i)) % 8)
            assert.equal(f.state.probe.length + 1, Number(v.探测次数))
          }
        }
      }
    }
  })
  await check('25 · 三元组增量写入、坐标转置与全零及满表边界', async () => {
    const { demos, demoMeta } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { teachingChange } = await vite.ssrLoadModule('/src/algorithms/teaching-motion.js')
    const d = demos['matrix-sparse']
    assert.equal(demoMeta('matrix-sparse').canvas, 'sparse')
    for (const bad of [
      Array(19).fill(0),
      Array(21).fill(0),
      ...[1000, -1000, 1.5, NaN, '1'].map((v) => Array(20).fill(v)),
    ])
      assert.throws(() => d.build(bad), RangeError)
    for (const values of [
      d.def,
      Array(20).fill(0),
      Array(20).fill(-999),
      Array.from({ length: 20 }, (_, i) => (i === 19 ? 999 : i - 4)),
    ]) {
      const f = d.build(values)
      const a = values.flatMap((x, k) => (x ? [[Math.floor(k / 5) + 1, (k % 5) + 1, x]] : []))
      const b = a.map(([i, j, v]) => [j, i, v]).sort((x, y) => x[0] - y[0] || x[1] - y[1])
      assert.equal(f.length, 2 * a.length + 3)
      for (const [n, frame] of f.entries()) {
        const s = frame.state,
          vars = frameVars(frame)
        const list = s.sparse === 'A' ? a : b
        const count = Math.min(list.length, s.sparse === 'A' ? n : n - a.length - 1)
        assert.equal(+vars[s.sparse + '.tu'], count)
        assert.deepEqual(
          s.linear.map((t) => t.v),
          list.slice(0, count).map((t) => t.join(',')),
        )
        if (frame.line === 8 || frame.line === 14) {
          const [i, j, v] = list[count - 1]
          assert.ok(s.linear[count - 1].on)
          assert.equal(s.cells[i - 1][j - 1].state, 'on')
          assert.equal(s.cells[i - 1][j - 1].v, v)
          assert.equal(+vars.值, v)
          assert.match(
            d.code[frame.line],
            frame.line === 8 ? /A\.data\[A\.tu\+\+\]/ : /t\.j, t\.i, t\.v/,
          )
          assert.ok(frame.desc.includes('(' + [i, j, v].join(',') + ')'))
          const transfer = teachingChange('matrix-sparse', f[n - 1].state, s).transfers[0]
          assert.deepEqual([transfer.r, transfer.c, transfer.slot], [i - 1, j - 1, count - 1])
        }
      }
      assert.deepEqual(
        f
          .at(-1)
          .state.cells.flat()
          .map((c) => c.v),
        Array.from({ length: 20 }, (_, k) => values[(k % 4) * 5 + Math.floor(k / 4)]),
      )
    }
  })
  await check('35/36 · 共享图校验、邻接顺序、跨分量递归栈与回溯方向', async () => {
    const { demos, demoMeta } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { teachingChange } = await vite.ssrLoadModule('/src/algorithms/teaching-motion.js')
    const { parseGraphDraft, graphDraft } = await vite.ssrLoadModule(
      '/src/algorithms/graph-draft.ts',
    )
    const d = demos.dfs
    assert.equal(demoMeta('dfs').canvas, 'dfs')
    const nodes = 'A B C D E F G H',
      edges = 'A-B B-C C-D D-E E-F F-G G-H A-C B-D C-E D-F E-G'
    for (const [list, links, start] of [
      ['A A', '', 'A'],
      ['A', 'A-A', 'A'],
      ['A B', 'A-B B-A', 'A'],
      ['A', '', 'B'],
      ['A B', 'A-C', 'A'],
      [nodes + ' I', '', 'A'],
      [nodes, edges + ' A-H', 'A'],
    ]) {
      assert.ok(parseGraphDraft({ nodes: list, edges: links, start, order: 'asc' }).errors)
      assert.throws(() => d.build([list, links, start, 'asc', 'all']), RangeError)
    }
    for (const [list, links, start, order, scope, expected] of [
      ['A', '', 'A', 'asc', 'all', 'A'],
      ['A B C D', 'A-B A-C B-C', 'B', 'asc', 'reachable', 'BAC'],
      ['A B C D', 'A-B A-C B-C', 'B', 'desc', 'all', 'BCAD'],
      ['A B C D', 'A-B A-C B-C', 'D', 'desc', 'reachable', 'D'],
      [nodes, edges, 'A', 'asc', 'all', 'ABCDEFGH'],
    ]) {
      const g = parseGraphDraft({ nodes: list, edges: links, start, order }).input
      assert.deepEqual(parseGraphDraft(graphDraft(g)).input, g)
      const f = d.build([list, links, start, order, scope])
      assert.equal(f.at(-1).state.visited.join(''), expected)
      assert.equal(f.at(-1).state.stack.length, 0)
      assert.equal(
        frameVars(f.at(-1)).未访问,
        list
          .split(' ')
          .filter((id) => !expected.includes(id))
          .join(',') || '无',
      )
      for (const [i, step] of f.entries()) {
        const s = step.state
        assert.equal(+frameVars(step).深度, s.stack.length)
        assert.equal(s.stack.at(-1), s.current)
        assert.equal(new Set(s.visited).size, s.visited.length)
        if (step.line === 4) {
          assert.match(d.code[step.line], /!visited/)
          assert.ok(s.visited.includes(s.scanning[0]))
          assert.match(step.desc, /跳过/)
        }
        if (step.line === 11) {
          assert.match(d.code[11], /if \(all\)/)
          assert.equal(s.stack.length, 0)
        }
        if (s.back)
          assert.deepEqual(teachingChange('dfs', f[i - 1].state, s).edge, {
            from: s.back,
            to: s.current,
          })
      }
    }
  })
  await check('DFS call, entry and return always display the actual stack depth', async () => {
    const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { frames, code } = buildSteps('dfs', [])
    for (const f of frames) assert.equal(Number(frameVars(f).深度), f.state.stack.length)
    assert.deepEqual(
      frames.slice(10, 13).map((f) => f.state.stack.join('')),
      ['ABCDF', 'ABCDFE', 'ABCDF'],
    )
    assert.equal(frameVars(frames[10]).待入栈, 'E')
    assert.ok(!frames[10].state.visited.includes('E'))
    assert.equal(frames[11].state.current, 'E')
    assert.match(code[frames[10].line], /DFS\(G, w\)/)
    assert.match(code[frames[11].line], /visited\[v\] = 1/)
    assert.match(code[frames[12].line], /return;/)
    assert.deepEqual(frames.at(-1).state.stack, [])
  })

  await check('Kruskal rejects A-D without changing the total, then unions B-C', async () => {
    const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
    const { frames, code } = buildSteps('kruskal', [])
    const drop = frames[5]
    const take = frames[6]
    assert.equal(frameVars(drop).ru, frameVars(drop).rv)
    assert.notEqual(frameVars(take).ru, frameVars(take).rv)
    assert.match(code[drop.line], /if \(ru != rv\)/)
    assert.match(code[take.line], /Union\(ru, rv\)/)
    assert.ok(drop.state.edges.some((e) => e.u === 'A' && e.v === 'D' && e.state === 'drop'))
    assert.ok(take.state.edges.some((e) => e.u === 'B' && e.v === 'C' && e.state === 'tree'))
    assert.deepEqual(
      frames.slice(4, 7).map((f) => frameVars(f).总权),
      ['10', '10', '15'],
    )
    for (const f of frames.slice(1, -1)) {
      const tree = f.state.edges.filter((e) => e.state === 'tree')
      assert.equal(tree.length, Number(frameVars(f).已选))
      assert.equal(
        tree.reduce((sum, e) => sum + e.w, 0),
        Number(frameVars(f).总权),
      )
    }
  })

  await check(
    'B-tree promotes the saved median at NewRoot and keeps the original two leaves',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { frames, code } = buildSteps('b-tree', [10, 20, 30])
      assert.match(code[frames[1].line], /NewLeaf/)
      assert.match(code[frames[4].line], /InsertKey/)
      assert.equal(frameVars(frames[5]).mid, '1')
      assert.equal(frameVars(frames[5]).upKey, '20')
      const split = frames[6]
      assert.match(code[split.line], /NewRoot\(upKey, p, q\)/)
      assert.equal(frameVars(split).上移, '20')
      assert.equal(frameVars(split).树高, '2')
      const nodes = new Map(split.state.nodes.map((n) => [n.id, n]))
      const root = nodes.get(split.state.root)
      assert.deepEqual(root.keys, [20])
      assert.deepEqual(
        root.kids.map((id) => nodes.get(id).keys),
        [[10], [30]],
      )
      assert.deepEqual(frames[5].state.nodes[0].keys, [10, 20, 30])
      const nested = buildSteps('b-tree', [10, 20, 30, 40, 50, 60, 70]).frames
      assert.ok(
        nested.some((f) => f.desc.includes('上移到父节点') && code[f.line].includes('InsertChild')),
      )
    },
  )

  await check(
    'heap extraction preserves the sorted suffix and tracks the hole through each sift',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { frames, code } = buildSteps('heap-sort', [])
      const [swap, sift] = frames.slice(10, 12)
      assert.ok(code[swap.line].includes('swap(A[0], A[i])'))
      assert.equal(swap.state.arr[7], 97)
      assert.deepEqual(swap.state.sorted, [7])
      assert.ok(code[sift.line].includes('A[k] = A[i]; k = i;'))
      assert.equal(sift.state.arr[0], 76)
      assert.deepEqual(sift.state.empty, [1])
      assert.deepEqual(frameVars(sift), { 堆大小: '7', temp: '38', k: '1', 上移到: '0' })
      assert.deepEqual(sift.state.sorted, [7])
      assert.ok(code[frames[13].line].includes('A[k] = temp;'))
      assert.equal(frames[13].state.arr[3], 38)
      for (const input of [[], [1], [-3, 5, -3, 0, 5], [2, 1]]) {
        const trace = buildSteps('heap-sort', input).frames
        const sorted = [...trace[0].state.arr].sort((a, b) => a - b)
        for (const f of trace) {
          const { arr, empty, sorted: fixed, heapSize, elementIds, held, comparison } = f.state
          assert.equal(heapSize, arr.length - fixed.length)
          assert(fixed.every((i) => i >= heapSize))
          const ids = elementIds.filter((id) => id != null)
          if (held) {
            ids.push(held.id)
            assert.equal(held.value, trace[0].state.arr[held.id])
          }
          assert.deepEqual(
            ids.sort((a, b) => a - b),
            arr.map((_, i) => i),
          )
          if (comparison) {
            assert.equal(Math.floor((comparison.child - 1) / 2), comparison.parent)
            assert(comparison.child < heapSize)
            assert.equal(comparison.childValue > comparison.temp, !!held)
          }
          const live = arr.filter((_, i) => !empty.includes(i))
          if (empty.length) {
            assert.deepEqual(empty, [Number(frameVars(f).k)])
            live.push(Number(frameVars(f).temp))
          }
          assert.deepEqual(
            live.sort((a, b) => a - b),
            sorted,
          )
          for (const i of fixed) assert.equal(arr[i], sorted[i])
        }
        assert.deepEqual(trace.at(-1).state.arr, sorted)
      }
    },
  )

  await check(
    'circular doubly linked insertion and deletion preserve both traversal orders',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      function verifyRing(state, expected) {
        const nodes = new Map(state.nodes.map((n) => [n.id, n]))
        assert.equal(nodes.size, expected.length)
        for (const key of ['next', 'prior']) {
          const order = key === 'next' ? expected : [0, ...expected.slice(1).reverse()]
          let id = 0
          for (const want of order) {
            assert.equal(id, want)
            id = nodes.get(id)[key]
          }
          assert.equal(id, 0)
        }
      }
      for (let length = 1; length <= 16; length++) {
        const values = Array.from({ length }, (_, i) => (i % 3) - 1)
        const { frames, code } = buildSteps('link-circular-double', values)
        const ids = [0, ...values.map((_, i) => i + 1)]
        assert.match(code[frames[1].line], /while \(pTail->next\)/)
        assert.equal(frames[2].state.nodes[0].prior, null)
        verifyRing(frames[3].state, ids)
        const x = length + 1
        verifyRing(frames[7].state, [0, 1, x, ...ids.slice(2)])
        const bypass = new Map(frames[8].state.nodes.map((n) => [n.id, n]))
        const successor = length === 1 ? 0 : 2
        assert.equal(bypass.get(1).next, successor)
        assert.equal(bypass.get(successor).prior, x)
        assert.match(code[frames[8].line], /p->prior->next = p->next/)
        assert.match(code[frames[9].line], /p->next->prior = p->prior/)
        verifyRing(frames[9].state, ids)
        assert.deepEqual(frames[9].state.nodes, frames[3].state.nodes)
      }
    },
  )

  await check('static list partitions slots between live, free and in-transit nodes', async () => {
    const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
    for (const seed of [[7], [12, 7, 25, 18], [0, -1, 0, 2, 3, 4, 5, 6, 7]]) {
      const { frames, code } = buildSteps('link-static', seed)
      for (const f of frames) {
        const next = f.state.cells[1].map((c) => c.v)
        const occupied = new Set()
        function count(start) {
          const before = occupied.size
          for (let i = start; i !== -1; i = next[i]) {
            assert(i >= 1 && i <= 9 && !occupied.has(i), 'overlap, cycle or invalid index')
            occupied.add(i)
          }
          return occupied.size - before
        }
        const vars = frameVars(f)
        assert.equal(next[0], Number(vars['next[0]']))
        assert.equal(f.state.avail, Number(vars.avail))
        assert.equal(count(next[0]), Number(vars.表长))
        assert.equal(count(f.state.avail), Number(vars.空闲))
        const detached = [11, 12, 22, 23].includes(f.line)
        assert.equal(occupied.size, detached ? 8 : 9)
        if (detached) assert(!occupied.has(Number(vars.s)))
      }
      assert.match(code[frames[2].line], /avail = L\[s\].next/)
      const full = frames.at(-5).state
      assert.equal(full.avail, seed.length === 9 ? -1 : seed.length + 1)
      assert.deepEqual(
        full.cells[0].slice(1, seed.length + 1).map((c) => c.v),
        seed,
      )
      for (let i = 1; i <= seed.length; i++) assert.equal(full.cells[1][i].v, i === 1 ? -1 : i - 1)
      assert.match(code[frames.at(-2).line], /L\[s\].next = avail/)
      assert.match(code[frames.at(-1).line], /avail = s;/)
      assert.equal(frames.at(-1).state.avail, seed.length)
      assert.equal(frames.at(-1).state.cells[1][0].v, seed.length === 1 ? -1 : seed.length - 1)
    }
  })

  await check(
    'array queues compare every snapshot to FIFO, including full and wrap-around',
    async () => {
      const { buildSteps, demoMeta } = await vite.ssrLoadModule('/src/data/algo/index.js')
      for (const slug of ['queue-array', 'queue-circular']) {
        const circular = slug === 'queue-circular'
        assert.ok(demoMeta(slug).parseInput('1,2,3,4,5,6,7,8,9').error)
        for (let n = 1; n <= 8; n++) {
          const input = Array.from({ length: n }, (_, i) => (i % 3) - 1)
          const { frames, code } = buildSteps(slug, input)
          const fifo = []
          let writes = 0
          let reads = 0
          for (const f of frames) {
            const vars = frameVars(f)
            if ('队尾元素' in vars) {
              const value = input[writes++]
              assert.equal(Number(vars.队尾元素), value)
              assert.match(code[f.line], /Q.data\[Q.rear/)
              fifo.push(value)
            }
            if ('出队元素' in vars) {
              assert.equal(Number(vars.出队元素), fifo.shift())
              assert.match(code[f.line], /x = Q.data\[Q.front/)
              reads++
            }
            const rear = circular ? writes % 8 : writes
            assert.equal(f.state.queueFront, reads)
            assert.equal(f.state.queueRear, rear)
            assert.equal(Number(vars.front), reads)
            assert.equal(Number(vars.rear), rear)
            assert.equal(Number(vars.元素个数), fifo.length)
            assert.equal(Number(vars.可写), circular ? 7 - fifo.length : 8 - writes)
            assert.deepEqual(
              f.state.arr.filter((v) => v !== null),
              fifo,
            )
            assert.ok(f.state.note.includes('front = ' + reads + '，rear = ' + rear))
          }
          assert.equal(writes, n)
          assert.equal(reads, circular && n < 3 ? 0 : 1)
          if (circular) assert.equal(frameVars(frames.at(-1)).判满, String(n === 8))
        }
      }
    },
  )

  await check(
    'linked queues keep real head and tail pointers even for one item and duplicate values',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      for (const head of [true, false]) {
        for (const input of [[7], [7, 7], [-1, 0, -1]]) {
          const { code, frames } = buildSteps(
            head ? 'queue-link-head' : 'queue-link-no-head',
            input,
          )
          const live = head ? [0] : []
          for (const [index, f] of frames.entries()) {
            if (index === input.length + 1) live.splice(head ? 1 : 0, 1)
            else if (index) {
              live.push(index)
              assert.match(code[f.line], /Q.rear = p;/)
            }
            const { nodes, pointers } = f.state
            assert.deepEqual(
              nodes.map((n) => n.id),
              live,
            )
            assert.deepEqual(
              nodes.map((n) => n.next),
              live.map((_, j) => live[j + 1] ?? null),
            )
            assert.deepEqual(
              nodes.map((n) => n.val),
              live.map((id) => (id ? input[id - 1] : 'Ø')),
            )
            for (const [name, id] of [
              ['front', live[0]],
              ['rear', live.at(-1)],
            ]) {
              assert.equal(pointers.find((p) => p.label.includes(name))?.id, id)
              assert.equal(
                frameVars(f)[name],
                id === undefined ? 'NULL' : id === 0 ? '头结点' : '#' + id,
              )
            }
            assert.equal(Number(frameVars(f).元素个数), live.length - Number(head))
          }
        }
      }
    },
  )

  await check(
    'catalog default frames map to valid code lines and repaired anchors describe the active operation',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { allAlgorithms } = await vite.ssrLoadModule('/src/data/algorithms.js')
      for (const { slug } of allAlgorithms) {
        const { frames, code } = buildSteps(slug, [])
        assert(frames.length, slug)
        for (const { line } of frames) {
          assert(
            Number.isInteger(line) && line >= -1 && line < code.length,
            `${slug}: code line ${line} for ${code.length} rows`,
          )
        }
      }

      const corrected = [
        ['queue-link-no-head', /取走队头/, /Q\.front = p->next/],
        ['array-store', /两种映射的完整对照/, /j \* m \+ i/],
        ['tree-huffman', /哈夫曼树建成/, /合并得到哈夫曼树的根/],
        ['tree-avl', /RL 型第一步/, /rchild = RotateLL/],
        ['topological', /全部输出完/, /return count == G\.vexnum/],
        ['critical-path', /关键活动的最早和最迟/, /d == 0/],
      ]
      for (const [slug, description, statement] of corrected) {
        const { frames, code } = buildSteps(slug, [])
        const frame = frames.find(({ desc }) => description.test(desc))
        assert(frame, slug)
        const listing = makeCodeListings(slug, code).cpp
        assert.match(listing.lines[frame.line + listing.lineOffset], statement, slug)
      }

      const lr = buildSteps('tree-avl', [30, 10, 20, 25])
      const leftRotation = lr.frames.find(({ desc }) => desc.startsWith('LR 型第一步'))
      assert(leftRotation, 'expected an LR rotation')
      assert.match(lr.code[leftRotation.line], /lchild = RotateRR/)
      const queue = buildSteps('queue-link-no-head', [10])
      assert.deepEqual(queue.frames.at(-1).state.nodes, [])
      assert.deepEqual(queue.frames.at(-1).state.pointers, [])
    },
  )

  await check(
    'linked-list modes play in the shared registry and preserve slots and the C++ highlight',
    async () => {
      const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
      const { findAlgorithm } = await vite.ssrLoadModule('/src/data/algorithms.js')
      const { buildLinkedInsertTrack } = await vite.ssrLoadModule(
        '/src/algorithms/linked-list-workbench.ts',
      )
      const { usePlayerStore } = await vite.ssrLoadModule('/src/stores/player.js')
      const key = 'linked-list-insert'
      const correct = buildLinkedInsertTrack()
      const wrong = buildLinkedInsertTrack('wrong-order')
      assert(findAlgorithm('list', key))
      assert(findAlgorithm('sort', 'quick-sort-lomuto'))
      assert.deepEqual(buildSteps(key, []), correct)
      assert(buildSteps('link-no-head', []).frames.length > 0)
      assert.deepEqual(
        correct.frames[0].state.nodes.map((node) => node.slot),
        [0, 1, 3],
      )
      assert.deepEqual(
        correct.frames.at(-1).state.nodes.map(({ slot, val }) => [slot, val]),
        [
          [0, 10],
          [1, 20],
          [3, 40],
          [2, 30],
        ],
      )
      assert.equal(wrong.frames[4].state.nodes.find(({ val }) => val === 40).detached, true)
      assert.equal(wrong.frames[5].state.nodes.find(({ val }) => val === 30).next, 'n3')

      const player = usePlayerStore(createPinia())
      player.loadFrames(wrong.frames, wrong.code, key)
      player.seek(5)
      const listing = makeCodeListings(key, player.codeLines).cpp
      assert(listing.lines.includes('using namespace std;'))
      assert.match(
        listing.lines[player.currentLine + listing.lineOffset],
        /node->next = prev->next;/,
      )
      player.stepBack()
      assert.equal(player.canvasState.nodes.find(({ val }) => val === 30).next, null)
      player.loadFrames([], [], key)
    },
  )

  await check(
    'Lomuto keeps equal and negative entries distinct in the shared movement layer',
    async () => {
      const { describeFrameChange } = await vite.ssrLoadModule('/src/algorithms/frame-change.js')
      const steps = demo.build([5, -2, 5, 0, -2])
      assert.equal(steps[0].state.bars, false)
      assert.deepEqual(steps[0].state.elementIds, steps[0].state.ids)
      assert.equal(new Set(steps[0].state.elementIds).size, 5)
      assert(
        steps.some(
          (frame, index) =>
            describeFrameChange(steps[index - 1]?.state, frame.state)?.moves.length === 2,
        ),
      )
      assert.deepEqual(steps.at(-1).state.arr, [-2, -2, 0, 5, 5])
    },
  )

  await check(
    'shared workbench player cannot advance, seek or replay past either practice checkpoint',
    async () => {
      const { usePlayerStore } = await vite.ssrLoadModule('/src/stores/player.js')
      const player = usePlayerStore(createPinia())
      for (const quiz of trackQuizzes) {
        const pending = trackQuizPlayback(quiz, false)
        player.loadFrames(pending.frames, pending.code, quiz.slug)
        player.seek(pending.step)
        assert.equal(player.atEnd, true)
        player.stepForward()
        player.seek(quiz.revealAt)
        player.replayFrame()
        assert.equal(player.cursor, quiz.reach)
        assert.equal(player.frame.step, quiz.reach)
        assert.equal(player.frames.length, quiz.reach + 1)
        const result = trackQuizPlayback(quiz, true)
        player.loadFrames(result.frames, result.code, quiz.slug)
        player.seek(result.step)
        player.replayFrame()
        assert.equal(player.frame, player.frames[quiz.revealAt])
        assert.equal(player.motionRequest.replay, true)
        assert.equal(player.currentLine, quiz.frames[quiz.revealAt].line)
      }
      player.pause()
    },
  )

  await check(
    'leaving the workbench closes the drawer before returning to a practice or review',
    async () => {
      const { default: router } = await vite.ssrLoadModule('/src/router/index.js')
      const { useUiStore } = await vite.ssrLoadModule('/src/stores/ui.js')
      const ui = useUiStore(createPinia())
      const lesson = { name: 'workbench', params: { category: 'graph', slug: 'bfs' } }
      const exercise = {
        name: 'workbench',
        params: { category: 'list', slug: 'linked-list-insert' },
        query: { practice: 'linked-wrong-order-v1' },
      }
      await router.push(lesson)
      ui.sidebarOpen = true
      await router.replace({ ...lesson, query: { step: '2' } })
      assert.equal(ui.sidebarOpen, true, 'playback query changes do not close the drawer')

      const removeGuard = router.beforeEach((to) => (to.name === 'practice' ? false : undefined))
      try {
        await router.push({ name: 'practice' })
        assert.equal(router.currentRoute.value.name, 'workbench')
        assert.equal(ui.sidebarOpen, true, 'cancelled navigation keeps the current drawer')
      } finally {
        removeGuard()
      }

      await router.push({ name: 'practice' })
      assert.equal(ui.sidebarOpen, false)
      await router.push(exercise)
      assert.equal(ui.sidebarOpen, false)
      ui.sidebarOpen = true
      await router.push({ name: 'practice' })
      assert.equal(ui.sidebarOpen, false)
      await router.push({ ...exercise, query: { review: 'linked-wrong-order-v1' } })
      assert.equal(ui.sidebarOpen, false)
    },
  )

  await check(
    'home distinguishes new, paused and completed BFS sessions and shares course labels with the sidebar',
    async () => {
      const { default: router } = await vite.ssrLoadModule('/src/router/index.js')
      const { default: Sidebar } = await vite.ssrLoadModule('/src/components/AlgoSidebar.vue')
      await router.push('/')
      const render = (component) =>
        renderToString(createSSRApp(component).use(createPinia()).use(router))
      const storage = memoryStorage()
      const priorWindow = globalThis.window
      globalThis.window = { localStorage: storage, matchMedia: () => ({ matches: false }) }
      try {
        // 引导移到首页顶栏后，联合检查两个区域，避免遗漏或重复放置入口。
        const { default: Header } = await vite.ssrLoadModule('/src/components/AppHeader.vue')
        const header = await render(Header)
        const home = await render(RouterView)
        assert.match(header, /aria-label="第一次用？跟我操作"/)
        assert.equal((header + home).match(/aria-label="第一次用？跟我操作"/g)?.length, 1)
        assert(!home.includes('data-lesson="continue-guided"'))
        const sidebar = await render(Sidebar)
        for (const markup of [home, sidebar]) {
          const links = markup.match(/<a\b[^>]*>[\s\S]*?<\/a>/g)
          for (const [slug, mode] of [
            ['graph/bfs', '引导学习'],
            ['list/linked-list-insert', '引导学习'],
            ['sort/quick-sort-lomuto', '引导学习'],
            ['sort/bubble-sort', '基础演示'],
          ]) {
            assert(
              links.some(
                (link) =>
                  link.includes(`href="/algorithms/${slug}"`) &&
                  (markup === sidebar
                    ? link.includes(mode)
                    : mode === '引导学习'
                      ? link.includes('逐步讲解 · 可预测')
                      : !link.includes('基础演示')),
              ),
              slug,
            )
          }
        }

        const bfsCard = (markup) =>
          markup.match(/<a\b[^>]*data-lesson="bfs"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? ''
        const input = { ...bfsPresets[0], order: 'desc' }
        for (const step of [0, 3, 26]) {
          assert(saveProgress({ input, presetId: 'diamond', step }, storage))
          const page = await render(RouterView)
          assert(page.includes('继续学习 BFS'))
          assert(bfsCard(page).includes('学习中'))
          assert(page.includes('邻居降序'))
          assert(page.includes(`第 ${step} / 26 步`))
        }
        // 与跳到末帧对照：真实完成记录决定课程是否已看完。
        const { useRecordsStore } = await vite.ssrLoadModule('/src/stores/records.js')
        const records = useRecordsStore(createPinia())
        records.add({
          algoKey: 'bfs',
          algoName: 'BFS',
          categoryName: '图结构',
          values: '菱形图',
          seconds: 10,
        })
        const completed = await render(RouterView)
        assert(completed.includes('回看 BFS 演示'))
        assert(bfsCard(completed).includes('已看完'))
        records.clear()
        const cleared = await render(RouterView)
        assert(cleared.includes('继续学习 BFS'))
        assert(cleared.includes('第 26 / 26 步'))
        assert(bfsCard(cleared).includes('学习中'))
      } finally {
        if (priorWindow === undefined) delete globalThis.window
        else globalThis.window = priorWindow
      }
    },
  )

  await check(
    'sidebar categories and clearing records expose native, labelled controls',
    async () => {
      const { default: Sidebar } = await vite.ssrLoadModule('/src/components/AlgoSidebar.vue')
      const { default: Practice } = await vite.ssrLoadModule('/src/views/PracticeView.vue')
      const { categories } = await vite.ssrLoadModule('/src/data/algorithms.js')
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [
          { path: '/', name: 'home', component: {} },
          { path: '/practice', name: 'practice', component: {} },
          { path: '/editor', name: 'editor', component: {} },
          { path: '/algorithms/:category/:slug', name: 'workbench', component: {} },
        ],
      })
      await router.push({ name: 'workbench', params: { category: 'graph', slug: 'bfs' } })
      const render = (component) =>
        renderToString(
          createSSRApp({ render: () => h(component) })
            .use(createPinia())
            .use(router),
        )
      const side = await render(Sidebar)
      for (const { id } of categories) {
        const control = side.match(
          new RegExp('<button[^>]*aria-controls="workbench-courses-' + id + '"[^>]*>'),
        )?.[0]
        assert(control, id)
        assert.match(control, /type="button"/)
        assert.match(control, /aria-expanded="true"/)
        assert.match(side, new RegExp('<ul[^>]*id="workbench-courses-' + id + '"'))
      }

      const practice = await render(Practice)
      const dialog = practice.match(
        /<dialog[^>]*aria-labelledby="clear-records-title"[^>]*>[\s\S]*?<\/dialog>/,
      )?.[0]
      assert(dialog)
      assert.match(dialog, /aria-describedby="clear-records-description"/)
      assert.match(dialog, /<form method="dialog"/)
      assert.match(dialog, /<button type="submit" value="cancel" autofocus/)
      assert.match(dialog, /<button type="submit" value="clear"/)
      assert.match(practice, /<button[^>]+class="pv__clear"[^>]*disabled/)
    },
  )

  await check('canvas practice overlays show only the learner’s selected prediction', async () => {
    const { default: Canvas } = await vite.ssrLoadModule('/src/components/VisualCanvas.vue')
    const render = (props) => renderToString(createSSRApp({ render: () => h(Canvas, props) }))
    const [linked, quick] = trackQuizzes
    const state = linked.frames[linked.reach].state
    const source = state.pointers.find((p) => p.label === 'node').id
    const target = state.nodes.find((n) => n.val === 40).id
    assert.doesNotMatch(await render({ state }), /class="proposal"/)
    const svg = await render({
      state,
      selection: target,
      interactive: true,
      prediction: { source, target, choice: '节点 40', options: linked.linkOptions },
    })
    assert.match(svg, /class="proposal"/)
    assert.equal((svg.match(/预测 next 指向/g) ?? []).length, linked.linkOptions.length)
    assert.equal((svg.match(/aria-pressed="true"/g) ?? []).length, 1)
    const grid = await render({
      state: quick.frames[quick.reach].state,
      selection: 0,
      interactive: true,
      prediction: {},
    })
    assert.equal((grid.match(/预测基准归位到下标/g) ?? []).length, quick.options.length)
    assert.equal((grid.match(/aria-pressed="true"/g) ?? []).length, 1)
  })

  await check(
    'existing VisualCanvas renders the array frame and marker labels via SSR',
    async () => {
      const { default: Canvas } = await vite.ssrLoadModule('/src/components/VisualCanvas.vue')
      const svg = await renderToString(
        createSSRApp({
          render: () => h(Canvas, { state: frames[11].state }),
        }),
      )
      assert.match(svg, /<svg/)
      assert.match(svg, /cv__bar/)
      assert.match(svg, /cv__ptr[^>]*>pivot<\/text>/)
      assert.match(svg, /cv__barnum[^>]*>5<\/text>/)
    },
  )
} finally {
  await vite.close()
}

console.log(`Verified workbench track: ${passed} cases passed.`)
