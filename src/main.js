import { createApp } from 'vue'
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
// 首个异步路由也可能延迟加载。路由报错时由 App 的恢复界面接管。
const finishBoot = () => window.dispatchEvent(new Event('tuzhan:mounted'))
router.isReady().then(finishBoot, finishBoot)
