// 播放器规则与学习进度的自测。运行：npm run verify:playback
// 用 node --experimental-strip-types 直接导入 TS；window / document / localStorage 用最小的假对象。
import assert from 'node:assert/strict'
import { effectScope, ref } from 'vue'
import { describeFrameChange } from '../src/algorithms/frame-change.js'
import { sortDemos } from '../src/data/algo/sort.js'
import { sortDemos2 } from '../src/data/algo/sort2.js'
import { runCode } from '../src/lib/jstrace/adapt.js'

// ---------- 假计时器、假 document ----------
const timers = new Map()
const scheduled = [] // 所有排过的回调，包括已经被 clearTimeout 的，用来模拟「旧回调迟到」
let timerSeq = 0
globalThis.window = {
  setTimeout(fn, ms) {
    const id = ++timerSeq
    timers.set(id, fn)
    scheduled.push({ id, fn, ms })
    return id
  },
  clearTimeout(id) {
    timers.delete(id)
  },
}
function flushTimers(limit = 1000) {
  for (let i = 0; i < limit && timers.size; i++) {
    const [id, fn] = timers.entries().next().value
    timers.delete(id)
    fn()
  }
}
function lastScheduled() {
  return scheduled.at(-1).fn
}

const docListeners = new Set()
globalThis.document = {
  hidden: false,
  addEventListener(type, fn) {
    if (type === 'visibilitychange') docListeners.add(fn)
  },
  removeEventListener(type, fn) {
    if (type === 'visibilitychange') docListeners.delete(fn)
  },
}
function setHidden(hidden) {
  globalThis.document.hidden = hidden
  for (const fn of [...docListeners]) fn()
}

const { useStepPlayback } = await import('../src/composables/useStepPlayback.ts')
const progress = await import('../src/progress/learningProgress.ts')
const { createBfsSteps } = await import('../src/algorithms/bfs.ts')
const { bfsPresets } = await import('../src/algorithms/bfs-presets.ts')
const { bfsPacing } = await import('../src/algorithms/bfs-presentation.ts')

// ---------- 小型用例框架 ----------
const results = []
async function test(name, fn) {
  try {
    await fn()
    results.push([name, true])
    console.log('  ok   ' + name)
  } catch (error) {
    results.push([name, false])
    console.log('  FAIL ' + name)
    console.log(error)
  }
}

function numbers(n) {
  return Array.from({ length: n }, (_, i) => i)
}
const pacing = () => ({ motion: 100, reading: 200 })

function setup({ count = 11, limit, hidden } = {}) {
  timers.clear()
  const steps = ref(numbers(count))
  const reduced = ref(false)
  const limitRef = ref(limit ?? null)
  const commits = []
  const scope = effectScope()
  const player = scope.run(() =>
    useStepPlayback(steps, pacing, reduced, {
      limit: limitRef,
      pauseWhenHidden: hidden ?? true,
    }),
  )
  player.onCommit((event) => commits.push(event))
  return { steps, limitRef, commits, scope, player }
}

console.log('useStepPlayback')

await test('代码实验返回语法位置、运行位置与可回放的上限帧', () => {
  const syntax = runCode('const a = 1;\nconst b = ;')
  assert.deepEqual(
    [syntax.diagnostic.kind, syntax.diagnostic.line, syntax.diagnostic.column],
    ['syntax', 2, 11],
  )
  const runtime = runCode('let a = 0;\nthrow "example";')
  assert.deepEqual([runtime.diagnostic.kind, runtime.diagnostic.line], ['runtime', 2])
  const limited = runCode('let i = 0;\nwhile (i < 1000) {\n  i++;\n}', { maxSteps: 12 })
  assert(limited.truncated && limited.limitLine === 3 && limited.frames.length > 0)
  assert.equal(runCode(' ').diagnostic.kind, 'empty')
})

await test('连点时取消前一步动画，跳步静态落位，仍可重看当前步', () => {
  const { player, scope } = setup()
  player.move(1)
  assert.equal(player.motion.value.to, 1)
  player.move(1)
  player.move(1)
  assert.equal(player.cursor.value, 3)
  assert.equal(player.motion.value, null)
  player.replay()
  assert.equal(player.cursor.value, 3)
  assert.equal(player.motion.value.to, 3)
  player.preview(5)
  assert.equal(player.cursor.value, 5)
  assert.equal(player.motion.value, null)
  scope.stop()
})

