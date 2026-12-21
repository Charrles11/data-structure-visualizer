import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createBfsSteps, parseBfsInput } from '../src/algorithms/bfs.ts'
import { bfsPresets } from '../src/algorithms/bfs-presets.ts'
import { createBfsPracticeScenarios } from '../src/algorithms/bfs-teaching.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const sourcePath = 'examples/bfs.cpp'
const cppSource = readFileSync(join(root, sourcePath), 'utf8')
const anchors = new Set(
  Array.from(cppSource.matchAll(/\/\/ @(bfs\.\w+)\r?$/gm), (match) => match[1]),
)
assert.match(
  cppSource,
  /^using namespace std;\r?$/m,
  'C++ demonstrations must declare using namespace std;',
)
const compiler = process.env.CXX || 'g++'
const single = { id: 'single', nodes: ['A'], edges: [], start: 'A' }
const custom = parseBfsInput(
  {
    nodes: 'N2，A a A_1 N03 N4 Node05 Z',
    edges: 'N2-A N2-a，N2-A_1 A-N03 a-N03 A_1-N4 N03-N4 N03-Node05 N4-Node05 Node05-Z a-Z Z-A_1',
    start: ' N2 ',
  },
  'asc',
)
assert('input' in custom, 'The maximum-size custom graph must pass input validation')
assert.equal(custom.input.nodes.length, 8)
assert.equal(custom.input.edges.length, 12)
const cases = [...bfsPresets, single, { ...custom.input, id: 'custom-limits' }]

function serializeTrace(input, steps) {
  const last = steps.at(-1).snapshot
  return [
    ...steps.map(({ action, snapshot }) =>
      [action.kind, action.node ?? '', action.from ?? '', snapshot.queue.join(',')].join('|'),
    ),
    'node|distance|parent',
    ...input.nodes.map((node) =>
      [node, last.distance.get(node) ?? 'unreachable', last.parent.get(node) ?? '-'].join('|'),
    ),
  ]
}

function verifyEvents(input, steps) {
  assert.equal(steps[0].action.kind, 'init')
  assert.equal(steps.at(-1).action.kind, 'finish')
  const seen = new Set()
  let lastDistance = 0

  for (const [index, { action, snapshot, codeAnchors }] of steps.entries()) {
    const previous = steps[index - 1]?.snapshot
    const previousQueue = previous?.queue ?? []

    assert.deepEqual(codeAnchors, ['bfs.' + action.kind], 'A step must highlight its own action')
    assert(anchors.has(codeAnchors[0]), 'Missing C++17 anchor ' + codeAnchors[0])

    if (action.kind === 'enqueue' || action.kind === 'discover') {
      assert(!seen.has(action.node), 'Node entered the queue twice: ' + action.node)
      assert.deepEqual(snapshot.queue, [...previousQueue, action.node])
      seen.add(action.node)

      if (action.kind === 'discover') {
        assert.equal(snapshot.parent.get(action.node), action.from)
        assert.equal(snapshot.distance.get(action.node), previous.distance.get(action.from) + 1)
      } else {
        assert.equal(action.node, input.start)
        assert.equal(snapshot.parent.get(action.node), null)
        assert.equal(snapshot.distance.get(action.node), 0)
      }
    } else if (action.kind === 'dequeue') {
      assert.equal(action.node, previousQueue[0], 'Dequeue must take the queue head')
      assert.deepEqual(snapshot.queue, previousQueue.slice(1))
      const distance = snapshot.distance.get(action.node)
      assert(distance >= lastDistance, 'BFS must process layers in order')
      lastDistance = distance
    } else {
      assert.deepEqual(snapshot.queue, previousQueue, 'This action must leave the queue unchanged')
    }

    assert.equal(snapshot.distance.size, seen.size)
    assert.equal(snapshot.parent.size, seen.size)
  }

  const last = steps.at(-1).snapshot
  assert.deepEqual(last.queue, [])
  assert.equal(last.processed.length, seen.size)
}

