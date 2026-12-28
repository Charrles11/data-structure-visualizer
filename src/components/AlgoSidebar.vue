<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ChevronDown, CircleX, Search, X } from 'lucide-vue-next'
import { catIcon } from '@/lib/catIcons'
import { algorithmModeLabel, categories, matchesAlgorithm } from '@/data/algorithms'
import { workbenchLocation } from '@/router/locations'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const ui = useUiStore()

const panel = ref(null)
const menu = ref(null)
const searchInput = ref(null)
const keyword = ref('')
const collapsed = ref(new Set())
const searchCollapsed = ref(new Set())
const closeButton = ref(null)
const searching = computed(() => Boolean(keyword.value.trim()))
const currentCollapsed = computed(() => (searching.value ? searchCollapsed.value : collapsed.value))
const isExpanded = (catId) => !currentCollapsed.value.has(catId)
const media = globalThis.matchMedia?.('(max-width: 900px)')
const mobile = ref(media?.matches ?? false)
const visible = computed(() =>
  mobile.value ? ui.sidebarOpen : ui.desktopSidebarVisible(route.params.slug),
)

function syncLayout() {
  mobile.value = media.matches
}

// 只滚动目录。当前行已可见时保留位置，主动收起分组后则定位到分组名。
function revealCurrent() {
  const list = menu.value
  if (!visible.value || !list || searching.value) return
  const row = list.querySelector('.nav2.on')
  const heading = row?.closest('.nav1')?.querySelector('button')
  const target = row?.offsetHeight ? row : heading
  if (!target) return
  const frame = list.getBoundingClientRect()
  const item = target.getBoundingClientRect()
  if (item.top >= frame.top && item.bottom <= frame.bottom) return
  const groupTop = heading.getBoundingClientRect().top
  // 高度足够时同时露出分类标题，横屏只保留当前行及相邻课程。
  const start =
    item.bottom - groupTop <= frame.height
      ? groupTop
      : item.top - Math.max(0, (frame.height - item.height) / 2)
  list.scrollTop += start - frame.top
  // 滚到末组会被浏览器限制在列表末端，向上补齐被截断的首行。
  const first = document
    .elementFromPoint(frame.left + frame.width / 2, frame.top + 1)
    ?.closest('.nav2__link, .nav1__toggle')
  if (first && list.contains(first)) {
    const clipped = frame.top - first.getBoundingClientRect().top
    if (clipped > 0 && target.getBoundingClientRect().bottom + clipped <= frame.bottom) {
      list.scrollTop -= clipped
    }
  }
}

let sizes
onMounted(() => {
  sizes = new ResizeObserver(revealCurrent)
  media?.addEventListener('change', syncLayout)
  sizes.observe(menu.value)
})
onBeforeUnmount(() => {
  sizes?.disconnect()
  media?.removeEventListener('change', syncLayout)
})

watch(keyword, () => searchCollapsed.value.clear())
watch(
  keyword,
  () => {
    if (searching.value) menu.value.scrollTop = 0
    else revealCurrent()
  },
  { flush: 'post' },
)
watch(() => route.params.slug, revealCurrent, { flush: 'post' })
watch(visible, (open) => {
  if (!open && panel.value?.contains(document.activeElement)) {
    document.getElementById('workbench-sidebar-toggle')?.focus({ preventScroll: true })
  }
})
watch(
  visible,
  (open) => {
    if (!open) return
    revealCurrent()
    if (mobile.value) closeButton.value?.focus({ preventScroll: true })
    else if (document.activeElement?.matches('#workbench-sidebar-toggle:focus-visible'))
      searchInput.value?.focus({ preventScroll: true })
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
  if (state.has(catId)) {
    state.delete(catId)
    if (catId === route.params.category) nextTick(revealCurrent)
  } else state.add(catId)
}

function clearSearch() {
  keyword.value = ''
  searchInput.value?.focus()
}

function dismiss(event) {
  if (event.isComposing) return
  event.stopPropagation()
  if (mobile.value) ui.closeSidebar()
  else ui.toggleDesktopSidebar(route.params.slug)
}
</script>

<template>
  <div
    class="side-shade"
    :class="{ 'side-shade--open': ui.sidebarOpen }"
    aria-hidden="true"
    @pointerdown.prevent
    @click="ui.closeSidebar"
  />
  <aside
    ref="panel"
    id="workbench-course-sidebar"
    class="side"
    :inert="!visible"
    :class="{
      'side--open': ui.sidebarOpen,
      'side--collapsed': !ui.desktopSidebarVisible(route.params.slug),
    }"
    @keydown.esc="dismiss"
  >
    <div class="side__top">
      <div class="side__search">
        <Search :size="16" class="side__search-icon" aria-hidden="true" />
        <input
          ref="searchInput"
          v-model="keyword"
          class="side__search-input"
          type="text"
          placeholder="搜索算法"
          aria-label="搜索算法"
        />
        <button
          v-if="keyword"
          type="button"
          class="side__clear"
          @click="clearSearch"
          aria-label="清空"
        >
          <CircleX :size="16" aria-hidden="true" />
        </button>
      </div>
      <button
        ref="closeButton"
        type="button"
        class="side__close"
        @click="ui.closeSidebar"
        aria-label="关闭目录"
      >
        <X :size="18" aria-hidden="true" />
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
              :size="16"
              :stroke-width="1.9"
              class="nav1__icon"
              aria-hidden="true"
            />
            <span>{{ cat.name }}</span>
            <ChevronDown
              :size="16"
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
                :title="`${algorithmModeLabel(item)} · ${item.desc}`"
                :aria-label="`${item.name} · ${algorithmModeLabel(item)}${item.learningMode === 'guided' ? ' · 可预测' : ''}`"
                :to="workbenchLocation(cat.id, item.slug)"
                @click="ui.closeSidebar"
              >
                <span class="nav2__name">{{ item.name }}</span>
                <span v-if="item.learningMode === 'guided'" class="nav2__mode">可预测</span>
              </RouterLink>
            </h3>
          </li>
        </ul>
      </div>

      <p v-if="!filtered.length" class="side__empty" role="status">没有匹配的算法</p>

      <p class="side__help">
        <RouterLink :to="{ name: 'editor' }" class="side__help-link">用自定义代码演示</RouterLink>
      </p>
    </nav>
  </aside>
