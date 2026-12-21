import assert from 'node:assert/strict'
import { readdirSync, statSync } from 'node:fs'

const root = new URL('../dist/assets/', import.meta.url)
const scripts = readdirSync(root)
  .filter((name) => name.endsWith('.js'))
  .map((name) => ({
    name,
    bytes: statSync(new URL(name, root)).size,
  }))
  .sort((a, b) => b.bytes - a.bytes)
assert(scripts.length, '请先运行 npm run build')
const largest = scripts[0]
console.log('Largest JS chunk:', largest.name, largest.bytes, 'bytes')
console.log(
  'All JS:',
  scripts.length,
  'files,',
  scripts.reduce((n, s) => n + s.bytes, 0),
  'bytes',
)
assert(largest.bytes <= 500000, '单个 JS 文件超过 500 kB，请检查是否引入了未使用的动效或大型依赖')
assert(!scripts.some((s) => /^ballpit-/.test(s.name)), '当前页面未使用 Ballpit，请检查动效加载入口')