await test('交换通过元素 ID 跟踪，重复值保持各自身份', () => {
  const values = [3, 1, 3]
  const frames = sortDemos['bubble-sort'].build(values)
  const change = describeFrameChange(frames[0].state, frames[1].state)
  assert.deepEqual(change.moves, [
    { id: 1, from: 1, to: 0, value: 1 },
    { id: 0, from: 0, to: 1, value: 3 },
  ])
  assert.deepEqual(frames.at(-1).state.elementIds, [1, 0, 2])
})

await test('排序轨迹的空位和元素 ID 一致，结束时每个输入值都在', () => {
  const samples = [[3, 1, 3, -2, 0], [1, 1, 1], [9], [2, 1]]
  const demos = [sortDemos['select-sort'], sortDemos2['quick-sort'], sortDemos2['heap-sort']]
  for (const demo of demos) {
    for (const values of samples) {
      const frames = demo.build(values)
      for (const { state } of frames) {
        assert.equal(state.barMax, frames[0].state.barMax)
        const ids = state.elementIds.filter((id) => id !== null)
        assert.equal(new Set(ids).size, ids.length)
        state.elementIds.forEach((id, index) => {
          if (id === null) assert(state.empty.includes(index))
          else assert.equal(state.arr[index], values[id])
        })
      }
      assert.deepEqual(
        frames.at(-1).state.arr,
        [...values].sort((a, b) => a - b),
      )
      assert.equal(frames.at(-1).state.empty.length, 0)
    }
  }
})

await test('链表快照只报告有变化的 next 与尾指针', () => {
  const nodes = [
    { id: 0, head: true, next: null },
    { id: 1, val: 30, next: null },
  ]
  const before = { kind: 'linked', nodes, pointers: [{ id: 0, label: 'pHead / pTail' }] }
  const linked = { ...before, nodes: [{ ...nodes[0], next: 1 }, nodes[1]] }
  const movedTail = {
    ...linked,
    pointers: [
      { id: 0, label: 'pHead' },
      { id: 1, label: 'pTail' },
    ],
  }
  const edge = describeFrameChange(before, linked)
  assert.deepEqual(edge.links, [
    { id: 0, field: 'next', from: null, to: 1, detail: '头结点.next：NULL → 30' },
  ])
  assert.deepEqual(edge.pointers, [])
  const pointer = describeFrameChange(linked, movedTail)
  assert.deepEqual(pointer.links, [])
  assert.deepEqual(pointer.pointers, [{ label: 'pTail', detail: 'pTail：头结点 → 30' }])
})

await test('运行标识：播放中跳步后，旧计时器回调不会改动 cursor', () => {
  const { player, scope } = setup()
  player.toggle()
  assert.equal(player.cursor.value, 1)
  const stale = lastScheduled()
  const runBefore = player.runId.value
  player.jump(5)
  assert.notEqual(player.runId.value, runBefore)
  stale()
  assert.equal(player.cursor.value, 5)
  assert.equal(player.playing.value, false)
  assert.equal(timers.size, 0)
  scope.stop()
})

await test('运行标识：播放中停止后，旧计时器回调不会改动 cursor', () => {
  const { player, scope } = setup()
  player.toggle()
  const stale = lastScheduled()
  player.stop()
  stale()
  assert.equal(player.cursor.value, 1)
  assert.equal(player.playing.value, false)
  scope.stop()
})

await test('运行标识：快速连点播放/暂停，只有最后一次运行能推进', () => {
  const { player, scope } = setup()
  player.toggle() // 1
  const a = lastScheduled()
  player.toggle() // 暂停
  player.toggle() // 2
  const b = lastScheduled()
  a()
  assert.equal(player.cursor.value, 2)
  b()
  assert.equal(player.cursor.value, 3)
  scope.stop()
})

