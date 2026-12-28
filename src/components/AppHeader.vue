<script setup>
import ActionButton from '@/components/ActionButton.vue'
/**
 * 顶栏 —— 蚂蚁阿福风
 * 白底半透明 + 极淡下边线；中间白色胶囊 tab，选中项紫底白字。
 * 左侧 logo 块 + 品牌；右侧只留主题开关（删掉登录、翻译等与学习无关的入口）。
 */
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

const directoryPage = computed(() => ['home', 'practice', 'editor'].includes(String(route.name)))
const isWorkbench = computed(() => route.meta.chrome === 'full')
const homeTarget = computed(() => (isWorkbench.value ? ui.catalogLocation : { name: 'home' }))

const navs = [
  { label: '算法可视化', short: '算法', routeName: 'home', icon: LayoutGrid },
  { label: '自定义代码', short: '自定', routeName: 'editor', icon: Code2 },
  { label: '练习与记录', short: '练习', routeName: 'practice', icon: NotebookPen },
  { label: '关于', short: '关于', routeName: 'about', icon: Info },
]

const isOn = ({ routeName }) =>
  route.name === routeName || (routeName === 'home' && isWorkbench.value)
</script>

<template>
  <header
    class="hd"
    :class="{ 'hd--catalog': directoryPage, 'hd--editor': route.name === 'editor' }"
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
          <span class="logo__mark">
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" aria-hidden="true">
              <rect x="3" y="5" width="8" height="4" rx="1.6" fill="#fff" opacity=".55" />
              <rect x="13" y="5" width="8" height="4" rx="1.6" fill="#fff" opacity=".55" />
              <rect x="3" y="15" width="18" height="4" rx="1.6" fill="#fff" />
              <circle class="logo__dot" cx="7" cy="17" r="1.5" />
            </svg>
          </span>
          <span class="logo__text">
            <strong>图栈</strong>
            <em v-if="!isWorkbench && !directoryPage">数据结构与算法可视化</em>
          </span>
        </RouterLink>
      </div>

      <nav class="hd__nav" aria-label="主导航">
        <RouterLink
          v-for="n in navs"
          :key="n.label"
          class="hd__tab"
          :class="{ 'is-on': isOn(n) }"
          :to="n.routeName === 'home' ? homeTarget : { name: n.routeName }"
        >
          <component :is="n.icon" :size="15" :stroke-width="1.9" />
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

  <!-- ≤720px 顶栏放不下胶囊导航，改底部 tab：手机上不能进了页面就出不去。
       Teleport 到 body —— header 自带 backdrop-filter，会创建新的包含块，
       留在里面 position:fixed 会相对 header 定位，跑到屏幕顶上去 -->
  <Teleport to="body">
    <nav class="hd__mobile" :class="{ 'hd--catalog': directoryPage }" aria-label="移动端导航">
      <RouterLink
        v-for="n in navs"
        :key="'m-' + n.label"
        class="hd__mtab"
        :class="{ 'is-on': isOn(n) }"
        :to="n.routeName === 'home' ? homeTarget : { name: n.routeName }"
      >
        <component :is="n.icon" :size="19" :stroke-width="1.9" />
        <span>{{ n.short }}</span>
      </RouterLink>
    </nav>
  </Teleport>
</template>

<style scoped>
/* 顶栏：深浅两套都靠「亮度差」分层，不靠描边堆
 * 高度基准统一 34px —— 返回 / 主题 / 侧栏按钮同一尺寸，导航胶囊 40px 做主体 */
.hd {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  z-index: 30;
  background: var(--head-bg);
  backdrop-filter: saturate(180%) blur(18px);
  -webkit-backdrop-filter: saturate(180%) blur(18px);
  border-bottom: 1px solid var(--head-line);
}

.hd__bar {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 0 26px;
  height: var(--header-h);
}

.hd__left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.logo__mark {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: linear-gradient(150deg, var(--logo-a), var(--logo-b));
  box-shadow: var(--logo-shadow);
  flex: none;
}

.logo__dot {
  fill: var(--logo-dot);
}

.logo__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.2;
}

.logo__text strong {
  font-size: 17.5px;
  font-weight: 650;
  letter-spacing: 0.2px;
  color: var(--text1);
}

