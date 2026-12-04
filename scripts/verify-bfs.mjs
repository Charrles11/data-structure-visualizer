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
const anchors = new Set(Array.from(cppSource.matchAll(/\/\/ @(bfs\.\w+)\r?$/gm), (match) => match[1]))
const compiler = process.env.CXX || 'g++'
const single = { id: 'single', nodes: ['A'], edges: [], start: 'A' }
const cases = [...bfsPresets, single]

function serializeTrace(input, steps) {
  const last = steps.at(-1).snapshot
  return [
    ...steps.map(({ action, snapshot }) =>
      [action.kind, action.node ?? '', action.from ?? '', snapshot.queue.join(',')].join('|')),
    'node|distance|parent',
    ...input.nodes.map((node) => [
      node,
      last.distance.get(node) ?? 'unreachable',
      last.parent.get(node) ?? '-',
    ].join('|')),
  ]
}

function verifyEvents(input, steps) {
  const reached = new Set()
  for (const [index, step] of steps.entries()) {
    const { action, snapshot, codeAnchors } = step
    for (const anchor of codeAnchors) assert(anchors.has(anchor), 'Missing C++17 anchor ' + anchor)
    if (action.kind === 'enqueue' || action.kind === 'discover') {
      assert(!reached.has(action.node), 'Node entered the queue twice: ' + action.node)
      assert.equal(snapshot.queue.at(-1), action.node, 'New node belongs at queue tail')
      reached.add(action.node)
    } else if (action.kind === 'dequeue') {
      assert.equal(action.node, steps[index - 1].snapshot.queue[0], 'Dequeue must take the queue head')
    }
    assert.equal(snapshot.distance.size, reached.size)
  }
  assert.deepEqual(steps[0].snapshot.queue, [])
  assert.equal(steps[0].snapshot.distance.size, 0)
  assert.deepEqual(steps.at(-1).snapshot.queue, [])
  assert.equal(steps.at(-1).snapshot.processed.length, reached.size)
  assert.equal(steps.at(-1).snapshot.distance.get(input.start), 0)
}

function verifyLessonExamples() {
  const diamond = bfsPresets[0]
  const asc = createBfsSteps({ ...diamond, order: 'asc' }).at(-1).snapshot
  const desc = createBfsSteps({ ...diamond, order: 'desc' }).at(-1).snapshot
  assert.deepEqual(asc.processed, ['A', 'B', 'C', 'D'])
  assert.deepEqual(desc.processed, ['A', 'C', 'B', 'D'])
  assert.equal(asc.parent.get('D'), 'B')
  assert.equal(desc.parent.get('D'), 'C')
  assert.deepEqual(asc.distance, new Map([['A', 0], ['B', 1], ['C', 1], ['D', 2]]))
  assert.deepEqual(asc.distance, desc.distance)

  const disconnected = createBfsSteps({ ...bfsPresets[1], order: 'asc' }).at(-1).snapshot
  assert.deepEqual(disconnected.processed, ['A', 'B', 'C'])
  assert(!disconnected.distance.has('D') && !disconnected.distance.has('E'))

  const { guided, transfer } = createBfsPracticeScenarios()
  assert.deepEqual(guided.options, ['B', 'C'])
  assert.equal(guided.answer, 'B')
  assert.deepEqual(transfer.initial.queue, ['P', 'X'])
  assert.deepEqual(transfer.prompts.map((prompt) => prompt.queue), [['P', 'X'], ['X']])
}

const temp = mkdtempSync(join(tmpdir(), 'visualizer-bfs-'))
const executable = join(temp, process.platform === 'win32' ? 'bfs.exe' : 'bfs')
try {
  execFileSync(compiler, ['-std=c++17', '-O2', '-Wall', '-Wextra', sourcePath, '-o', executable], { cwd: root, stdio: 'inherit' })
  verifyLessonExamples()

  for (const sample of cases) {
    for (const order of ['asc', 'desc']) {
      const input = { ...sample, order }
      const steps = createBfsSteps(input)
      const args = [order, input.start, ...input.nodes, '--', ...input.edges.map((edge) => edge.join('-'))]
      const actual = execFileSync(executable, args, { encoding: 'utf8' }).trimEnd().split(/\r?\n/)
      verifyEvents(input, steps)
      assert.deepEqual(actual, serializeTrace(input, steps), sample.id + ' ' + order)
      console.log(sample.id + ' ' + order + ': ' + steps.length + ' steps matched')
    }
  }

  for (const [input, args] of [
    [{ nodes: 'A B', edges: 'A-Z', start: 'A' }, ['asc', 'A', 'A', 'B', '--', 'A-Z']],
    [{ nodes: 'A B', edges: 'A-B B-A', start: 'A' }, ['asc', 'A', 'A', 'B', '--', 'A-B', 'B-A']],
    [{ nodes: 'A', edges: 'A-A', start: 'A' }, ['asc', 'A', 'A', '--', 'A-A']],
  ]) {
    assert('errors' in parseBfsInput(input, 'asc'))
    assert.throws(() => execFileSync(executable, args, { stdio: 'pipe' }), { status: 1 })
  }

  console.log('Verified BFS code anchors, exercise checkpoints, and invalid graph input.')
} finally {
  if (existsSync(executable)) unlinkSync(executable)
  rmdirSync(temp)
}
