import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { makeCodeListings } from '../src/data/algo/code-listings.js'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  // 只扫描本脚本加载的算法模块，避免按浏览器入口解析未配置的应用别名。
  optimizeDeps: { entries: ['src/data/algo/arrayx.js', 'src/data/algo/search.js'] },
  server: { middlewareMode: true, hmr: false },
})
const temp = mkdtempSync(join(tmpdir(), 'matrix-'))
try {
  const { arrayDemos } = await server.ssrLoadModule('/src/data/algo/arrayx.js')
  for (const slug of ['symmetric', 'triangle', 'tridiagonal']) {
    const { build, code } = arrayDemos['matrix-' + slug]
    const frames = build()
    const sym = slug === 'symmetric'
    const upper = slug === 'triangle'
    const n = upper || sym ? 4 : 5
    // Independent row-major oracle. The constant slot has several preimages.
    const packed = []
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= n; j++) {
        if (sym ? i >= j : upper ? i <= j : Math.abs(i - j) <= 1) packed.push(i * 10 + j)
      }
    }
    if (upper) packed.push(0)
    // Compile the displayed formula against checked storage, including the constant slot.
    const listing = makeCodeListings('matrix-' + slug, code).cpp.lines
    const fn = sym ? 'GetSym' : upper ? 'GetTri' : 'GetTriD'
    const checks = []
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= n; j++) {
        const expected = frames[0].state.cells[i - 1][j - 1].v
        checks.push(`assert(${fn}(${i}, ${j}) == ${expected});`)
      }
    }
    if (upper) {
      for (let i = 1; i <= n; i++)
        for (let j = 1; j <= n; j++) {
          const expected = i >= j ? packed[(i * (i - 1)) / 2 + j - 1] : packed.at(-1)
          checks.push(`assert(GetLower(${i},${j}) == ${expected});`)
        }
    }
    const program = [
      '#include <cassert>',
      '#include <vector>',
      `constexpr int n = ${n};`,
      'struct Storage {',
      `  std::vector<int> data = {${(upper ? packed : [-1, ...packed]).join(',')}};`,
      '  int operator[](int k) const { return data.at(k); }',
      '} B;',
      ...listing,
      'int main() {',
      ...checks,
      '}',
    ].join('\n')
    const sourceFile = join(temp, slug + '.cpp')
    const binary = join(temp, slug + (process.platform === 'win32' ? '.exe' : ''))
    writeFileSync(sourceFile, program, 'utf8')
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

    for (const { state, vars, line, desc } of frames) {
      assert.deepEqual(
        state.linear.map((x) => x.v),
        packed,
      )
      assert.deepEqual(
        state.linear.map((x) => x.i),
        packed.map((_, k) => (upper ? k : k + 1)),
      )
      const selected = []
      for (let i = 1; i <= n; i++) {
        for (let j = 1; j <= n; j++) {
          const cell = state.cells[i - 1][j - 1]
          const value = sym && i < j ? 10 * j + i : 10 * i + j
          const expected = packed.includes(value) ? value : 0
          assert.equal(cell.v, expected, slug + ' ' + i + ',' + j)
          if (cell.state === 'on' && packed.includes(expected)) selected.push(expected)
        }
      }
      const slots = state.linear.filter((x) => x.on)
      assert.deepEqual(
        slots.map((x) => x.v),
        [...new Set(selected)],
      )
      const k = vars.find((x) => x.k === 'k')
      if (k) assert.equal(slots[0].i, Number(k.v))
      if (slots.length) assert.match(code[line], /return B\[/)
      if (desc.includes('带外')) assert.match(code[line], /return 0/)
    }
    console.log(slug, frames.length, 'frames passed')
  }
  // 两种语言均直接编译代码面板内容，并逐键对照每一次插入后的存储。
  const { searchDemos } = await server.ssrLoadModule('/src/data/algo/search.js')
  for (const slug of ['hash-chain', 'hash-open']) {
    const d = searchDemos[slug]
    const keys =
      slug === 'hash-chain'
        ? [-1, 6, 13, 20, -1, 0, 99, -99]
        : [7, 15, -1, 7, 2, 3, 4, 5, 6, 8, -1, 0]
    const frames = d.build([keys.join(',')])
    const checks = []
    const starts = frames.flatMap((f, i) => (f.line === 5 ? [i] : []))
    assert.equal(starts.length, keys.length)
    for (const [i, key] of keys.entries()) {
      const f = frames[(starts[i + 1] ?? frames.length - 1) - 1]
      const vars = Object.fromEntries(f.vars.map((v) => [v.k, v.v]))
      const chain = slug === 'hash-chain'
      const result = chain ? Number(f.line === 11) : Number(vars.返回值 ?? vars.pos)
      checks.push(`assert(Insert(${key}) == ${result}); assert(countKeys == ${vars.已存});`)
      if (chain) {
        for (const bucket of f.state.buckets) {
          checks.push(`{ Node *p = HT[${bucket.idx}];`)
          for (const value of bucket.chain)
            checks.push(`assert(p && p->key == ${value}); p=p->next;`)
          checks.push('assert(!p); }')
        }
      } else
        for (const { i: slot, v } of f.state.slots) {
          checks.push(
            v === ''
              ? `assert(!used[${slot}]);`
              : `assert(used[${slot}] && table[${slot}] == ${v});`,
          )
        }
    }
    for (const [lang, { lines }] of Object.entries(makeCodeListings(slug, d.code))) {
      const c = lang === 'c'
      const source = join(temp, slug + '.' + lang)
      const binary = join(temp, slug + '-' + lang + (process.platform === 'win32' ? '.exe' : ''))
      writeFileSync(
        source,
        ['#include <assert.h>', ...lines, 'int main(void) {', ...checks, 'return 0; }'].join('\n'),
      )
      execFileSync(c ? process.env.CC || 'gcc' : process.env.CXX || 'g++', [
        c ? '-std=c11' : '-std=c++17',
        '-Wall',
        '-Wextra',
        source,
        '-o',
        binary,
      ])
      execFileSync(binary)
      console.log(slug, lang, keys.length, 'insertions checked')
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true })
  await server.close()
}
