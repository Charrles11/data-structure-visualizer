import { createRouter, createWebHistory } from 'vue-router'
import { findAlgorithm } from '@/data/algorithms'
import { useUiStore } from '@/stores/ui'

const bfsWorkbench = { name: 'workbench', params: { category: 'graph', slug: 'bfs' } }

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
  { path: '/lab/bfs', redirect: bfsWorkbench },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: { title: '页面未找到' },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach((to) => {
  /* 从工作台离开时立刻收起算法目录。
   * 抽屉是 fixed + z-index:25，若留着打开状态跨页，会盖住练习页的播放与提交控件。 */
  if (to.name !== 'workbench') useUiStore().closeSidebar()

  if (to.path === '/' && /^#\/lab\/bfs\/?(?:[?#]|$)/i.test(to.hash)) {
    const legacyLocation = router.resolve(to.hash.slice(1))
    return {
      ...bfsWorkbench,
      query: { ...to.query, ...legacyLocation.query },
      hash: legacyLocation.hash,
    }
  }

  if (to.name === 'workbench' && !findAlgorithm(to.params.category, to.params.slug)) {
    return {
      name: 'not-found',
      params: { pathMatch: ['algorithms', to.params.category, to.params.slug] },
      query: to.query,
      hash: to.hash,
    }
  }
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · 图栈` : '图栈'
})

export default router
