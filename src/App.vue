<script setup>
import { browserStorage, storageLimited } from './lib/appStorage.js'
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { clearNavigationFailure, failedNavigation } from './router'
import NotFoundView from '@/views/NotFoundView.vue'
import AppHeader from '@/components/AppHeader.vue'
import { LESSON_RESET_KEY, useUiStore } from '@/stores/ui'

const dismissed = ref(false)
const route = useRoute()
const router = useRouter()
const ui = useUiStore()

const retryState = ref('idle')
let check
function cancelCheck() {
  check?.abort()
  check = undefined
  retryState.value = 'idle'
}
watch(failedNavigation, cancelCheck, { flush: 'sync' })
onUnmounted(cancelCheck)
async function retryNavigation() {
  if (!failedNavigation.value || retryState.value === 'checking') return
  const href = router.resolve(failedNavigation.value).href
  const target = new URL(href, window.location.origin)
  if (target.origin !== window.location.origin) return
  retryState.value = 'checking'
  const current = new AbortController()
  check = current
  const ready = await window.tuzhanDocumentReady(target.href, current)
  if (current !== check) return
  if (!ready) {
    retryState.value = 'unavailable'
    return
  }
  if (target.href === window.location.href) window.location.reload()
  else window.location.assign(target.href)
}

function onStorage(event) {
  if (event.key === LESSON_RESET_KEY && event.storageArea === browserStorage()) ui.syncLessonReset()
}

onMounted(() => {
  ui.init()
  window.addEventListener('storage', onStorage)
  window.addEventListener('pageshow', ui.syncLessonReset)
})
onUnmounted(() => {
  window.removeEventListener('storage', onStorage)
  window.removeEventListener('pageshow', ui.syncLessonReset)
})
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
    <div v-if="storageLimited && !dismissed" class="storage-notice" role="status">
      <span>本地存储受限，部分更改仅在本页有效。刷新前请备份代码。</span>
      <button type="button" @click="dismissed = true">知道了</button>
    </div>
    <main class="app__main">
      <NotFoundView
        v-if="failedNavigation"
        reason="load-error"
        :can-return="route.matched.length > 0"
        :retry-state="retryState"
        @retry="retryNavigation"
        @return="clearNavigationFailure(route)"
      />
      <router-view v-slot="{ Component }">
        <transition name="fade" mode="out-in" :css="!ui.reduceMotion">
          <component v-if="Component" :is="Component" v-show="!failedNavigation" />
        </transition>
      </router-view>
    </main>
  </div>
</template>

<style scoped>
.storage-notice {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 5px 12px;
  background: var(--primary-soft);
  color: var(--text1);
  font-size: 0.82rem;
  flex-shrink: 0;
}
.storage-notice button {
  white-space: nowrap;
  color: var(--primary-deep);
  min-height: 44px;
}
.app {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding-top: var(--header-h);
}

.app--full,
.app--fixed {
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}

.app--full,
.app--fixed {
  position: fixed;
  inset: 0;
}

:global(html:has(.app--full, .app--fixed)) {
  overflow: hidden;
}

/* 手机底部有固定 tab 条，内容要给它让位，否则播放条 / 页脚被压在下面 */
@media (max-width: 720px) {
  .app {
    padding-bottom: calc(64px + env(safe-area-inset-bottom));
  }
}

/* 短横屏仍保留导航和 44px 点按区，给编辑器中的下标与指针让出空间。 */
@media (min-width: 540px) and (max-width: 720px) and (max-height: 360px) {
  .app--full:has(.expression),
  .app--fixed {
    --header-h: 44px;
  }
}

.app__main {
  flex: 1;
  min-height: 0;
}
</style>
