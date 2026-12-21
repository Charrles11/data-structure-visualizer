/**
 * 双链表插入回归（#05 / #06，验收表 01–30）
 *
 * 根因：buildDoubly 的步骤 ① 只写了说明与连线，漏了 `sNode.next = pNode.next`，
 * 导致插入后正向链在 s 处断开（反向 prior 链正常）。
 * 本脚本用末帧的正向 next 链与反向 prior 链同时断言，覆盖默认与边界输入。
 */
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { makeCodeListings } from '../src/data/algo/code-listings.js'

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
})
const { demos, buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')

function byId(state) {
  return new Map(state.nodes.map((n) => [n.id, n]))
}

/** 正向链：从头结点（或首元）沿 next 走，跳过头结点哨兵。 */
function forward(state) {
  const map = byId(state)
  const head = state.nodes.find((n) => n.head)
  let cur = head ? map.get(head.next) : map.get(state.nodes[0].id)
  const out = []
  const seen = new Set()
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id)
    if (!cur.head) out.push(cur.val)
    cur = cur.next == null ? null : map.get(cur.next)
  }
  return out
}

/** 反向链：从表尾沿 prior 走。 */
function backward(state) {
  const map = byId(state)
  const tail = state.nodes.find((n) => !n.head && n.next == null)
  const out = []
  const seen = new Set()
  let cur = tail
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id)
    if (!cur.head) out.push(cur.val)
    cur = cur.prior == null ? null : map.get(cur.prior)
  }
  return out
}

function checkFrames(key, frames, code) {
  const [initial, before, after] = frames
  const p = initial.state.nodes[Math.min(1, initial.state.nodes.length - 1)]
  const s = before.state.newId
  const successor = p.next
  const statements = [
    'if (p == NULL || s == NULL)',
    's->next = p->next;',
    's->next = p->next;',
    ...(successor === null ? [] : ['p->next->prior = s;']),
    's->prior = p;',
    'p->next = s;',
  ]
  assert.equal(frames.length, statements.length)
  const { c, cpp } = makeCodeListings(key, code)
  for (const listing of [c, cpp]) {
    frames.forEach((frame, index) => {
      const actual = listing.lines[frame.line + listing.lineOffset].trim()
      const expected =
        listing === cpp ? statements[index].replaceAll('NULL', 'nullptr') : statements[index]
      assert(actual.startsWith(expected), key + ' 第 ' + (index + 1) + ' 帧高亮错误 ' + actual)
    })
  }

  assert.equal(byId(before.state).get(s).next, null)
  assert.equal(after.state.linkFrom, s)
  assert.equal(after.state.linkTo, successor)
  if (successor === null) assert.match(after.desc, /跳过/)
  frames.slice(1).forEach((frame, i) => {
    const nodes = byId(frame.state)
    assert.equal(nodes.get(s).next, i === 0 ? null : successor)
    assert.equal(
      nodes.get(s).prior,
      frame === frames.at(-2) || frame === frames.at(-1) ? p.id : null,
    )
    assert.equal(nodes.get(p.id).next, frame === frames.at(-1) ? s : successor)
    if (successor !== null) assert.equal(nodes.get(successor).prior, i >= 2 ? s : p.id)
  })

  const expected = initial.state.nodes.map((node) => node.id)
  expected.splice(expected.indexOf(p.id) + 1, 0, s)
  const finalNodes = frames.at(-1).state.nodes
  assert.deepEqual(
    finalNodes.map((node) => node.id),
    expected,
  )
  finalNodes.forEach((node, i) => {
    assert.equal(node.next, expected[i + 1] ?? null)
    assert.equal(node.prior, expected[i - 1] ?? null)
  })
}

const cases = [
  {
    key: 'link-double-no-head',
    input: [25, 25, 9],
    expect: [25, 25, 25, 9],
    back: [9, 25, 25, 25],
  },
  { key: 'link-double-head', input: [25, 25, 9], expect: [25, 25, 25, 9], back: [9, 25, 25, 25] },
  {
    key: 'link-double-no-head',
    input: [30, 20, 10],
    expect: [30, 20, 25, 10],
    back: [10, 25, 20, 30],
  },
  {
    key: 'link-double-head',
    input: [30, 20, 10],
    expect: [30, 25, 20, 10],
    back: [10, 20, 25, 30],
  },
  { key: 'link-double-no-head', input: [7], expect: [7, 25], back: [25, 7] },
  { key: 'link-double-head', input: [7], expect: [7, 25], back: [25, 7] },
]

let passed = 0
for (const c of cases) {
  assert(demos[c.key], '缺少演示 ' + c.key)
  const { frames, code } = buildSteps(c.key, c.input)
  assert(frames.length > 0, c.key + ' 未产出帧')
  const last = frames.at(-1).state

  assert.deepEqual(forward(last), c.expect, `${c.key} ${JSON.stringify(c.input)} 正向链`)
  assert.deepEqual(backward(last), c.back, `${c.key} ${JSON.stringify(c.input)} 反向链`)

  checkFrames(c.key, frames, code)

  passed += 1
  console.log(
    `ok - ${c.key} ${JSON.stringify(c.input)} 正向 ${c.expect.join('→')} 反向 ${c.back.join('→')}`,
  )
}

await vite.close()
console.log(`Verified doubly linked list insertion: ${passed} cases passed.`)
