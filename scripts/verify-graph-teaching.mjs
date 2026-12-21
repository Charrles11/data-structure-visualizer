import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { makeCodeListings } from '../src/data/algo/code-listings.js'
import { test, after } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
})
after(() => server.close())
const { graphDemos2: demos, buildBellman } = await server.ssrLoadModule('/src/data/algo/graph2.js')
const distances = (frame) => frame.state.labels.map((label) => label.text)
const values = (frame) => frame.vars.map((item) => item.v)
const edge = (frame, u, v) => frame.state.edges.find((e) => e.u === u && e.v === v)

test('Prim traverses D–F from F, ending with five edges of weight 15', () => {
  const frames = demos.prim.build()
  assert.ok(frames.every((f) => f.state.directed === false))
  assert.ok(frames[5].state.visited.includes('F') && !frames[5].state.visited.includes('D'))
  assert.equal(edge(frames[5], 'D', 'F').state, 'hot')
  assert.equal(edge(frames[6], 'D', 'F').state, 'tree')
  const tree = frames.at(-1).state.edges.filter((e) => e.state === 'tree')
  assert.equal(tree.length, 5)
  assert.equal(
    tree.reduce((sum, e) => sum + e.w, 0),
    15,
  )
  assert.deepEqual(values(frames.at(-1)), ['15', '5'])
  const { code } = demos.prim
  assert.match(code[frames.at(-2).line], /lowcost\[k\] = 0/)
  assert.match(code[frames.at(-1).line], /^\s*return;/)
})

test('Floyd compares the two legs, preserves rejected candidates and ends at return', () => {
  const { code, build } = demos.floyd
  const frames = build()
  const matrix = (f) => f.state.cells.map((row) => row.map((c) => c.v))
  const seen = new Set()
  for (const [i, f] of frames.entries()) {
    const cells = f.state.cells.flat()
    if (![5, 6, 7].includes(f.line)) continue
    seen.add(f.line)
    const target = cells.filter((c) => c.state === 'on')
    const legs = cells.filter((c) => c.state === 'hi').map((c) => c.v)
    assert.equal(target.length, 1)
    assert.equal(legs.length, 2)
    assert.equal(legs.includes('∞'), f.line === 5)
    if (f.line !== 7) assert.deepEqual(matrix(f), matrix(frames[i - 1]))
    if (f.line === 6) assert.ok(legs[0] + legs[1] >= target[0].v)
    if (f.line === 7) assert.equal(legs[0] + legs[1], target[0].v)
  }
  assert.equal(seen.size, 3)
  assert.deepEqual(matrix(frames.at(-1)), [
    [0, 2, 5, 7],
    [2, 0, 3, 5],
    [5, 3, 0, 2],
    [7, 5, 2, 0],
  ])
  assert.match(code[frames.at(-1).line], /^\s*return;/)
})

test('Dijkstra checks reverse edges and changes only F at C→F', () => {
  const frames = demos.dijkstra.build()
  assert.ok(frames.every((f) => f.state.directed === false))
  for (const [i, u, v] of [
    [2, 'C', 'B'],
    [9, 'F', 'E'],
  ]) {
    assert.equal(edge(frames[i], v, u).state, 'hot')
    assert.ok(frames[i].desc.includes(u + '→' + v))
  }
  assert.deepEqual(
    frames[5].vars.filter((item, i) => item.v !== frames[4].vars[i].v),
    [{ k: 'dist[F]', v: '5' }],
  )
  assert.deepEqual(distances(frames.at(-1)), ['0', '6', '1', '5', '7', '5'])
  assert.deepEqual(values(frames.at(-1)), distances(frames.at(-1)))
})

test('Bellman-Ford early exit matches code and final labels', () => {
  const frames = demos.bellman.build()
  const code = demos.bellman.code
  assert.ok(frames.every((f) => f.state.directed))
  assert.equal(code[frames[6].line].trim(), 'if (!changed) break;')
  assert.equal(code.filter((line) => line.includes('dist[u] == INF')).length, 2)
  assert.deepEqual(values(frames[6]), ['2'])
  assert.deepEqual(distances(frames.at(-1)), ['0', '4', '1', '3', '6'])
  assert.match(code[frames.at(-1).line], /return true/)
})

const cases = [
  ['unreachable negative edge', [['C', 'D', -2]], ['0', '∞', '∞', '∞', '∞']],
  [
    'unreachable negative cycle',
    [
      ['A', 'B', 2],
      ['C', 'D', -2],
      ['D', 'C', 1],
    ],
    ['0', '2', '∞', '∞', '∞'],
  ],
  [
    'reachable negative cycle',
    [
      ['A', 'B', 1],
      ['B', 'C', -2],
      ['C', 'B', 1],
    ],
    null,
  ],
  [
    'early convergence',
    [
      ['A', 'B', 1000],
      ['B', 'C', -3],
    ],
    ['0', '1000', '997', '∞', '∞'],
  ],
]
for (const [name, edges, expected] of cases) {
  test(name, () => {
    const frames = buildBellman(edges)
    const last = frames.at(-1)
    if (expected) {
      assert.deepEqual(distances(last), expected)
      assert.match(demos.bellman.code[last.line], /return true/)
      assert.equal(values(frames.at(-2))[0], edges.length === 1 ? '1' : '2')
    } else {
      assert.match(demos.bellman.code[last.line], /return false/)
      assert.match(last.desc, /可达负环/)
      assert.equal(last.state.edges.filter((e) => e.state === 'hot').length, 1)
      assert.ok(!frames.some((f) => f.desc.includes('提前结束')))
    }
  })
}

test('displayed Bellman-Ford C++17 handles the same edge cases', () => {
  const source = makeCodeListings('bellman', demos.bellman.code).cpp.lines
  const program = [
    '#include <cassert>',
    'constexpr int n = 5, INF = 1000000;',
    'int e, dist[n];',
    'struct Edge { int u, v, w; } edges[10];',
    ...source,
    'int main() {',
  ]
  const index = (vertex) => 'ABCDE'.indexOf(vertex)
  for (const [, edges, expected] of cases) {
    program.push(`e = ${edges.length};`)
    edges.forEach(([u, v, w], k) => program.push(`edges[${k}] = {${index(u)}, ${index(v)}, ${w}};`))
    program.push(`assert(BellmanFord(0) == ${Boolean(expected)});`)
    expected?.forEach((value, i) =>
      program.push(`assert(dist[${i}] == ${value === '∞' ? 'INF' : value});`),
    )
  }
  program.push('}')
  const temp = mkdtempSync(join(tmpdir(), 'bellman-test-'))
  try {
    const sourceFile = join(temp, 'bellman' + '.cpp')
    const binary = join(temp, 'bellman' + (process.platform === 'win32' ? '.exe' : ''))
    writeFileSync(sourceFile, program.join('\n'), 'utf8')
    execFileSync(process.env.CXX || 'g++', [
      '-std=c++17',
      '-O2',
      '-Wall',
      '-Wextra',
      sourceFile,
      '-o',
      binary,
    ])
    execFileSync(binary)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})
