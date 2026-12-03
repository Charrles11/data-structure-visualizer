import { createRouter, createWebHashHistory } from 'vue-router'
import HomePage from './pages/HomePage.vue'
import LabPage from './pages/LabPage.vue'
import PracticePage from './pages/PracticePage.vue'
import NotFoundPage from './pages/NotFoundPage.vue'

export const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: HomePage, meta: { title: '学习地图' } },
    { path: '/lab/:topic', name: 'lab', component: LabPage, props: true, meta: { title: '演示工作台' } },
    { path: '/practice', name: 'practice', component: PracticePage, meta: { title: '练习与记录' } },
    { path: '/:pathMatch(.*)*', component: NotFoundPage, meta: { title: '页面不存在' } },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.afterEach((to) => {
  document.title = `${to.meta.title} · 算法实验室`
})
