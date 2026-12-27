<script setup>
/**
 * 算法目录侧栏 —— 对齐图码 .c-algorithms-aside
 * 实测值：宽 250（min）~300（max）/ 一级 16px·700·padding 20px 0 6px
 * 二级课程名称 14px，课型 12px，长名称可换行。
 * 选中：背景 rgba(primary,.1) + 左侧 5px 蓝条（右圆角 5px）
 */
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ChevronDown, Search, X } from 'lucide-vue-next'
import { catIcon } from '@/lib/catIcons'
import { algorithmModeLabel, categories, matchesAlgorithm } from '@/data/algorithms'
import { workbenchLocation } from '@/router/locations'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const ui = useUiStore()

const menu = ref(null)
watch(
  () => route.params.slug === 'bubble-sort' && (ui.sidebarOpen || ui.bubbleSidebarOpen),
  (open) => {
    if (!open || !menu.value) return
    const item = menu.value.querySelector('.nav2.on')
    if (item)
      menu.value.scrollTop +=
        item.getBoundingClientRect().top -
        menu.value.getBoundingClientRect().top -
        menu.value.clientHeight / 3
  },
  { flush: 'post' },
)
const keyword = ref('')
const collapsed = ref(new Set())
const searchCollapsed = ref(new Set())
const closeButton = ref(null)
const searching = computed(() => Boolean(keyword.value.trim()))
const currentCollapsed = computed(() => (searching.value ? searchCollapsed.value : collapsed.value))
const isExpanded = (catId) => !currentCollapsed.value.has(catId)
const isMobile = () => window.matchMedia('(max-width: 900px)').matches

watch(keyword, () => searchCollapsed.value.clear())
watch(
  () => ui.sidebarOpen,
  (open) => {
    if (open && isMobile()) closeButton.value?.focus()
  },
  { flush: 'post' },
)

const filtered = computed(() => {
  if (!searching.value) return categories
  return categories
    .map((c) => ({
      ...c,
      items: c.items.filter((item) => matchesAlgorithm(item, keyword.value, c.name)),
    }))
    .filter((c) => c.items.length)
})

function isOn(catId, slug) {
  return route.params.category === catId && route.params.slug === slug
}

function toggle(catId) {
  const state = currentCollapsed.value
  if (state.has(catId)) state.delete(catId)
  else state.add(catId)
}

function closeOnMobile(event) {
  if (!isMobile()) return
  if (event?.type === 'keydown') event.stopPropagation()
  ui.closeSidebar()
  document.getElementById('workbench-sidebar-toggle')?.focus()
}
</script>

<template>
  <aside
    id="workbench-course-sidebar"
    class="side"
    :class="{
      'side--open': ui.sidebarOpen,
      'side--collapsed': !ui.desktopSidebarVisible(route.params.slug),
    }"
    @keydown.esc="closeOnMobile"
  >
    <div class="side__top">
      <label class="side__search">
        <Search :size="13" class="side__search-icon" />
        <input
          v-model="keyword"
          class="side__search-input"
          type="text"
          placeholder="搜索算法"
          aria-label="搜索算法"
        />
        <button v-if="keyword" class="side__clear" @click="keyword = ''" aria-label="清空">
          <X :size="12" />
        </button>
      </label>
      <button
        ref="closeButton"
        type="button"
        class="side__close"
        @click="closeOnMobile"
        aria-label="关闭目录"
      >
        <X :size="16" />
      </button>
    </div>

    <nav ref="menu" class="side__body" aria-label="算法目录">
      <div v-for="cat in filtered" :key="cat.id" class="nav1">
        <h2 class="nav1__head">
          <button
            type="button"
            class="nav1__toggle"
            :aria-expanded="isExpanded(cat.id)"
            :aria-controls="`workbench-courses-${cat.id}`"
            @click="toggle(cat.id)"
          >
            <component
              :is="catIcon(cat.id)"
              :size="14"
              :stroke-width="1.9"
              class="nav1__icon"
              aria-hidden="true"
            />
            <span>{{ cat.name }}</span>
            <ChevronDown
              :size="13"
              class="nav1__chev"
              :class="{ 'is-closed': !isExpanded(cat.id) }"
              aria-hidden="true"
            />
          </button>
        </h2>

        <ul :id="`workbench-courses-${cat.id}`" v-show="isExpanded(cat.id)" class="nav1__list">
          <li
            v-for="item in cat.items"
            :key="item.slug"
            class="nav2"
            :class="{ on: isOn(cat.id, item.slug) }"
          >
            <h3 class="nav2__title">
              <RouterLink
                class="nav2__link"
                :title="item.desc"
                :to="workbenchLocation(cat.id, item.slug)"
                @click="closeOnMobile"
              >
                <span class="nav2__name">{{ item.name }}</span>
                <span
                  class="nav2__mode"
                  :class="{ 'nav2__mode--guided': item.learningMode === 'guided' }"
                >
                  {{ algorithmModeLabel(item) }}
                </span>
              </RouterLink>
            </h3>
          </li>
        </ul>
      </div>

      <p v-if="!filtered.length" class="side__empty">没有匹配的算法</p>

      <p class="side__help">
        没有找到想要的算法？
        <RouterLink :to="{ name: 'editor' }" class="side__help-link"
          >使用自定义代码转动画</RouterLink
        >
      </p>
    </nav>
  </aside>
