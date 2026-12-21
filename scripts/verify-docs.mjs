import { readFileSync, statSync, readdirSync } from 'node:fs'
import { dirname, resolve, relative, isAbsolute } from 'node:path'
import { categories } from '../src/data/algorithms.js'

const read = (file) => readFileSync(file, 'utf8')
const { scripts } = JSON.parse(read('package.json'))
const errors = []
let links = 0,
  commands = 0
const docs = [
  'README.md',
  'src/lib/jstrace/README.md',
  ...readdirSync('docs', { recursive: true })
    .filter((f) => f.endsWith('.md'))
    .map((f) => 'docs/' + f),
]
for (const file of docs) {
  const source = read(file)
  for (const [, href] of source.matchAll(/\[[^\]\n]*\]\(([^)\n]+)\)/g)) {
    if (/^(?:[a-z]+:|#|\/\/)/i.test(href)) continue
    links++
    const dest = resolve(dirname(file), decodeURIComponent(href.split(/[?#]/)[0]))
    const rel = relative('.', dest)
    if (isAbsolute(rel) || rel.startsWith('..') || !statSync(dest, { throwIfNoEntry: false }))
      errors.push(file + ' → ' + href)
  }
  for (const [, name] of source.matchAll(/\bnpm run ([\w:-]+)/g)) {
    commands++
    if (!Object.hasOwn(scripts, name)) errors.push(file + ' → npm run ' + name)
  }
}
const rows = read('docs/README.md')
  .split(/\r?\n/)
  .filter((line) => /^\| [^|]+ \| \d+ \|/.test(line))
if (rows.length !== categories.length) errors.push('课程分类数不匹配')
categories.forEach(({ name, items }, i) => {
  const titles = items.map((item) =>
    item.learningMode === 'guided' ? '**' + item.name + '**' : item.name,
  )
  if (rows[i]?.trim() !== '| ' + name + ' | ' + items.length + ' | ' + titles.join('、') + ' |')
    errors.push('课程索引与注册表不一致 · ' + name)
})
if (errors.length) throw new Error(errors.join('\n'))
console.log(
  docs.length +
    ' documents, ' +
    links +
    ' local links, ' +
    commands +
    ' npm commands, ' +
    categories.flatMap((c) => c.items).length +
    ' courses checked',
)
