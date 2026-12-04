import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/HomeView.vue'),
    meta: { title: '数据结构与算法可视化' },
  },
  {
    path: '/algorithms/:category/:slug',
    name: 'workbench',
    component: () => import('@/views/WorkbenchView.vue'),
    props: true,
    meta: { title: '演示工作台', chrome: 'full' },
  },
  {
    path: '/editor',
    name: 'editor',
    component: () => import('@/views/EditorView.vue'),
    meta: { title: '自定义代码转动画', chrome: 'editor' },
  },
  {
    path: '/about',
    name: 'about',
    component: () => import('@/views/AboutView.vue'),
    meta: { title: '关于' },
  },
  {
    path: '/practice',
    name: 'practice',
    component: () => import('@/views/PracticeView.vue'),
    meta: { title: '练习与记录' },
  },
  { path: '/lab/bfs', redirect: { name: 'workbench', params: { category: 'graph', slug: 'bfs' } } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach((to) => {
  if (to.path === '/' && to.hash === '#/lab/bfs') {
    return { name: 'workbench', params: { category: 'graph', slug: 'bfs' } }
  }
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · 图栈` : '图栈'
})

export default router
