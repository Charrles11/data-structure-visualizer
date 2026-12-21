/**
 * 第三批教学修复 · 链表组（Issue #24 / 02、04 尾插建表）
 *
 * 原失败样例：输入 1,999,2 时代码写「以 999 结束」却把 999 建进画布，代码提前结束与画布保留 999 矛盾。
 * 修复：改为「先读长度 n，再按长度读入」，999 作为普通数据保留。
 * 本脚本核对：算法说明、首帧长度、代码高亮、变量、有头/无头、单节点、重复值、尾指针封口。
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

function chain(state) {
  const byId = new Map(state.nodes.map((n) => [n.id, n]))
  const head = state.nodes.find((n) => n.head)
  let cur = head ? byId.get(head.next) : state.nodes[0] ? byId.get(state.nodes[0].id) : null
  const out = []
  const seen = new Set()
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id)
    out.push(cur.val)
    cur = cur.next == null ? null : byId.get(cur.next)
  }
  return out
}

let passed = 0
function check(key, vals, expect) {
  assert(demos[key], '缺少演示 ' + key)
  const { frames, code } = buildSteps(key, vals)
  const last = frames.at(-1).state
  assert.deepEqual(chain(last), expect, `${key} ${vals} 的遍历序列`)

  // 首帧说明按长度读入，n 与变量一致
  assert.match(frames[0].desc, new RegExp(`n = ${vals.length}`), key + ' 首帧应声明读入长度')
  assert.match(frames[0].desc, /999 .*普通数据/, key + ' 首帧应声明 999 是普通数据')
  const nVar = frames[0].vars.find((v) => v.k === 'n')
  assert.equal(nVar?.v, String(vals.length), key + ' 首帧 n 变量')

  // 尾指针封口：末尾节点 next 为 null
  const dataNodes = last.nodes.filter((n) => !n.head)
  assert.equal(dataNodes.at(-1).next, null, key + ' 尾节点 next 应封口')
  if (key === 'link-head-node') {
    const head = last.nodes.find((n) => n.head)
    assert.equal(head.next, last.nodes[1].id, key + ' 头结点应指向首元')
  }

  // 代码高亮：代码文本必须是「按长度读入」，不能残留「x != 999」
  const { c, cpp } = makeCodeListings(key, code)
  const source = c ? c.lines.join('\n') : cpp.lines.join('\n')
  assert(!/x\s*!=\s*999/.test(source), key + ' 代码不应再出现 999 结束哨兵')
  assert(/scanf\("%d",\s*&n\)/.test(source), key + ' 代码应先读长度 n')
  for (const frame of frames) {
    assert(frame.line >= 0 && frame.line < code.length, key + ' 高亮行越界')
  }
  // B 复核第 3 条：封口帧与返回帧拆开，画布说封口时代码必须亮封口行，不能错位到 return
  const tailFrame = frames.find((f) => f.desc.includes('把尾节点的 next 置空'))
  const returnFrame = frames.at(-1)
  assert(tailFrame, key + ' 应有独立的封口帧')
  assert.match(returnFrame.desc, /返回头指针/, key + ' 应有独立的返回帧')
  const sealLine = source.split('\n').findIndex((l) => /pTail->next = NULL/.test(l))
  const retLine = source.split('\n').findIndex((l) => /return (pHead|L);/.test(l))
  assert.equal(tailFrame.line, sealLine, key + ' 封口帧应高亮封口行，不是 return')
  assert.equal(returnFrame.line, retLine, key + ' 返回帧才高亮 return 行')
  passed += 1
  console.log(`ok - ${key} ${JSON.stringify(vals)} → ${expect.join('→')}`)
}

check('link-no-head', [1, 999, 2], [1, 999, 2])
check('link-head-node', [1, 999, 2], [1, 999, 2])
check('link-no-head', [5], [5])
check('link-head-node', [5], [5])
check('link-no-head', [7, 7, 7], [7, 7, 7])
check('link-head-node', [3, 3, 9], [3, 3, 9])
check('link-no-head', [999, 1], [999, 1])
check('link-head-node', [999, 1], [999, 1])

await vite.close()
console.log(`Verified round3 linked list tail insertion: ${passed} cases passed.`)
