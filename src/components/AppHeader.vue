<script setup>
import ActionButton from '@/components/ActionButton.vue'
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { Moon, Sun, PanelLeft, LayoutGrid, NotebookPen, Info, Code2 } from 'lucide-vue-next'
import { useUiStore } from '@/stores/ui'
import CommandMenu from './CommandMenu.vue'
import TourEntry from './TourEntry.vue'

const route = useRoute()
const ui = useUiStore()
const mobileLayout = window.matchMedia('(max-width: 900px)')
const mobile = ref(mobileLayout.matches)
function syncLayout() {
  mobile.value = mobileLayout.matches
  ui.closeSidebar()
}
function toggleSidebar() {
  if (mobile.value) ui.sidebarOpen = !ui.sidebarOpen
  else ui.toggleDesktopSidebar(route.params.slug)
}
onMounted(() => mobileLayout.addEventListener('change', syncLayout))
onBeforeUnmount(() => mobileLayout.removeEventListener('change', syncLayout))

const isWorkbench = computed(() => route.meta.chrome === 'full')
const homeTarget = computed(() => (isWorkbench.value ? ui.catalogLocation : { name: 'home' }))

const navs = [
  { label: '算法可视化', short: '算法', routeName: 'home', icon: LayoutGrid },
  { label: '自定义代码', short: '编辑器', routeName: 'editor', icon: Code2 },
  { label: '练习与记录', short: '练习', routeName: 'practice', icon: NotebookPen },
  { label: '关于', short: '关于', routeName: 'about', icon: Info },
]

const isOn = ({ routeName }) =>
  route.name === routeName || (routeName === 'home' && isWorkbench.value)
</script>

<template>
  <header
    class="hd"
    :class="{ 'hd--wide': Boolean(route.meta.chrome), 'hd--still': ui.reduceMotion }"
  >
    <div class="hd__bar">
      <div class="hd__left">
        <ActionButton
          v-if="isWorkbench"
          class="hd__icon-btn"
          label="收起或展开算法目录"
          :icon="PanelLeft"
          caption="never"
          id="workbench-sidebar-toggle"
          aria-controls="workbench-course-sidebar"
          :aria-expanded="mobile ? ui.sidebarOpen : ui.desktopSidebarVisible(route.params.slug)"
          @click="toggleSidebar"
        />

        <RouterLink :to="homeTarget" class="logo">
          <img src="@/assets/tuzhan.svg" alt="" width="32" height="32" />
          <strong>图栈</strong>
        </RouterLink>
      </div>

      <nav class="hd__nav" aria-label="主导航">
        <RouterLink
          v-for="n in navs"
          :key="n.label"
          class="hd__tab"
          :class="{ 'is-on': isOn(n) }"
          :aria-current="isOn(n) ? (isWorkbench ? 'location' : 'page') : undefined"
          :to="n.routeName === 'home' ? homeTarget : { name: n.routeName }"
        >
          <component :is="n.icon" aria-hidden="true" :size="15" :stroke-width="1.9" />
          <span>{{ n.label }}</span>
        </RouterLink>
      </nav>

      <div class="hd__right">
        <TourEntry v-if="isWorkbench && !('practice' in route.query || 'review' in route.query)" />
        <TourEntry v-if="route.name === 'home'" home />
        <CommandMenu />
        <button
          class="hd__theme"
          type="button"
          @click="ui.toggleTheme()"
          :title="ui.theme === 'dark' ? '切换浅色' : '切换深色'"
          :aria-label="ui.theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'"
        >
          <Sun v-if="ui.theme === 'dark'" :size="19" :stroke-width="1.9" />
          <Moon v-else :size="19" :stroke-width="1.9" />
        </button>
      </div>
    </div>
  </header>

  <Teleport to="body">
    <nav class="hd__mobile" :class="{ 'hd--still': ui.reduceMotion }" aria-label="移动端导航">
      <RouterLink
        v-for="n in navs"
        :key="'m-' + n.label"
        class="hd__mtab"
        :class="{ 'is-on': isOn(n) }"
        :aria-current="isOn(n) ? (isWorkbench ? 'location' : 'page') : undefined"
        :to="n.routeName === 'home' ? homeTarget : { name: n.routeName }"
      >
        <component :is="n.icon" aria-hidden="true" :size="19" :stroke-width="1.9" />
        <span>{{ n.short }}</span>
      </RouterLink>
    </nav>
  </Teleport>
</template>

