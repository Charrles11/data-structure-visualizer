/**
 * CDP 探针：在真机里执行一段 JS 并把结果打回来。
 * 用法：node tools/probe.mjs <url> <表达式> [waitMs] [width] [height]
 */
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [url, expr, waitArg, wArg, hArg] = process.argv.slice(2)
const wait = Number(waitArg || 3000)
const W = Number(wArg || 1440)
const H = Number(hArg || 900)
const port = 9600 + Math.floor(Math.random() * 200)
const profile = mkdtempSync(join(tmpdir(), 'probe-'))

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const edge = spawn(
  EDGE,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--hide-scrollbars',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--window-size=1440,900',
    'about:blank',
  ],
  { stdio: 'ignore' },
)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let wsUrl = null
for (let i = 0; i < 60 && !wsUrl; i += 1) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/json/list`)
    const list = await r.json()
    wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl
  } catch {
    /* retry */
  }
  if (!wsUrl) await sleep(200)
}

const ws = new WebSocket(wsUrl)
await new Promise((res, rej) => {
  ws.onopen = res
  ws.onerror = rej
})

let seq = 0
const pending = new Map()
const logs = []
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data)
  if (m.method === 'Runtime.consoleAPICalled') {
    logs.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
  }
  if (m.method === 'Runtime.exceptionThrown') {
    logs.push(
      'EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text),
    )
  }
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m.result)
    pending.delete(m.id)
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
await sleep(wait)

const r = await send('Runtime.evaluate', {
  expression: expr,
  returnByValue: true,
  awaitPromise: true,
})
console.log('RESULT:', JSON.stringify(r.result?.value ?? r, null, 2))
if (logs.length) console.log('CONSOLE:\n' + logs.join('\n'))

ws.close()
edge.kill()
process.exit(0)
