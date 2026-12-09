<script setup>
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { clearNavigationFailure, failedNavigation } from './router'
import NotFoundView from '@/views/NotFoundView.vue'
import AppHeader from '@/components/AppHeader.vue'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const router = useRouter()
const ui = useUiStore()

function retryNavigation() {
  if (!failedNavigation.value) return
  const href = router.resolve(failedNavigation.value).href
  const target = new URL(href, window.location.origin)
  if (target.origin !== window.location.origin) return
  if (target.href === window.location.href) window.location.reload()
  else window.location.assign(target.href)
}

onMounted(() => ui.init())
</script>

<template>
  <div
    class="app"
    :class="{
      'app--full': !failedNavigation && route.meta.chrome === 'full',
      'app--fixed': !failedNavigation && route.meta.chrome === 'editor',
    }"
  >
    <AppHeader />
    <main class="app__main">
      <NotFoundView v-if="failedNavigation" reason="load-error" :can-return="route.matched.length > 0"
        @retry="retryNavigation" @return="clearNavigationFailure(route)" />
      <router-view v-slot="{ Component }">
        <transition name="fade" mode="out-in">
          <component v-if="Component" :is="Component" v-show="!failedNavigation" />
        </transition>
      </router-view>
    </main>
    <footer v-if="failedNavigation || !route.meta.chrome" class="app__footer">
      <div class="container app__footer-inner">
        <span>图栈 · 数据结构与算法可视化平台</span>
        <span class="muted">前端开发实训 · 期末大作业 · 目录与可视化工作台</span>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding-top: var(--header-h);
}

.app--full,
.app--fixed {
  height: 100vh;
  overflow: hidden;
}

/* 手机底部有固定 tab 条，内容要给它让位，否则播放条 / 页脚被压在下面 */
@media (max-width: 720px) {
  .app {
    padding-bottom: calc(64px + env(safe-area-inset-bottom));
  }
}

/* 工作台 / 编辑器在窄屏必须放弃「一屏锁死」：
 * 原来 height:calc(100vh - 64px) + overflow:hidden，内容比屏幕高就直接被剪掉，
 * 手指怎么划都不动。窄屏改成随内容长高，交给文档滚动。 */
@media (max-width: 900px) {
  .app--full,
  .app--fixed {
    height: auto;
    min-height: calc(100vh - var(--header-h));
    overflow: visible;
  }
}

.app__main {
  flex: 1;
  min-height: 0;
}

.app__footer {
  background: var(--bg2);
  border-top: 1px solid var(--border);
  font-size: 13px;
  color: var(--text3);
}

.app__footer-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 60px;
  gap: 12px;
  flex-wrap: wrap;
}

@media (max-width: 720px) {
  .app__footer-inner {
    height: auto;
    padding: 14px 20px;
    font-size: 12px;
  }
}
</style>
