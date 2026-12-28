import { createApp, nextTick } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'

import './styles/tokens.css'
import './styles/base.css'
import './styles/canvas.css'
import './styles/motion.css'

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
