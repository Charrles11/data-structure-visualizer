/**
 * 双链表插入回归（#05 / #06，验收表 01–30）
 *
 * 根因：buildDoubly 的步骤 ① 只写了说明与连线，漏了 `sNode.next = pNode.next`，
 * 导致插入后正向链在 s 处断开（反向 prior 链正常）。
 * 本脚本用末帧的正向 next 链与反向 prior 链同时断言，覆盖默认与边界输入。
 */
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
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

const cases = [
  { key: 'link-double-no-head', input: [30, 20, 10], expect: [30, 20, 25, 10], back: [10, 25, 20, 30] },
  { key: 'link-double-head', input: [30, 20, 10], expect: [30, 25, 20, 10], back: [10, 20, 25, 30] },
  { key: 'link-double-no-head', input: [7], expect: [7, 25], back: [25, 7] },
  { key: 'link-double-head', input: [7], expect: [7, 25], back: [25, 7] },
]

let passed = 0
for (const c of cases) {
  assert(demos[c.key], '缺少演示 ' + c.key)
  const { frames } = buildSteps(c.key, c.input)
  assert(frames.length > 0, c.key + ' 未产出帧')
  const last = frames.at(-1).state

  assert.deepEqual(forward(last), c.expect, `${c.key} ${JSON.stringify(c.input)} 正向链`)
  assert.deepEqual(backward(last), c.back, `${c.key} ${JSON.stringify(c.input)} 反向链`)

  const sNode = last.nodes.find((n) => n.val === 25 && !n.head)
  assert(sNode, c.key + ' 找不到插入的 25')
  // 有后继时：步骤 ① 之后那帧 s.next 必须已指向 p 原后继（不是 null）
  const idx = c.expect.indexOf(25)
  const hasSucc = idx >= 0 && idx < c.expect.length - 1
  if (hasSucc) {
    assert.notEqual(sNode.next, null, c.key + ' 25 有后继但 next 为空')
    const firstSeen = frames.find((f) => {
      const node = f.state.nodes.find((n) => n.id === sNode.id)
      return node && node.next !== null
    })
    assert(firstSeen, c.key + ' 25 的 next 从未被赋值')
    const note = firstSeen.state.note || ''
    assert(/s\s*->\s*/.test(note), `${c.key} 25.next 应在 s->next 步赋值，实际帧 note=${note}`)
  } else {
    assert.equal(sNode.next, null, c.key + ' 25 无后继时 next 应为空')
  }

  passed += 1
  console.log(`ok - ${c.key} ${JSON.stringify(c.input)} 正向 ${c.expect.join('→')} 反向 ${c.back.join('→')}`)
}

await vite.close()
console.log(`Verified doubly linked list insertion: ${passed} cases passed.`)
