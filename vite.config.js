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
      name: 'preview-release-headers',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          // 静态资源缺失时禁止 SPA 回退。HTML 每次复验，避免继续引用旧资源。
          if (req.url?.startsWith('/assets/')) {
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
  // host 必须放 0.0.0.0；allowedHosts 要放开，否则走反向代理域名访问会被
  // Vite 403 拦掉（Blocked request. This host is not allowed.）
  server: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
    strictPort: true,
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
    strictPort: true,
  },
})