await test('运行标识：开始、跳步、停止、重新生成、卸载都会换标识', () => {
  const { player, steps, scope } = setup()
  const seen = new Set([player.runId.value])
  const record = () => {
    assert(!seen.has(player.runId.value), 'runId 没有变化')
    seen.add(player.runId.value)
  }
  player.toggle()
  record()
  player.jump(3)
  record()
  player.stop()
  record()
  steps.value = numbers(8)
  record()
  player.toggle()
  const stale = lastScheduled()
  scope.stop()
  record()
  const cursor = player.cursor.value
  stale()
  assert.equal(player.cursor.value, cursor)
})

await test('切后台：页面隐藏时停止播放并发 pause 落定', () => {
  const { player, commits, scope } = setup()
  player.toggle()
  const stale = lastScheduled()
  setHidden(true)
  assert.equal(player.playing.value, false)
  assert.equal(commits.at(-1).reason, 'pause')
  stale()
  assert.equal(player.cursor.value, 1)
  setHidden(false)
  assert.equal(player.playing.value, false, '回到前台不自动播放')
  scope.stop()
  assert.equal(docListeners.size, 0, '卸载后移除 visibilitychange 监听')
})

await test('检查点上限：jump、下一步、预览都过不了上限', () => {
  const { player, scope } = setup({ limit: 4 })
  assert.equal(player.reach.value, 4)
  assert.equal(player.limited.value, true)
  player.jump(9)
  assert.equal(player.cursor.value, 4)
  player.move(1)
  assert.equal(player.cursor.value, 4)
  player.preview(10)
  assert.equal(player.cursor.value, 4)
  player.jump(Number.NaN)
  assert.equal(player.cursor.value, 0)
  scope.stop()
})

await test('检查点上限：自动播放停在上限，主按钮在上限处不再前进', () => {
  const { player, commits, scope } = setup({ limit: 4 })
  player.toggle()
  flushTimers()
  assert.equal(player.cursor.value, 4)
  assert.equal(player.playing.value, false)
  assert.equal(commits.at(-1).reason, 'checkpoint')
  player.toggle()
  flushTimers()
  assert.equal(player.cursor.value, 4)
  assert.equal(player.playing.value, false)
  scope.stop()
})

await test('检查点上限：重播也过不了上限；解除后可以继续到终点', () => {
  const { player, limitRef, commits, scope } = setup({ limit: 4 })
  limitRef.value = null
  player.toggle()
  flushTimers()
  assert.equal(player.cursor.value, 10)
  assert.equal(commits.at(-1).reason, 'finish')
  limitRef.value = 4 // 上限下调：当前步被压回上限
  assert.equal(player.cursor.value, 4)
  limitRef.value = null
  player.jump(10)
  limitRef.value = 6
  assert.equal(player.cursor.value, 6)
  limitRef.value = null
  player.jump(10)
  player.toggle() // 终点：重播
  limitRef.value = 3
  flushTimers()
  assert.equal(player.cursor.value, 3)
  assert.equal(player.playing.value, false)
  limitRef.value = null
  player.move(1)
  assert.equal(player.cursor.value, 4)
  player.toggle()
  flushTimers()
  assert.equal(player.cursor.value, 10)
  scope.stop()
})

await test('恢复：步骤重新生成后 restore(k) 停在 k 且暂停（先改输入）', () => {
  const { player, steps, commits, scope } = setup()
  player.toggle()
  steps.value = numbers(20)
  player.restore(13)
  assert.equal(player.cursor.value, 13)
  assert.equal(player.playing.value, false)
  assert.equal(timers.size, 0)
  assert.equal(commits.at(-1).reason, 'restore')
  scope.stop()
})

await test('恢复：先 restore(k) 再改输入，重新生成也不会冲回第 0 步', async () => {
  const { player, steps, scope } = setup()
  player.restore(15) // 旧步骤只有 11 步，先被夹到 10
  steps.value = numbers(20)
  assert.equal(player.cursor.value, 15)
  assert.equal(player.playing.value, false)
  await Promise.resolve()
  steps.value = numbers(18) // 之后普通的换输入仍回到第 0 步
  assert.equal(player.cursor.value, 0)
  scope.stop()
})

await test('换输入：步骤重新生成回到第 0 步，发 reset 落定', () => {
  const { player, steps, commits, scope } = setup()
  player.jump(7)
  steps.value = numbers(9)
  assert.equal(player.cursor.value, 0)
  assert.equal(commits.at(-1).reason, 'reset')
  scope.stop()
})