.logo__text em {
  font-size: 11px;
  font-style: normal;
  letter-spacing: 0.1px;
  color: var(--text3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 导航胶囊：浅色是白底浮起，深色是比顶栏亮一档的凹槽 */
.hd__nav {
  /* 真居中：space-between 会因为左右组不等宽把胶囊推偏几十像素 */
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: var(--radius-pill);
  background: var(--nav-bg);
  border: 1px solid var(--nav-line);
  box-shadow: var(--nav-shadow);
}

.hd__tab {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 13px;
  border-radius: var(--radius-pill);
  font-size: 13px;
  color: var(--text2);
  white-space: nowrap;
  transition:
    color 0.22s ease,
    background-color 0.22s ease,
    box-shadow 0.22s ease;
}

.hd__tab:hover {
  color: var(--text1);
  background: var(--hover);
}

/* 选中态：浅色满填充，深色只用一层淡紫 + 描边。
 * 深色下满填充必然「白字压浅紫」，对比掉到 3:1 以下，读不清还刺眼 */
.hd__tab.is-on {
  color: var(--tab-on-fg);
  font-weight: 600;
  background: var(--tab-on-bg);
  box-shadow: inset 0 0 0 1px var(--tab-on-line);
}

.hd__tab.is-on:hover {
  background: var(--tab-on-bg);
}

.hd__icon-btn {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 50%;
  color: var(--text2);
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.hd__icon-btn:hover {
  color: var(--primary);
  background: var(--primary-soft);
}

.hd__right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.hd__theme {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border: 0;
  background: transparent;
  color: var(--text2);
  border-radius: 50%;
  cursor: pointer;
  transition:
    background 0.16s,
    color 0.16s;
}
.hd__theme:hover,
.hd__theme:active {
  color: var(--primary-deep);
  background: var(--primary-soft);
}
@media (max-width: 860px) {
  .logo__text em {
    display: none;
  }

  .logo__mark {
    width: 32px;
    height: 32px;
  }
}

/* 底部 tab（只在手机上出现） */
.hd__mobile {
  display: none;
}

@media (max-width: 720px) {
  .hd__bar {
    padding: 0 14px;
    gap: 10px;
  }

  .hd__mobile {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 40;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    padding: 6px 6px calc(6px + env(safe-area-inset-bottom));
    background: var(--head-bg);
    backdrop-filter: saturate(180%) blur(18px);
    -webkit-backdrop-filter: saturate(180%) blur(18px);
    border-top: 1px solid var(--head-line);
  }

  .hd__mtab {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 7px 0 6px;
    border-radius: 12px;
    font-size: 10.5px;
    color: var(--text3);
    transition:
      color 0.2s ease,
      background-color 0.2s ease;
  }

  .hd__mtab.is-on {
    color: var(--primary);
    background: var(--primary-soft);
  }

  .hd__nav {
    display: none;
  }

  .hd__icon-btn {
    width: 44px;
    height: 44px;
  }
}

/* 首页的品牌与内容列对齐。不同路由共用导航顺序和触区。 */
.hd--catalog {
  background: var(--directory-bg);
  border-color: var(--directory-line);
}
.hd--catalog .hd__bar {
  max-width: var(--directory-width);
  margin: auto;
  padding-inline: var(--directory-edge);
}
.hd--editor .hd__bar {
  max-width: none;
}
.hd--catalog .logo__mark {
  box-shadow: none;
  border-radius: 10px;
}
.hd--catalog .logo__text strong {
  font-size: 1.25rem;
  font-weight: 680;
}
.hd--catalog .hd__nav {
  padding: 0;
  background: none;
  border: 0;
  box-shadow: none;
  gap: clamp(4px, 1.3vw, 22px);
}
.hd--catalog .hd__tab {
  font-size: 0.9rem;
  padding: 0 6px;
  height: 42px;
  color: var(--directory-sub);
}
.hd--catalog .hd__tab:is(.is-on, :hover) {
  background: transparent;
  box-shadow: none;
  color: var(--primary-deep);
}
.hd--catalog .hd__theme,
.hd--catalog .hd__right :deep(.trigger) {
  width: 44px;
  height: 44px;
}
.hd--catalog .hd__mtab {
  font-size: 0.75rem;
  color: var(--directory-sub);
}
.hd--catalog .hd__mtab.is-on {
  color: var(--primary-deep);
  background: transparent;
  font-weight: 650;
}
@media (min-width: 721px) and (max-width: 970px) {
  .hd--catalog .hd__tab svg {
    display: none;
  }
  .hd--catalog .hd__bar {
    gap: 10px;
  }
  .hd--catalog .hd__right {
    min-width: 196px;
    justify-content: flex-end;
  }
  .hd--catalog .hd__nav {
    position: static;
    transform: none;
    gap: 0;
  }
}
@media (max-width: 720px) {
  .hd--catalog .hd__right {
    gap: 0;
    margin-inline-end: -9px;
  }
  .hd--catalog .logo__text strong {
    font-size: 1.125rem;
  }
}
@media (hover: none) {
  .hd--catalog .hd__theme:hover:not(:active) {
    background: none;
    color: var(--text2);
  }
}
</style>
