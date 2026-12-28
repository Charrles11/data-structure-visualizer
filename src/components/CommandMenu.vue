<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  CircleX,
  Code2,
  LayoutGrid,
  Moon,
  NotebookPen,
  Search,
  Sun,
  Zap,
  ZapOff,
} from 'lucide-vue-next'
import { allAlgorithms, matchesAlgorithm } from '@/data/algorithms'
import { workbenchLocation } from '@/router/locations'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
const router = useRouter()
const modal = ref(null)
const opened = ref(false)
const field = ref(null)
const query = ref('')
const active = ref(0)
const results = computed(() => {
  const term = query.value.normalize('NFKC').trim().toLowerCase()
  const commands = [
    { name: '打开算法目录', icon: LayoutGrid, to: { name: 'home' } },
    { name: '打开练习与记录', icon: NotebookPen, to: { name: 'practice' } },
    { name: '打开代码编辑器', icon: Code2, to: { name: 'editor' } },
    { name: '切换深浅主题', icon: ui.theme === 'dark' ? Sun : Moon, run: () => ui.toggleTheme() },
    {
      name: ui.reduceMotion ? '恢复动画' : '减少动画',
      icon: ui.reduceMotion ? Zap : ZapOff,
      run: () => ui.setReducedMotion(!ui.reduceMotion),
    },
  ].filter((item) => item.name.includes(term))
  // BFS 也出现在队列的简介中，标题和简称直接命中的课程优先。
  const direct = (item) => item.slug === term || item.name.toLowerCase().includes(term)
  const courses = allAlgorithms.filter((item) => matchesAlgorithm(item, term))
  if (term) courses.sort((a, b) => Number(direct(b)) - Number(direct(a)))
  return [
    ...commands,
    ...courses.map((a) => ({
      name: a.name,
      category: a.categoryName,
      to: workbenchLocation(a.category, a.slug),
    })),
  ]
})
watch(query, () => {
  active.value = 0
  modal.value?.querySelector('ul')?.scrollTo(0, 0)
})
// 移动键盘只缩小可视区域时，也让结果在搜索栏下方独立滚动。
watch(opened, (visible, _, cleanup) => {
  const viewport = window.visualViewport
  if (!visible || !viewport) return
  function fit() {
    modal.value.style.setProperty('--visible-height', viewport.height + 'px')
    revealActive()
  }
  fit()
  viewport.addEventListener('resize', fit)
  cleanup(() => viewport.removeEventListener('resize', fit))
})
function search(event) {
  const input = document.getElementById('catalog-search')
  if (input) {
    input.scrollIntoView({ block: 'center' })
    input.focus({ preventScroll: true })
    return
  }
  // 触屏点按有时不会聚焦按钮。先设定原点，让原生 dialog 关闭时能返回。
  event.currentTarget.focus({ preventScroll: true })
  open()
}
async function open() {
  if (document.querySelector('dialog[open]')) return
  opened.value = true
  window.dispatchEvent(new Event('tuzhan:inspect'))
  ui.closeSidebar()
  query.value = ''
  active.value = 0
  modal.value.showModal()
  await nextTick()
  if (modal.value?.open) {
    field.value.focus()
    revealActive()
  }
}
function clearSearch() {
  query.value = ''
  field.value.focus()
}
function choose(item) {
  if (!item) return
  modal.value.close()
  if (item.run) item.run()
  else router.push(item.to)
}
function keydown(e) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !e.altKey && !e.isComposing) {
    e.preventDefault()
    if (modal.value.open) modal.value.close()
    else open()
  }
}
function navigate(event) {
  if (event.isComposing || event.keyCode === 229) return
  if (event.key === 'Enter') {
    event.preventDefault()
    choose(results.value[active.value])
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  const direction = event.key === 'ArrowDown' ? 1 : -1
  const count = results.value.length
  if (!count) return
  active.value = (active.value + direction + count) % count
  revealActive()
}
function revealActive() {
  modal.value.querySelector('#cmd-' + active.value)?.scrollIntoView({ block: 'nearest' })
}
onMounted(() => window.addEventListener('keydown', keydown))
onBeforeUnmount(() => window.removeEventListener('keydown', keydown))
</script>
<template>
  <button
    type="button"
    v-if="router.currentRoute.value.name !== 'home' || ui.searchOffscreen"
    class="trigger"
    :class="{ reduced: ui.reduceMotion }"
    :aria-haspopup="router.currentRoute.value.name === 'home' ? undefined : 'dialog'"
    title="搜索课程和操作 (Ctrl / ⌘ K)"
    aria-label="搜索课程和操作"
    @click="search"
  >
    <Search :size="19" aria-hidden="true" />
  </button>
  <Teleport to="body">
    <dialog
      ref="modal"
      class="commands"
      :class="{ reduced: ui.reduceMotion }"
      @close="opened = modal.open"
      aria-label="课程和快捷操作"
      @click.self="modal.close()"
    >
      <div class="inner">
        <div class="bar">
          <Search :size="19" aria-hidden="true" />
          <input
            ref="field"
            v-model="query"
            role="combobox"
            aria-autocomplete="list"
            autocomplete="off"
            enterkeyhint="search"
            aria-expanded="true"
            aria-label="搜索课程和操作"
            aria-controls="cmd-list"
            :aria-activedescendant="results.length ? 'cmd-' + active : undefined"
            placeholder="搜索课程或操作"
            @keydown="navigate"
          />
          <button
            v-if="query"
            type="button"
            aria-label="清空搜索"
            title="清空搜索"
            @click="clearSearch"
          >
            <CircleX :size="17" aria-hidden="true" />
          </button>
          <button type="button" @click="modal.close()">关闭</button>
        </div>
        <ul v-if="opened" id="cmd-list" role="listbox" aria-label="匹配结果">
          <li
            v-for="(item, i) in results"
            :id="'cmd-' + i"
            :key="item.name + i"
            role="option"
            :aria-selected="i === active"
            @click="choose(item)"
            :class="{ action: item.icon }"
            @mousemove="active = i"
          >
            <component v-if="item.icon" :is="item.icon" :size="17" aria-hidden="true" />
            {{ item.name }}
            <small v-if="item.category">{{ item.category }}</small>
          </li>
        </ul>
        <p v-if="opened && !results.length" role="status">没有匹配结果，试试 BFS 或快排。</p>
      </div>
    </dialog>
  </Teleport>
</template>
<style scoped>
.trigger,
.bar,
.bar button,
.commands li {
  display: flex;
  align-items: center;
}
.trigger,
.bar button {
  flex: none;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--directory-sub);
  font-size: 0.875rem;
}
@media (hover: hover) and (pointer: fine) {
  .trigger:hover,
  .bar button:hover {
    color: var(--primary-deep);
    background: var(--primary-soft);
  }
}
.trigger:active,
.bar button:active {
  color: var(--primary-deep);
  background: var(--primary-soft);
}
.commands {
  --gap: clamp(8px, 7dvh, 64px);
  --room: calc(var(--visible-height, 100dvh) - var(--gap) - 12px);
  width: min(calc(100% - 24px), 540px);
  max-width: none;
  max-height: var(--room);
  margin: var(--gap) auto auto;
  padding: 0;
  border: 1px solid var(--directory-line);
  color: var(--text1);
  background: var(--directory-bg);
  border-radius: 16px;
  box-shadow: var(--shadow-lg);
  overscroll-behavior: contain;
}
.commands::backdrop {
  background: rgb(12 13 20 / 0.46);
}
.inner {
  display: flex;
  flex-direction: column;
  max-height: calc(var(--room) - 2px);
}
.bar {
  flex: none;
  border-bottom: 1px solid var(--directory-line);
  padding: 6px 8px 6px 16px;
  color: var(--directory-sub);
}
.bar input {
  flex: 1;
  min-width: 0;
  padding: 6px 0;
  margin: 0 6px 0 10px;
  font: inherit;
  font-size: 1rem;
  border: none;
  background: none;
  color: var(--text1);
}
.bar input::placeholder {
  color: var(--directory-sub);
}
.bar input:focus-visible {
  outline: none;
}
.bar:has(input:focus-visible) {
  box-shadow: inset 0 -2px var(--primary);
}
.commands ul {
  padding: 6px;
  margin: 0;
  max-height: 462px;
  overflow: auto;
  overscroll-behavior: contain;
  scroll-padding: 6px;
}
.commands ul:empty {
  padding: 0;
}
.commands li {
  gap: 12px;
  padding: 9px 12px;
  border-radius: 9px;
  min-height: 44px;
  font-size: 0.9375rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.commands li svg {
  flex: none;
}
.commands small {
  max-width: 40%;
  margin-left: auto;
  flex: none;
  color: var(--directory-sub);
  font-size: 0.8125rem;
  text-align: right;
}
.action + li:not(.action) {
  margin-top: 10px;
  position: relative;
}
.action + li:not(.action)::before {
  content: '';
  position: absolute;
  inset: -6px 10px auto;
  border-top: 1px solid var(--directory-line);
}
.commands li[aria-selected='true'] {
  color: var(--primary-deep);
  background: var(--primary-soft);
}
.commands p {
  margin: 0;
  padding: 28px 12px;
  text-align: center;
  color: var(--directory-sub);
  font-size: 0.875rem;
  overflow: auto;
}
@media (max-width: 600px), (max-height: 480px) {
  .commands {
    --gap: max(10px, env(safe-area-inset-top));
  }
}
/* 避免全局减动时长触发高度的隐式过渡，切屏后按方向键仍应滚到选中项。 */
.commands,
.inner,
.commands ul {
  transition-property: none;
}
@media (prefers-reduced-motion: no-preference) {
  .trigger:not(.reduced),
  .commands:not(.reduced) button {
    transition:
      background-color 110ms ease-out,
      color 110ms ease-out;
  }
  .commands[open]:not(.reduced) {
    animation: reveal 150ms ease-out;
  }
}
@keyframes reveal {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}
</style>
