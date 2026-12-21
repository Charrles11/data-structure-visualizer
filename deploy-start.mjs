import { execFileSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const port = Number(process.env.PORT) || 5180
const project = fileURLToPath(new URL('.', import.meta.url))
const vite = fileURLToPath(new URL('./node_modules/vite/bin/vite.js', import.meta.url))
const typeCheck = fileURLToPath(new URL('./node_modules/vue-tsc/bin/vue-tsc.js', import.meta.url))
const options = { cwd: project, stdio: 'inherit' }

console.log('[deploy] Checking types and building production assets')
execFileSync(process.execPath, [typeCheck, '--noEmit'], options)
execFileSync(process.execPath, [vite, 'build'], options)

const server = spawn(
  process.execPath,
  [vite, 'preview', '--host', '0.0.0.0', '--port', String(port), '--strictPort'],
  options,
)
server.on('error', (error) => {
  console.error('[deploy]', error.message)
  process.exitCode = 1
})
server.on('exit', (code) => {
  process.exitCode = code ?? 1
})