await test('落定事件：拖动预览不发事件，松手 jump 发一次；自动播放中途不发', () => {
  const { player, commits, scope } = setup()
  player.preview(3)
  player.preview(4)
  assert.equal(commits.length, 0)
  player.jump(4)
  assert.deepEqual(
    commits.map((c) => c.reason),
    ['jump'],
  )
  player.move(1)
  assert.equal(commits.at(-1).reason, 'step')
  player.move(-1)
  player.move(-1)
  assert.equal(player.cursor.value, 3)
  commits.length = 0
  player.toggle()
  flushTimers()
  assert.deepEqual(
    commits.map((c) => c.reason),
    ['finish'],
  )
  scope.stop()
})

await test('真实 BFS 轨迹：换邻居顺序后 restore 到原步', () => {
  timers.clear()
  const input = ref({ ...bfsPresets[0], order: 'asc' })
  const steps = {
    get value() {
      return createBfsSteps(input.value)
    },
  }
  const stepsRef = ref(createBfsSteps(input.value))
  const scope = effectScope()
  const player = scope.run(() => useStepPlayback(stepsRef, bfsPacing, ref(true)))
  input.value = { ...input.value, order: 'desc' }
  stepsRef.value = steps.value
  player.restore(9)
  assert.equal(player.cursor.value, 9)
  assert.equal(player.step.value, stepsRef.value[9])
  scope.stop()
})

console.log('learningProgress')

function memoryStorage(initial) {
  const map = new Map(initial ? [[progress.PROGRESS_KEY, initial]] : [])
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value))
    },
    removeItem: (key) => {
      map.delete(key)
    },
  }
}
function validRecord(overrides = {}) {
  return {
    version: 1,
    courseId: 'graph/bfs',
    input: {
      nodes: ['S', 'A', 'B'],
      edges: [
        ['S', 'B'],
        ['S', 'A'],
      ],
      start: 'S',
      order: 'desc',
      presetId: null,
    },
    step: 4,
    updatedAt: '2026-12-04T08:00:00.000Z',
    ...overrides,
  }
}

await test('进度：没有版本号的旧 BFS 记录仍校验输入与步号', () => {
  const previous = validRecord()
  delete previous.version
  const result = progress.validateProgress(JSON.stringify(previous))
  assert.equal(result.status, 'ok')
  assert.deepEqual(result.record, validRecord())
  assert.equal(
    progress.validateProgress(JSON.stringify({ ...previous, step: 99999 })).reason,
    'step',
  )
})

await test('进度：合法记录读回原输入（含邻居顺序和边的书写顺序）与原步号', () => {
  const storage = memoryStorage()
  const input = {
    nodes: ['S', 'A', 'B'],
    edges: [
      ['S', 'B'],
      ['S', 'A'],
    ],
    start: 'S',
    order: 'desc',
  }
  assert.equal(progress.saveProgress({ input, presetId: null, step: 4 }, storage), true)
  const saved = JSON.parse(storage.map.get('tuzhan.progress.v1'))
  assert.equal(saved.version, 1)
  assert.equal(saved.courseId, 'graph/bfs')
  assert.equal(typeof saved.updatedAt, 'string')
  const result = progress.loadProgress(storage)
  assert.equal(result.status, 'ok')
  assert.deepEqual(result.input, input)
  assert.equal(result.record.step, 4)
  assert.equal(result.total, createBfsSteps(input).length - 1)
})

await test('进度：预设记录保留 presetId；内容和预设不符时降为自定义', () => {
  const preset = bfsPresets[2]
  const storage = memoryStorage()
  progress.saveProgress(
    { input: { ...preset, order: 'asc' }, presetId: preset.id, step: 0 },
    storage,
  )
  assert.equal(progress.loadProgress(storage).record.input.presetId, 'transfer')
  const mismatch = memoryStorage(
    JSON.stringify(validRecord({ input: { ...validRecord().input, presetId: 'diamond' } })),
  )
  const result = progress.loadProgress(mismatch)
  assert.equal(result.status, 'ok')
  assert.equal(result.record.input.presetId, null)
})

