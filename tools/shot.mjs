/**
 * 真机截图（CDP）—— 解决 headless_shell 的两个坑：
 *   1. --virtual-time-budget 会把 RAF 动画冻在某一帧，数字滚动 / WebGL 全拍不到
 *   2. headless_shell 的 WebGL 不可用，炸药库的 canvas 组件一律黑屏
 *
 * 用法：
 *   node tools/shot.mjs <url> <out.png> [waitMs] [width] [height] [--dark] [--scroll=1200] [--full]
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [url, out, waitArg, wArg, hArg] = process.argv.slice(2)
const wait = Number(waitArg || 3200)
const W = Number(wArg || 1440)
const H = Number(hArg || 900)
const dark = process.argv.includes('--dark')
const light = process.argv.includes('--light')
const full = process.argv.includes('--full')
const scrollArg = process.argv.find((a) => a.startsWith('--scroll='))
const scrollY = scrollArg ? Number(scrollArg.split('=')[1]) : 0

const EDGE = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find(Boolean)

const port = 9400 + Math.floor(Math.random() * 200)
const profile = mkdtempSync(join(tmpdir(), 'shot-'))

const edge = spawn(
  EDGE,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    `--window-size=${W},${H}`,
    'about:blank',
  ],
  { stdio: 'ignore' }
)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function target() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`)
      const list = await r.json()
      const page = list.find((t) => t.type === 'page')
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl
    } catch (e) {
      /* 还没起来 */
    }
    await sleep(200)
  }
  throw new Error('CDP 连不上')
}

const wsUrl = await target()
const ws = new WebSocket(wsUrl)
await new Promise((res, rej) => {
  ws.onopen = res
  ws.onerror = rej
})

let seq = 0
const pending = new Map()
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data)
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg.result)
    pending.delete(msg.id)
  }
}
const send = (method, params = {}) =>
  new Promise((res) => {
    const id = ++seq
    pending.set(id, res)
    ws.send(JSON.stringify({ id, method, params }))
  })

await send('Page.enable')
await send('Runtime.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: W,
  height: H,
  deviceScaleFactor: 1,
  mobile: W < 520,
})
await send('Page.navigate', { url })

// 真实等待：等动画跑完、字体加载、WebGL 首帧
await sleep(wait)

if (scrollY > 0) {
  await send('Runtime.evaluate', {
    expression: `window.scrollTo({ top: ${scrollY}, behavior: 'instant' })`,
  })
  // 滚动后让 inView 类组件（spotlight-card 等）跑完进场
  await sleep(1200)
}

if (light) {
  await send('Runtime.evaluate', {
    expression: `document.documentElement.setAttribute('data-theme','light');document.documentElement.style.colorScheme='light'`,
  })
  await sleep(900)
}

if (dark) {
  await send('Runtime.evaluate', {
    expression: `document.documentElement.setAttribute('data-theme','dark')`,
  })
  // 主题重挂后 WebGL 组件有 intro 淡入，700ms 拍到的是刚开始那几颗
  await sleep(2600)
}

const reduceArg = process.argv.includes('--reduce')
if (reduceArg) {
  // 模拟系统「减少动态效果」开关
  await send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  })
}

const tabArg = process.argv.find((a) => a.startsWith('--tab='))
if (tabArg) {
  // --tab=N —— 真实按 N 次 Tab，验证键盘可见焦点（程序化 focus() 不匹配 :focus-visible）
  const n = Number(tabArg.split('=')[1]) || 1
  for (let i = 0; i < n; i++) {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
    await sleep(90)
  }
  await sleep(400)
}

const nextArg = process.argv.find((a) => a.startsWith('--next='))
if (nextArg) {
  // --next=N —— 连按 N 次右方向键，用来直接停在指定的某一帧
  const n = Number(nextArg.split('=')[1]) || 1
  for (let i = 0; i < n; i++) {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 })
    await sleep(110)
  }
  await sleep(600)
}

const clickArg = process.argv.find((a) => a.startsWith('--click='))
if (clickArg) {
  // --click=x,y —— 在真实元素上派发一次 click，用来截「切换后」的状态
  const [cx, cy] = clickArg.split('=')[1].split(',').map(Number)
  await send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.elementFromPoint(${cx}, ${cy})
      if (!el) return 'no-el'
      el.dispatchEvent(new MouseEvent('click', { clientX: ${cx}, clientY: ${cy}, bubbles: true }))
      return el.tagName
    })()`,
  })
  await sleep(700)
}

const hoverArg = process.argv.find((a) => a.startsWith('--hover='))
if (hoverArg) {
  // --hover=x,y —— 在坐标处派发一次真实的 pointermove，验证 hover 类交互
  // （Input.dispatchMouseEvent 不一定能触发 pointer 事件，这里直接派发 PointerEvent）
  const [hx, hy] = hoverArg.split('=')[1].split(',').map(Number)
  await send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.elementFromPoint(${hx}, ${hy}) || document.body
      const init = { clientX: ${hx}, clientY: ${hy}, bubbles: true, pointerType: 'mouse' }
      el.dispatchEvent(new PointerEvent('pointerover', init))
      el.dispatchEvent(new PointerEvent('pointermove', init))
    })()`,
  })
  await sleep(800)
}

let shot
const clipArg = process.argv.find((a) => a.startsWith('--clip='))
if (clipArg) {
  // --clip=x,y,w,h[,scale] —— 放大看局部细节（弧线、图标、圆角）
  const [x, y, w, h, s] = clipArg.split('=')[1].split(',').map(Number)
  shot = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x, y, width: w, height: h, scale: s || 3 },
  })
} else if (full) {
  const m = await send('Page.getLayoutMetrics')
  const w = Math.ceil(m.cssContentSize.width)
  const h = Math.ceil(m.cssContentSize.height)
  shot = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: w, height: Math.min(h, 12000), scale: 1 },
  })
} else {
  shot = await send('Page.captureScreenshot', { format: 'png' })
}
writeFileSync(out, Buffer.from(shot.data, 'base64'))

ws.close()
edge.kill()
console.log('saved', out)
process.exit(0)