function verifyLessonExamples() {
  const diamond = bfsPresets[0]
  const asc = createBfsSteps({ ...diamond, order: 'asc' }).at(-1).snapshot
  const desc = createBfsSteps({ ...diamond, order: 'desc' }).at(-1).snapshot
  assert.deepEqual(asc.processed, ['A', 'B', 'C', 'D'])
  assert.deepEqual(desc.processed, ['A', 'C', 'B', 'D'])
  assert.equal(asc.parent.get('D'), 'B')
  assert.equal(desc.parent.get('D'), 'C')
  assert.deepEqual(
    asc.distance,
    new Map([
      ['A', 0],
      ['B', 1],
      ['C', 1],
      ['D', 2],
    ]),
  )
  assert.deepEqual(asc.distance, desc.distance)

  const disconnected = createBfsSteps({ ...bfsPresets[1], order: 'asc' }).at(-1).snapshot
  assert.deepEqual(disconnected.processed, ['A', 'B', 'C'])
  assert(!disconnected.distance.has('D') && !disconnected.distance.has('E'))

  const { guided, transfer } = createBfsPracticeScenarios()
  assert.deepEqual(guided.options, ['B', 'C'])
  assert.equal(guided.answer, 'B')
  assert.equal(guided.revealAt, guided.checkpoint + 1)
  assert.deepEqual(transfer.initial.queue, ['P', 'X'])
  assert.deepEqual(
    transfer.prompts.map((prompt) => prompt.queue),
    [['P', 'X'], ['X']],
  )
}

const temp = mkdtempSync(join(tmpdir(), 'visualizer-bfs-'))
const executable = join(temp, process.platform === 'win32' ? 'bfs.exe' : 'bfs')
try {
  execFileSync(compiler, ['-std=c++17', '-O2', '-Wall', '-Wextra', sourcePath, '-o', executable], {
    cwd: root,
    stdio: 'inherit',
  })
  verifyLessonExamples()

  for (const sample of cases) {
    for (const order of ['asc', 'desc']) {
      const input = { ...sample, order }
      const steps = createBfsSteps(input)
      const args = [
        order,
        input.start,
        ...input.nodes,
        '--',
        ...input.edges.map((edge) => edge.join('-')),
      ]
      const actual = execFileSync(executable, args, { encoding: 'utf8' }).trimEnd().split(/\r?\n/)
      verifyEvents(input, steps)
      assert.deepEqual(actual, serializeTrace(input, steps), sample.id + ' ' + order)
      console.log(sample.id + ' ' + order + ': ' + steps.length + ' steps matched')
    }
  }

  const invalidDrafts = [
    [{ nodes: 'A B', edges: 'A-Z', start: 'A' }, 'edges'],
    [{ nodes: 'A B', edges: 'A-B B-A', start: 'A' }, 'edges'],
    [{ nodes: 'A', edges: 'A-A', start: 'A' }, 'edges'],
    [{ nodes: 'A B', edges: 'A-B-C', start: 'A' }, 'edges'],
    [{ nodes: 'A B', edges: 'A-B', start: 'Z' }, 'start'],
    [{ nodes: 'A A', edges: '', start: 'A' }, 'nodes'],
    [{ nodes: '', edges: '', start: 'A' }, 'nodes'],
    [{ nodes: 'A 1B', edges: '', start: 'A' }, 'nodes'],
    [{ nodes: 'A LongABC', edges: '', start: 'A' }, 'nodes'],
    [{ nodes: 'A B C D E F G H I', edges: '', start: 'A' }, 'nodes'],
    [
      {
        nodes: custom.input.nodes.join(' '),
        edges: [...custom.input.edges.map((edge) => edge.join('-')), 'A-Z'].join(' '),
        start: custom.input.start,
      },
      'edges',
    ],
  ]

  for (const [draft, field] of invalidDrafts) {
    const result = parseBfsInput(draft, 'asc')
    assert(result.errors?.[field], 'Expected an error on ' + field + ': ' + JSON.stringify(draft))
    const args = [
      'asc',
      draft.start,
      ...draft.nodes.split(' ').filter(Boolean),
      '--',
      ...draft.edges.split(' ').filter(Boolean),
    ]
    assert.throws(() => execFileSync(executable, args, { stdio: 'pipe' }), { status: 1 })
  }

  console.log('Verified BFS code anchors, exercise checkpoints, and invalid graph input.')
} finally {
  if (existsSync(executable)) unlinkSync(executable)
  rmdirSync(temp)
}