for (const [name, raw, reason] of [
  ['无效时间戳', JSON.stringify(validRecord({ updatedAt: 'invalid' })), 'shape'],
  ['版本不对', JSON.stringify(validRecord({ version: 2 })), 'version'],
  ['JSON 损坏', '{"version":1,', 'json'],
  ['形状不对（step 是字符串）', JSON.stringify(validRecord({ step: '4' })), 'shape'],
  [
    '形状不对（边不是二元组）',
    JSON.stringify(validRecord({ input: { ...validRecord().input, edges: [['S']] } })),
    'shape',
  ],
  ['形状不对（顶层是数组）', '[]', 'shape'],
  ['课程 ID 不认识', JSON.stringify(validRecord({ courseId: 'graph/dfs' })), 'course'],
  ['步号越界（大于 last）', JSON.stringify(validRecord({ step: 999 })), 'step'],
  ['步号越界（负数）', JSON.stringify(validRecord({ step: -1 })), 'step'],
  [
    '输入非法（边引用不存在的节点）',
    JSON.stringify(validRecord({ input: { ...validRecord().input, edges: [['S', 'Z']] } })),
    'input',
  ],
  [
    '输入非法（节点名含空格）',
    JSON.stringify(
      validRecord({ input: { ...validRecord().input, nodes: ['S', 'A B'], edges: [] } }),
    ),
    'input',
  ],
]) {
  await test(`进度：${name} → 回到默认示例并清掉坏记录`, () => {
    const storage = memoryStorage(raw)
    const result = progress.loadProgress(storage)
    assert.deepEqual(result, { status: 'invalid', reason })
    assert.equal(storage.map.has(progress.PROGRESS_KEY), false)
  })
}

await test('进度：没有记录时返回 empty', () => {
  assert.deepEqual(progress.loadProgress(memoryStorage()), { status: 'empty' })
})

await test('进度：localStorage 每个方法都抛异常时不报错', () => {
  const boom = () => {
    throw new Error('SecurityError')
  }
  const storage = { getItem: boom, setItem: boom, removeItem: boom }
  assert.deepEqual(progress.loadProgress(storage), { status: 'empty' })
  assert.equal(
    progress.saveProgress(
      { input: { ...bfsPresets[0], order: 'asc' }, presetId: 'diamond', step: 1 },
      storage,
    ),
    false,
  )
  assert.equal(progress.clearProgress(storage), false)
  assert.equal(progress.readContinueLearning(storage), null)
})

await test('进度：访问 window.localStorage 本身抛异常时 defaultStorage() 返回 null', () => {
  const original = globalThis.window
  globalThis.window = Object.defineProperty({}, 'localStorage', {
    get() {
      throw new Error('SecurityError')
    },
  })
  try {
    assert.equal(progress.defaultStorage(), null)
    assert.deepEqual(progress.loadProgress(), { status: 'empty' })
    assert.equal(
      progress.saveProgress({ input: { ...bfsPresets[0], order: 'asc' }, presetId: null, step: 0 }),
      false,
    )
  } finally {
    globalThis.window = original
  }
})

await test('继续学习：返回课程名和「第 x / N 步」；只读，不删坏记录', () => {
  const storage = memoryStorage()
  progress.saveProgress(
    { input: { ...bfsPresets[0], order: 'asc' }, presetId: 'diamond', step: 5 },
    storage,
  )
  const info = progress.readContinueLearning(storage)
  const total = createBfsSteps({ ...bfsPresets[0], order: 'asc' }).length - 1
  assert.equal(info.title, '广度优先搜索 BFS')
  assert.equal(info.stepLabel, `第 5 / ${total} 步`)
  assert.equal(info.inputLabel, '菱形图')
  assert.equal(info.path, '/algorithms/graph/bfs')
  assert.equal(info.finished, false)
  assert.equal(progress.readContinueLearning(memoryStorage()), null)
  const broken = memoryStorage('not json')
  assert.equal(progress.readContinueLearning(broken), null)
  assert.equal(broken.map.has(progress.PROGRESS_KEY), true)
})

const failed = results.filter(([, ok]) => !ok)
console.log(`\n${results.length - failed.length} / ${results.length} passed`)
if (failed.length) process.exit(1)