</template>

<style scoped>
.side {
  display: flex;
  flex-direction: column;
  width: var(--aside-w);
  flex: none;
  height: 100%;
  background: var(--bg1);
  border-right: 1px solid var(--border);
  min-height: 0;
}

.side__top {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px 6px 20px;
  flex: none;
}

.side__search {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.side__search-icon {
  position: absolute;
  left: 9px;
  color: var(--text3);
  pointer-events: none;
}

.side__search-input {
  width: 100%;
  height: 30px;
  padding: 0 24px 0 28px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--bg2);
  font-size: 13px;
  outline: none;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.side__search-input::placeholder {
  color: var(--text3);
}

.side__search-input:focus {
  background: var(--bg1);
  border-color: var(--primary);
}

.side__clear {
  position: absolute;
  right: 6px;
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  color: var(--text3);
  background: var(--border);
}

.side__close {
  display: none;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 5px;
  color: var(--text3);
}

.side__body {
  flex: 1;
  overflow-y: auto;
  padding: 0 10px 30px 20px;
}

.nav1__icon {
  flex: none;
  color: var(--primary);
  opacity: 0.72;
}

.nav1__head {
  margin: 0;
}

.nav1__toggle {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: flex-start;
  gap: 5px;
  margin: 0;
  padding: 20px 0 6px;
  font-size: 16px;
  font-weight: 700;
  color: var(--text1);
  cursor: pointer;
  user-select: none;
}

.nav1__toggle:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: -2px;
  border-radius: var(--radius-xs);
}

.nav1__chev {
  color: var(--text3);
  transition: transform 0.25s ease;
}

.nav1__chev.is-closed {
  transform: rotate(-90deg);
}

.nav1__list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.nav2 {
  position: relative;
  padding-left: 10px;
  transition: background-color 0.3s ease-in-out;
}

.nav2:hover,
.nav2.on {
  background-color: rgba(var(--primary-rgb), 0.1);
}

/* 选中：左 5px 蓝条，右圆角 —— 图码用 h3:after 定位 left:-30px */
.nav2.on::after {
  content: '';
  position: absolute;
  left: -30px;
  top: 0;
  width: 5px;
  height: 100%;
  background: var(--primary);
  border-top-right-radius: 5px;
  border-bottom-right-radius: 5px;
}

.nav2__title {
  margin: 0;
  padding: 0;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
}

.nav2__link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 8px 6px 8px 0;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  color: var(--text2);
  text-align: left;
  text-decoration: none;
  transition:
    color 0.25s ease,
    font-weight 0.2s ease;
}

.nav2__name {
  overflow-wrap: anywhere;
}

.nav2__mode {
  flex: none;
  font-size: 12px;
  font-weight: 400;
  color: var(--text2);
}

.nav2__mode--guided {
  color: var(--primary-deep);
  font-weight: 600;
}

.nav2:hover .nav2__link,
.nav2.on .nav2__link {
  color: var(--text1);
  font-weight: 700;
}

.nav2__link:hover .nav2__name {
  text-decoration: underline;
}

.side__empty {
  padding: 20px 0;
  font-size: 13px;
  color: var(--text3);
}

.side__help {
  margin: 26px 0 0;
  padding-top: 14px;
  border-top: 1px solid var(--border);
  font-size: 12px;
  line-height: 20px;
  color: var(--text3);
}

.side__help-link {
  color: var(--primary);
}

@media not all and (max-width: 900px) {
  .side {
    transition:
      margin-left 220ms ease,
      visibility 0s;
  }
  .side.side--collapsed {
    margin-left: calc(-1 * var(--aside-w));
    visibility: hidden;
    pointer-events: none;
    transition-delay: 0s, 220ms;
  }
}
@media (max-width: 900px) {
  .side {
    position: fixed;
    top: var(--header-h);
    left: 0;
    bottom: 0;
    height: auto;
    z-index: 25;
    transform: translateX(-100%);
    visibility: hidden;
    pointer-events: none;
    transition:
      transform 0.28s ease,
      visibility 0s linear 0.28s;
    box-shadow: 4px 0 24px rgba(0, 0, 0, 0.12);
  }

  .side--open {
    transform: translateX(0);
    visibility: visible;
    pointer-events: auto;
    transition-delay: 0s;
  }

  .side__close {
    display: grid;
  }

  .nav2.on::after {
    left: -20px;
  }
}

@media (max-width: 720px) {
  .side {
    bottom: calc(64px + env(safe-area-inset-bottom));
  }
}
</style>
