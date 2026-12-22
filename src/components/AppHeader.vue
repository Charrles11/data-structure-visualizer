<script setup>
import ActionButton from '@/components/ActionButton.vue'
/**
 * 顶栏 —— 蚂蚁阿福风
 * 白底半透明 + 极淡下边线；中间白色胶囊 tab，选中项紫底白字。
 * 左侧 logo 块 + 品牌；右侧只留主题开关（删掉登录、翻译等与学习无关的入口）。
 */
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { Moon, Sun, PanelLeft, LayoutGrid, NotebookPen, Info, Code2 } from 'lucide-vue-next'
import { useUiStore } from '@/stores/ui'
import CommandMenu from './CommandMenu.vue'
import { mountBit } from '@/composables/useBits'
import { bit } from '@/lib/bits'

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
  else ui.toggleDesktopSidebar()
}
onMounted(() => mobileLayout.addEventListener('change', syncLayout))
onBeforeUnmount(() => mobileLayout.removeEventListener('change', syncLayout))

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

/* 主题开关：squish-switch。
 * 轨道色必须跟着主题换——深色下喂浅色值，会在深顶栏里摊出一块亮白，
 * 是整个头部最刺眼的一处（2026-12-04 修）。 */
const SWITCH_INK = {
  light: {
    trackColor: '#e8e8f5',
    trackOnColor: '#5b4df0',
    thumbColor: '#ffffff',
    thumbOnColor: '#ffffff',
  },
  dark: {
    trackColor: '#2a2b3d',
    trackOnColor: '#4b3fc4',
    thumbColor: '#ded9f5',
    thumbOnColor: '#ffffff',
  },
}

let switchInst = null
let switchEl = null

const isDarkNow = () => document.documentElement.dataset.theme === 'dark'

async function mountSwitch() {
  if (!switchEl) return
  try {
    switchInst?.destroy?.()
  } catch {
    /* 已卸载 */
  }
  switchInst = null
  switchEl.innerHTML = ''
  mountedTheme = isDarkNow()
  switchInst = await mountBit(switchEl, bit('squish-switch'), {
    defaultChecked: isDarkNow(),
    width: 42,
    height: 24,
    radius: 12,
    ...SWITCH_INK[isDarkNow() ? 'dark' : 'light'],
    speed: 46,
    stretch: 24,
    onChange: (v) => {
      if ((v && ui.theme !== 'dark') || (!v && ui.theme === 'dark')) ui.toggleTheme()
    },
  })
}

onMounted(async () => {
  await nextTick()
  switchEl = document.querySelector('[data-switch]')
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })
  await mountSwitch()
})

/* dataset 不是响应式的，watch 抓不到；用 MutationObserver 盯 data-theme。
 * mountedTheme 做去重——store 变更和 dataset 变更会各触发一次，不拦会连挂两遍 */
let mountedTheme = null
const themeObserver = new MutationObserver(() => {
  if (isDarkNow() === mountedTheme) return
  mountSwitch()
})

// 主题变了要换轨道色，否则深色下白块会一直挂着
watch(
  () => ui.theme,
  () => mountSwitch(),
)

onBeforeUnmount(() => {
  themeObserver.disconnect()
  try {
    switchInst?.destroy?.()
  } catch {
    /* 已卸载 */
  }
  switchInst = null
  switchEl = null
})
</script>

<template>
  <header class="hd">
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
          :aria-expanded="mobile ? ui.sidebarOpen : ui.desktopSidebarOpen"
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
            <em v-if="!isWorkbench">数据结构与算法可视化</em>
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
        <CommandMenu />
        <button
          class="hd__theme"
          :title="ui.theme === 'dark' ? '切换浅色' : '切换深色'"
          :aria-label="ui.theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'"
        >
          <span data-switch class="hd__switch" />
          <Sun v-if="ui.theme === 'dark'" :size="15" :stroke-width="1.9" />
          <Moon v-else :size="15" :stroke-width="1.9" />
        </button>
      </div>
    </div>
  </header>

  <!-- ≤720px 顶栏放不下胶囊导航，改底部 tab：手机上不能进了页面就出不去。
       Teleport 到 body —— header 自带 backdrop-filter，会创建新的包含块，
       留在里面 position:fixed 会相对 header 定位，跑到屏幕顶上去 -->
  <Teleport to="body">
    <nav class="hd__mobile" aria-label="移动端导航">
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
  display: flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 9px;
  border-radius: var(--radius-pill);
  color: var(--text2);
  background: var(--nav-bg);
  border: 1px solid var(--nav-line);
  transition:
    color 0.2s ease,
    border-color 0.2s ease;
}

.hd__theme:hover {
  border-color: var(--primary-line);
  color: var(--primary);
}

.hd__switch {
  display: block;
  width: 42px;
  height: 24px;
  flex: none;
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
</style>
