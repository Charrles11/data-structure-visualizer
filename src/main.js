import { createApp, nextTick } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'

import './styles/tokens.css'
import './styles/base.css'
import './styles/canvas.css'
import './styles/motion.css'

// 非阻塞样式表允许首屏提示和超时重试先运行。样式齐备后才测量工作台。
function mountWhenStyled() {
  const pending = document.querySelector('link[data-boot-css][media="not all"]')
  if (!pending) return start()
  function apply() {
    pending.media = 'all'
    mountWhenStyled()
  }
  if (pending.sheet) apply()
  else pending.addEventListener('load', apply, { once: true })
}
mountWhenStyled()
function start() {
  const app = createApp(App)
  app.use(createPinia())
  app.use(router)
  app.mount('#app')
  // 仅首次路由的资源故障走启动恢复。正常导航失败时保留原组件和编辑器草稿。
  let preloadFailed = false
  const markFailure = () => {
    preloadFailed = true
  }
  window.addEventListener('vite:preloadError', markFailure)
  function finishBoot(ok) {
    window.removeEventListener('vite:preloadError', markFailure)
    window.dispatchEvent(new CustomEvent('tuzhan:mounted', { detail: { ok, preloadFailed } }))
  }
  router.isReady().then(
    () => finishBoot(true),
    () => nextTick(() => finishBoot(false)),
  )
}
