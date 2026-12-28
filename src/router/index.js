import { shallowRef } from 'vue'
import {
  createMemoryHistory,
  createRouter,
  createWebHistory,
  isNavigationFailure,
  NavigationFailureType,
} from 'vue-router'
import { findAlgorithm } from '@/data/algorithms'
import { useUiStore } from '@/stores/ui'

import { bfsWorkbench } from './locations'
import NotFoundView from '@/views/NotFoundView.vue'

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
    component: NotFoundView,
    props: (to) => ({
      reason: to.path.startsWith('/algorithms/') ? 'missing-course' : 'missing-page',
    }),
    meta: { title: '页面未找到' },
  },
]

const router = createRouter({
  history: typeof window === 'undefined' ? createMemoryHistory() : createWebHistory(),
  routes,
  scrollBehavior: (to, from, saved) => saved ?? (to.path === from.path ? false : { top: 0 }),
})

router.beforeEach((to) => {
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

export const failedNavigation = shallowRef(null)

function pageTitle(route) {
  if (route.name === 'workbench') {
    const course = findAlgorithm(route.params.category, route.params.slug)
    if (course) return course.name
  }
  if (route.name === 'not-found' && route.path.startsWith('/algorithms/')) return '课程未找到'
  return route.meta.title
}

export function clearNavigationFailure(route) {
  failedNavigation.value = null
  if (typeof document === 'undefined') return
  const title = pageTitle(route)
  document.title = title ? `${title} · 图栈` : '图栈'
}

router.onError((error, to) => {
  failedNavigation.value = to.fullPath
  if (typeof document !== 'undefined') document.title = '页面加载失败 · 图栈'
  console.error('Route navigation failed', error)
})

router.afterEach((to, from, failure) => {
  // 返回信息只随原题的浏览器历史条目保存，刷新工作台后仍可回到原行。
  if (!failure && to.name === 'workbench' && from.name !== 'workbench') {
    useUiStore().practiceReturn = router.options.history.state?.practiceReturn ?? null
  }
  if (!failure && to.name === 'workbench' && to.query.practice) {
    const saved = router.options.history.state?.catalogRetry
    if (saved && !useUiStore().catalogReturn) {
      const slug = to.params.slug
      useUiStore().catalogReturn = {
        location: { name: 'home', query: saved.query },
        lesson: 'retry-' + slug,
        retry: true,
        slug,
        index: saved.index,
      }
    }
  }
  if (!failure && from.name === 'workbench' && to.name !== 'workbench') {
    useUiStore().closeSidebar()
    if (to.name !== 'home') useUiStore().catalogReturn = null
    if (to.name !== 'practice') {
      useUiStore().practiceReturn = null
    }
  }
  if (!failure || isNavigationFailure(failure, NavigationFailureType.duplicated)) {
    clearNavigationFailure(to)
  }
})

export default router
