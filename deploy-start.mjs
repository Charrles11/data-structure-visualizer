/**
 * 部署用启动脚本。
 *
 * 为什么不直接 `npm run dev`：dev server 每次请求都现编译 SFC，沙箱里首屏要等 3~5 秒，
 * 而且组件是几百个独立模块请求。这里先 build 出静态产物，再用 preview 托管，秒开。
 *
 * 为什么不写 `npm run build && npm run preview`：部署的 startCmd 是直接 exec 的，
 * 不经过 shell，`&&` 不会生效。所以包一层 node。
 *
 * 为什么不 spawn('npx')：Windows 上 npx 是 .cmd，spawn 不认，会 ENOENT。
 * 直接用当前 node 执行 vite 的 bin，两个平台都能跑。
 */
import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const port = Number(process.env.PORT) || 5180
const viteBin = fileURLToPath(new URL('./node_modules/vite/bin/vite.js', import.meta.url))

if (!existsSync(viteBin)) {
  console.error('[deploy] 找不到 vite，依赖可能没装：', viteBin)
  process.exit(1)
}

const vite = (args, opts = {}) => spawn(process.execPath, [viteBin, ...args], {
  stdio: 'inherit',
  env: process.env,
  ...opts,
})

let ok = true
console.log('[deploy] building…')
try {
  execFileSync(process.execPath, [viteBin, 'build'], { stdio: 'inherit', env: process.env })
  console.log('[deploy] build ok')
} catch (e) {
  ok = false
  console.error('[deploy] build failed:', e.message)
}

// 构建失败也退回 dev server，至少页面能打开，比直接 502 好
const args = ok
  ? ['preview', '--host', '0.0.0.0', '--port', String(port), '--strictPort']
  : ['--host', '0.0.0.0', '--port', String(port), '--strictPort']

console.log(`[deploy] serving on 0.0.0.0:${port} (${ok ? 'dist' : 'dev'})`)
const server = vite(args)
server.on('exit', (code) => process.exit(code ?? 0))
