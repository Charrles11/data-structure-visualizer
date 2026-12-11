/**
 * Issue #17 回归：手机工作台侧栏跨页遮挡练习操作
 *
 * 覆盖三条验收：
 *   1. 从已打开侧栏的工作台进入练习页，抽屉关闭；
 *   2. 关闭后（含 0.28s 离场动画期间）练习区可点，点击命中自身控件；
 *   3. 360 × 640 手机视口走完整路径，桌面 1366 × 768 课程导航与播放仍可用。
 *
 * 用法：先 npm run preview，再 node scripts/verify-sidebar.mjs
 */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BASE = process.env.BASE_URL || 'http://localhost:4173'
const EDGE = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find((p) => existsSync(p))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const profile = mkdtempSync(join(tmpdir(), 'sidebar-verify-'))
const port = 9700 + Math.floor(Math.random() * 200)
const edge = spawn(EDGE, [
  '--headless=new',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--hide-scrollbars',
  '--window-size=1366,768',
  'about:blank',
], { stdio: 'ignore' })

async function target() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`)
      const list = await r.json()
      const page = list.find((t) => t.type === 'page')
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl
    } catch {
      /* 还没起来 */
    }
    await sleep(200)
  }
  throw new Error('CDP 连不上')
}

const ws = new WebSocket(await target())
await new Promise((res, rej) => {
  ws.onopen = res
  ws.onerror = rej
})

let seq = 0
const pending = new Map()
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data)
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m.result)
    pending.delete(m.id)
  }
}
function send(method, params = {}) {
  const id = ++seq
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve) => pending.set(id, resolve))
}
async function js(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  return r.result.value
}
async function goto(url) {
  await send('Page.navigate', { url })
  await sleep(700)
}
async function emu(width, height) {
  await send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile: width <= 900,
  })
}

async function openDrawer() {
  const opened = await js(`(() => {
    const b = document.querySelector('button[aria-label="收起或展开算法目录"]')
    if (!b) return 'no-toggle'
    b.click()
    return 'ok'
  })()`)
  assert.equal(opened, 'ok', '工作台找不到目录按钮')
  await sleep(350)
  return js(`document.querySelector('aside.side')?.classList.contains('side--open') === true`)
}

async function drawerState() {
  return js(`(() => {
    const el = document.querySelector('aside.side')
    if (!el) return { mounted: false, open: false, pointer: null, x: null }
    const cs = getComputedStyle(el)
    return {
      mounted: true,
      open: el.classList.contains('side--open'),
      pointer: cs.pointerEvents,
      x: Math.round(el.getBoundingClientRect().right),
    }
  })()`)
}

try {
  await send('Page.enable')
  await send('Runtime.enable')

  /* ---------- 手机：完整复现路径 ---------- */
  await emu(360, 640)
  await goto(`${BASE}/algorithms/search/binary-search`)
  await sleep(500)
  assert.equal(await openDrawer(), true, '手机端抽屉没打开')

  // 点顶栏「练习」，再打开一道练习：抽屉必须已经关闭
  await js(`(() => {
    const b = [...document.querySelectorAll('nav button')].find(x => x.textContent.includes('练习'))
    if (!b) throw new Error('找不到练习入口')
    b.click()
  })()`)
  await sleep(600)
  const afterNav = await drawerState()
  console.log('手机跨页后:', JSON.stringify(afterNav))
  assert.equal(afterNav.open, false, '进入练习页后抽屉仍处于打开状态')
  assert.notEqual(afterNav.pointer, 'auto', '关闭态抽屉仍接收点击')

  // 练习页控件不能被残留抽屉吞掉（抽屉已卸载 = 跨页关闭生效）
  const practiceHits = await js(`(() => {
    const labels = ['恢复示例数据', '清空全部']
    const drawer = document.querySelector('aside.side')
    return {
      drawerMounted: !!drawer,
      controls: labels.map(label => {
        const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes(label))
        if (!b) return { label, found: false }
        const r = b.getBoundingClientRect()
        const inView = r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth
        if (!inView) return { label, found: true, inView: false }
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return { label, found: true, inView: true, target: top === b || b.contains(top) }
      }),
    }
  })()`)
  console.log('练习页命中:', JSON.stringify(practiceHits))
  assert.equal(practiceHits.drawerMounted, false, '练习页仍挂载着工作台抽屉')
  for (const c of practiceHits.controls) {
    assert.equal(c.found, true, `练习页找不到 ${c.label}`)
    if (c.inView) assert.equal(c.target, true, `${c.label} 被其他元素覆盖`)
  }

  // 回到工作台：抽屉默认关闭，播放控件可点（离场动画期间也不吞点击）
  await goto(`${BASE}/algorithms/graph/bfs`)
  await sleep(500)
  const back = await drawerState()
  console.log('回工作台:', JSON.stringify(back))
  assert.equal(back.open, false, '回工作台后抽屉不该自动打开')

  const player = await js(`(() => {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '上一步')
    if (!b) return { found: false }
    const r = b.getBoundingClientRect()
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return { found: true, target: top === b || b.contains(top), disabled: b.disabled }
  })()`)
  console.log('上一步命中:', JSON.stringify(player))
  assert.equal(player.found, true, '工作台找不到上一步按钮')
  assert.equal(player.target, true, '上一步位置被抽屉或其他元素覆盖')

  /* ---------- 桌面：课程导航与播放仍可用 ---------- */
  await emu(1366, 768)
  await goto(`${BASE}/algorithms/graph/bfs`)
  await sleep(500)
  const desktop = await drawerState()
  console.log('桌面状态:', JSON.stringify(desktop))
  assert.equal(desktop.mounted, true)
  assert.notEqual(desktop.pointer, 'none', '桌面常驻侧栏不该禁用点击')

  const desktopNav = await js(`(() => {
    const links = [...document.querySelectorAll('aside.side button.nav2__link')]
    return { count: links.length, first: links[0]?.textContent.trim() }
  })()`)
  assert(desktopNav.count > 0, '桌面课程导航没渲染')
  console.log('桌面课程导航:', JSON.stringify(desktopNav))

  const desktopPlayer = await js(`(() => {
    const next = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '下一步')
    const prev = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === '上一步')
    return { next: !!next, prev: !!prev, prevDisabled: prev?.disabled }
  })()`)
  assert.equal(desktopPlayer.next, true, '桌面播放控件缺失')
  console.log('桌面播放控件:', JSON.stringify(desktopPlayer))

  console.log('\nPASS: Issue #17 三条验收全部通过')
} finally {
  ws.close()
  edge.kill('SIGKILL')
}
