import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isAssetPath } from './worker.mjs'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

// 端口优先级：沙箱注入的 PORT > 本地 5180。
// 部署时的启动命令是直接 exec 的，不经过 shell，所以 $PORT 不会被展开，
// 端口只能在这里读环境变量，别在 startCmd 里写 $PORT。
const port = Number(process.env.PORT) || 5180

export default defineConfig({
  plugins: [
    vue(),
    {
      name: 'production-integrity',
      apply: 'build',
      // Keep the inline boot UI paintable while the entry stylesheet is in flight.
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          const result = html.replace(
            /<link rel="stylesheet"(?=[^>]*href="\/assets\/index-[^"]+\.css")/g,
            '<link rel="stylesheet" media="not all" data-boot-css fetchpriority="high"',
          )
          if (result === html) throw new Error('Missing non-blocking entry CSS')
          return result
        },
      },
      writeBundle({ dir }) {
        // 使用实际输出的字节，避免跨操作系统重构建产生的换行和文件名差异。
        let commit = process.env.WORKERS_CI_COMMIT_SHA
        if (!commit) {
          try {
            commit = execFileSync('git', ['rev-parse', 'HEAD'], {
              encoding: 'utf8',
              stdio: ['ignore', 'pipe', 'ignore'],
            }).trim()
          } catch {
            commit = 'local'
          }
        }
        const digest = (path) =>
          createHash('sha256')
            .update(readFileSync(join(dir, path)))
            .digest('hex')
        const files = readdirSync(join(dir, 'assets')).map((name) => 'assets/' + name)
        const assets = Object.fromEntries(files.map((path) => [path, digest(path)]))
        writeFileSync(
          join(dir, 'release.json'),
          JSON.stringify({ commit, index: digest('index.html'), assets }),
        )
      },
    },
    {
      name: 'preview-release-headers',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          // 静态资源缺失时禁止 SPA 回退。HTML 每次复验，避免继续引用旧资源。
          if (isAssetPath(req.url.split('?')[0])) {
            req.headers.accept = 'application/octet-stream'
          }
          res.setHeader('Cache-Control', 'no-cache')
          next()
        })
      },
    },
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port,
    host: '127.0.0.1',
    allowedHosts: [],
    strictPort: true,
  },
  preview: {
    port,
    host: '127.0.0.1',
    allowedHosts: [],
    strictPort: true,
  },
})