<style scoped>
.hd {
  position: fixed;
  inset: 0 0 auto;
  z-index: 30;
  background: var(--directory-bg);
  box-shadow: inset 0 -1px var(--directory-line);
}
.hd__bar {
  display: grid;
  grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr);
  align-items: center;
  gap: 12px;
  height: var(--header-h);
  max-width: var(--directory-width);
  margin: auto;
  padding-inline: max(var(--directory-edge), env(safe-area-inset-left))
    max(var(--directory-edge), env(safe-area-inset-right));
}
.hd--wide .hd__bar {
  max-width: none;
}
.hd__left,
.logo,
.hd__right,
.hd__nav,
.hd__tab,
.hd__theme {
  display: flex;
  align-items: center;
}
.hd__left {
  justify-self: start;
  gap: 6px;
}
.hd__right {
  justify-self: end;
  gap: 2px;
}
.logo {
  gap: 9px;
  height: 44px;
  border-radius: var(--radius-xs);
  font-size: 1.2rem;
  white-space: nowrap;
}
.logo strong {
  font-weight: 680;
}
.hd__nav {
  height: 100%;
  gap: clamp(4px, 1.2vw, 20px);
}
.hd__tab,
.hd__mtab {
  position: relative;
  justify-content: center;
  gap: 6px;
  min-width: 44px;
  padding: 0 6px;
  height: 100%;
  color: var(--directory-sub);
  font-size: 0.9rem;
  white-space: nowrap;
}
.hd__tab::after,
.hd__mtab::after {
  content: '';
  position: absolute;
  inset: auto 6px 0;
  height: 2px;
  background: currentColor;
  opacity: 0;
}
.is-on {
  color: var(--primary-deep);
  font-weight: 650;
}
.is-on::after {
  opacity: 1;
}
.hd__tab:focus-visible,
.hd__mtab:focus-visible {
  outline-offset: -4px;
  border-radius: var(--radius-xs);
}
.hd__theme,
.hd__icon-btn {
  justify-content: center;
  padding: 0;
  width: 44px;
  height: 44px;
  color: var(--directory-sub);
  border-radius: 50%;
}
.hd__theme:active,
.hd__icon-btn:active {
  color: var(--primary-deep);
  background: var(--primary-soft);
}
@media (hover: hover) and (pointer: fine) {
  .hd__tab:hover {
    color: var(--primary-deep);
  }
  .hd__theme:hover,
  .hd__icon-btn:hover {
    color: var(--primary-deep);
    background: var(--primary-soft);
  }
}
.hd:not(.hd--still) :is(.hd__tab, .hd__theme, .hd__icon-btn, .try, .help),
.hd__mobile:not(.hd--still) .hd__mtab {
  transition:
    color 110ms ease-out,
    background-color 110ms ease-out;
}
.hd__mobile {
  display: none;
}
@media (min-width: 721px) and (max-width: 1040px) {
  .hd__tab svg {
    display: none;
  }
  .hd__nav {
    gap: 0;
  }
  .hd__bar {
    gap: 8px;
  }
}
@media (max-width: 780px) {
  .hd__bar {
    padding-inline: max(16px, env(safe-area-inset-left)) max(16px, env(safe-area-inset-right));
  }
  .hd__tab {
    font-size: min(0.9rem, 16px);
  }
}
@media (max-width: 720px) {
  .hd__bar {
    display: flex;
    justify-content: space-between;
  }
  .hd__nav {
    display: none;
  }
  .hd__left {
    gap: 4px;
  }
  .hd__right {
    gap: 0;
  }
  .logo {
    font-size: 1.125rem;
  }
  .hd__mobile {
    display: grid;
    position: fixed;
    inset: auto 0 0;
    z-index: 40;
    grid-template-columns: repeat(4, 1fr);
    height: calc(64px + env(safe-area-inset-bottom));
    padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
    background: var(--directory-bg);
    border-top: 1px solid var(--directory-line);
  }
  .hd__mtab {
    display: flex;
    align-items: center;
    flex-direction: column;
    font-size: 0.75rem;
    line-height: 1.2;
    gap: 4px;
  }
  .hd__mtab::after {
    inset: 0 auto auto;
    width: 28px;
    border-radius: 0 0 2px 2px;
  }
}
@media (max-width: 359px) {
  .hd__left {
    gap: 0;
  }
  .hd__bar {
    gap: 4px;
  }
  .logo {
    gap: 6px;
  }
}
@media (forced-colors: active) {
  .is-on {
    text-decoration: underline;
  }
}
</style>
