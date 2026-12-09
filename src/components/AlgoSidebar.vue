<script setup>
/**
 * 算法目录侧栏 —— 对齐图码 .c-algorithms-aside
 * 实测值：宽 250（min）~300（max）/ 一级 16px·700·padding 20px 0 6px
 * 二级 14px·line-height 20px·a padding 8px 0·默认 opacity .7
 * 选中：背景 rgba(primary,.1) + 左侧 5px 蓝条（右圆角 5px）
 */
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ChevronDown, Search, X } from 'lucide-vue-next'
import { catIcon } from '@/lib/catIcons'
import { algorithmModeLabel, categories, matchesAlgorithm } from '@/data/algorithms'
import { workbenchLocation } from '@/router/locations'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const ui = useUiStore()

const keyword = ref('')
const searchInput = ref(null)
const collapsed = ref(new Set())
const searching = computed(() => Boolean(keyword.value.trim()))

const filtered = computed(() => {
  if (!searching.value) return categories
  return categories
    .map((c) => ({
      ...c,
      items: c.items.filter((item) => matchesAlgorithm(item, keyword.value)),
    }))
    .filter((c) => c.items.length)
})

function clearSearch() {
  keyword.value = ''
  searchInput.value?.focus()
}

function isOn(catId, slug) {
  return route.params.category === catId && route.params.slug === slug
}

function toggle(catId) {
  const next = new Set(collapsed.value)
  if (next.has(catId)) next.delete(catId)
  else next.add(catId)
  collapsed.value = next
}

function closeOnMobile() {
  if (window.innerWidth <= 900) ui.sidebarOpen = false
}
</script>

<template>
  <aside id="workbench-course-sidebar" class="side" :class="{ 'side--open': ui.sidebarOpen }">
    <div class="side__top">
      <div class="side__search">
        <Search :size="13" class="side__search-icon" aria-hidden="true" />
        <input
          ref="searchInput"
          v-model="keyword"
          class="side__search-input"
          type="search"
          placeholder="搜索课程"
          aria-label="搜索课程"
        />
        <button v-if="keyword" type="button" class="side__clear" @click="clearSearch" aria-label="清除搜索">
          <X :size="14" aria-hidden="true" />
        </button>
      </div>
      <button class="side__close" @click="ui.sidebarOpen = false" aria-label="关闭目录">
        <X :size="16" />
      </button>
    </div>

    <nav class="side__body" aria-label="算法目录">
      <div v-for="cat in filtered" :key="cat.id" class="nav1">
        <h2 class="nav1__head">
          <button
            type="button"
            class="nav1__toggle"
            :aria-expanded="searching || !collapsed.has(cat.id)"
            :aria-controls="`sidebar-courses-${cat.id}`"
            :disabled="searching"
            @click="toggle(cat.id)"
          >
            <component :is="catIcon(cat.id)" :size="14" :stroke-width="1.9" class="nav1__icon" aria-hidden="true" />
            <span>{{ cat.name }}</span>
            <ChevronDown v-if="!searching" :size="13" class="nav1__chev" :class="{ 'is-closed': collapsed.has(cat.id) }" aria-hidden="true" />
          </button>
        </h2>

        <ul v-show="searching || !collapsed.has(cat.id)" :id="`sidebar-courses-${cat.id}`" class="nav1__list">
          <li v-for="item in cat.items" :key="item.slug" class="nav2" :class="{ on: isOn(cat.id, item.slug) }">
            <h3 class="nav2__title">
              <RouterLink class="nav2__link" :title="item.desc" :to="workbenchLocation(cat.id, item.slug)" @click="closeOnMobile">
                <span>{{ item.name }}</span>
                <span class="nav2__mode" :class="{ 'nav2__mode--guided': item.learningMode === 'guided' }">
                  {{ algorithmModeLabel(item) }}
                </span>
              </RouterLink>
            </h3>
          </li>
        </ul>
      </div>

      <div v-if="!filtered.length" class="side__empty">
        <p role="status">没有匹配的课程。</p>
        <button type="button" class="side__reset" @click="clearSearch">清除搜索</button>
      </div>

      <p class="side__help">
        没有找到想要的算法？
        <RouterLink :to="{ name: 'editor' }" class="side__help-link">使用自定义代码转动画</RouterLink>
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
  height: 36px;
  padding: 0 38px 0 28px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--bg2);
  font-size: 13px;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.side__search-input::-webkit-search-cancel-button {
  display: none;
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
  right: 0;
  display: grid;
  place-items: center;
  width: 36px;
  height: 100%;
  border-radius: 5px;
  color: var(--text2);
}

.side__clear:hover {
  color: var(--text1);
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
  align-items: center;
  gap: 5px;
  width: 100%;
  padding: 20px 0 6px;
  font-size: 16px;
  font-weight: 700;
  color: var(--text1);
  cursor: pointer;
  user-select: none;
}

.nav1__toggle:disabled {
  opacity: 1;
  cursor: default;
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
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  width: 100%;
  padding: 8px 0;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  color: var(--text1);
  opacity: 0.7;
  text-align: left;
  text-decoration: none;
  transition: opacity 0.25s ease, font-weight 0.2s ease;
}

.nav2:hover .nav2__link,
.nav2.on .nav2__link {
  opacity: 1;
  font-weight: 700;
}

.nav2__link:hover {
  text-decoration: underline;
}

.nav2__mode {
  color: var(--text2);
  font-size: 12px;
  font-weight: 400;
  line-height: 1.4;
}

.nav2__mode--guided {
  color: var(--text1);
  font-weight: 600;
}

.side__empty {
  margin-top: 16px;
  font-size: 14px;
  color: var(--text2);
}

.side__empty p {
  margin: 0;
}

.side__reset {
  min-height: 44px;
  color: var(--text1);
  text-decoration: underline;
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
    transition: transform 0.28s ease, visibility 0s linear 0.28s;
    box-shadow: 4px 0 24px rgba(0, 0, 0, 0.12);
  }

  .side--open {
    transform: translateX(0);
    visibility: visible;
    transition-delay: 0s;
  }

  .side__search-input {
    height: 44px;
    padding-right: 46px;
    font-size: 16px;
  }

  .side__clear {
    width: 44px;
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