</template>

<style scoped>
.side-shade {
  display: none;
}
.side {
  --target: 36px;
  display: flex;
  flex-direction: column;
  width: var(--aside-w);
  flex: none;
  height: 100%;
  min-height: 0;
  background: var(--directory-bg);
  border-right: 1px solid var(--directory-line);
}

.side__top {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 12px;
  border-bottom: 1px solid var(--directory-line);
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
  left: 12px;
  color: var(--directory-sub);
  pointer-events: none;
}

.side__search-input {
  width: 100%;
  height: var(--target);
  padding: 0 var(--target) 0 36px;
  border: none;
  border-radius: var(--radius-xs);
  background: var(--directory-field);
  font-size: 14px;
  color: var(--text1);
}
.side__search-input::placeholder {
  color: var(--directory-sub);
}
.side__search-input:focus {
  outline: 2px solid var(--primary-deep);
  outline-offset: 1px;
}
.side__clear,
.side__close {
  flex: none;
  display: grid;
  place-items: center;
  width: var(--target);
  height: var(--target);
  border-radius: var(--radius-xs);
  color: var(--directory-sub);
}
.side__clear {
  position: absolute;
  right: 0;
}
.side__close {
  display: none;
}

.side__body {
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 8px 8px 20px;
  scroll-padding-block: 4px;
}
.nav1 + .nav1 {
  margin-top: 12px;
}
.nav1__head,
.nav2__title,
.nav1__list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.nav1__toggle,
.nav2__link,
.side__help-link {
  display: flex;
  width: 100%;
  min-height: var(--target);
  align-items: center;
  border-radius: var(--radius-xs);
  gap: 8px;
  padding: 8px 10px;
  text-align: left;
  font-size: 14px;
  line-height: 20px;
}

.nav1__toggle {
  font-weight: 600;
  color: var(--text1);
}
.nav1__icon,
.nav1__chev {
  flex: none;
  color: var(--directory-sub);
}
.nav1__chev {
  margin-left: auto;
  transition: transform 160ms ease-out;
}
.nav1__chev.is-closed {
  transform: rotate(-90deg);
}

.nav2__link {
  position: relative;
  padding-left: 34px;
  font-weight: 400;
  color: var(--text2);
  text-decoration: none;
}
.nav2__name {
  overflow-wrap: anywhere;
}
.nav2__mode {
  flex: none;
  margin-left: auto;
  font-size: 12px;
  font-weight: 500;
  color: var(--primary-deep);
}

.side :is(button, a) {
  transition:
    background-color 140ms ease-out,
    color 140ms ease-out;
}
.side :is(button, a):focus-visible {
  outline: 2px solid var(--primary-deep);
  outline-offset: -2px;
}
@media (hover: hover) and (pointer: fine) {
  .side :is(button, a):hover {
    color: var(--text1);
    background-color: var(--directory-field);
  }
  .side .side__clear:hover {
    background-color: var(--directory-line);
  }
}
.side .nav2.on .nav2__link {
  color: var(--primary-deep);
  background-color: color-mix(in srgb, var(--primary-deep) 10%, var(--directory-bg));
  font-weight: 600;
}
.nav2.on .nav2__link::before {
  content: '';
  position: absolute;
  left: 16px;
  width: 3px;
  height: 16px;
  border-radius: 2px;
  background: currentColor;
}

.side__empty {
  padding: 20px 10px;
  font-size: 14px;
  color: var(--directory-sub);
}
.side__help {
  margin: 16px 0 0;
  padding-top: 8px;
  border-top: 1px solid var(--directory-line);
}
.side__help-link {
  color: var(--primary-deep);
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
  .side-shade {
    display: block;
    position: fixed;
    inset: var(--header-h) 0 0;
    z-index: 24;
    background: rgb(10 12 20 / 32%);
    opacity: 0;
    pointer-events: none;
    transition: opacity 180ms ease-out;
  }
  .side-shade--open {
    opacity: 1;
    pointer-events: auto;
  }
  .side {
    --target: 44px;
    position: fixed;
    top: var(--header-h);
    left: 0;
    bottom: 0;
    width: min(86vw, 304px);
    height: auto;
    z-index: 25;
    transform: translateX(-100%);
    visibility: hidden;
    pointer-events: none;
    transition:
      transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1),
      visibility 0s linear 220ms;
    box-shadow: 4px 0 24px rgb(0 0 0 / 12%);
  }
  .side--open {
    transform: translateX(0);
    visibility: visible;
    pointer-events: auto;
    transition-delay: 0s;
  }
  .side__top {
    padding: 8px 8px 8px 12px;
  }
  .side__close {
    display: grid;
  }
  .side__search-input {
    font-size: 16px;
  }
}
@media (max-width: 720px) {
  .side-shade,
  .side {
    bottom: calc(64px + env(safe-area-inset-bottom));
  }
}
.wb--still .side-shade,
.wb--still .side :is(button, a, .nav1__chev) {
  transition: none;
}
</style>
