<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Search } from 'lucide-vue-next'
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
  const commands = [
    { name: '打开算法目录', to: { name: 'home' } },
    { name: '打开练习与记录', to: { name: 'practice' } },
    { name: '打开代码编辑器', to: { name: 'editor' } },
    { name: '切换深浅主题', run: () => ui.toggleTheme() },
    {
      name: ui.reduceMotion ? '恢复动画' : '减少动画',
      run: () => ui.setReducedMotion(!ui.reduceMotion),
    },
  ].filter((item) => item.name.includes(query.value.trim()))
  return [
    ...commands,
    ...allAlgorithms
      .filter((a) => matchesAlgorithm(a, query.value))
      .map((a) => ({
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
function search() {
  const input = document.getElementById('catalog-search')
  if (input) {
    input.scrollIntoView({ block: 'center' })
    input.focus({ preventScroll: true })
    return
  }
  open()
}
async function open() {
  if (document.querySelector('dialog[open]')) return
  opened.value = true
  window.dispatchEvent(new Event('tuzhan:inspect'))
  ui.closeSidebar()
  query.value = ''
  modal.value.querySelector('ul')?.scrollTo(0, 0)
  active.value = 0
  modal.value.showModal()
  await nextTick()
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
function move(direction) {
  const count = results.value.length
  if (!count) return
  active.value = (active.value + direction + count) % count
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
    title="搜索课程和操作 (Ctrl / ⌘ K)"
    aria-label="搜索课程和操作"
    @click="search"
  >
    <Search :size="19" />
  </button>
  <Teleport to="body">
    <dialog
      ref="modal"
      class="commands"
      @close="opened = modal.open"
      aria-label="课程和快捷操作"
      @click.self="modal.close()"
    >
      <div class="inner">
        <div class="bar">
          <Search :size="19" />
          <input
            ref="field"
            v-model="query"
            role="combobox"
            aria-expanded="true"
            aria-label="搜索课程和操作"
            aria-controls="cmd-list"
            :aria-activedescendant="results.length ? 'cmd-' + active : undefined"
            placeholder="输入算法名、简称或操作"
            @keydown.down.prevent="move(1)"
            @keydown.up.prevent="move(-1)"
            @keydown.enter.prevent="!$event.isComposing && choose(results[active])"
          />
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
            @mousemove="active = i"
          >
            {{ item.name }}<small>{{ item.category || '快捷操作' }}</small>
          </li>
        </ul>
        <p v-if="opened && !results.length">没有匹配结果，试试 BFS 或快排。</p>
      </div>
    </dialog>
  </Teleport>
</template>
<style scoped>
.trigger,
.bar,
.commands li {
  display: flex;
  align-items: center;
  gap: 8px;
}
.trigger {
  width: 40px;
  height: 40px;
  justify-content: center;
  background: transparent;
  border: 0;
  border-radius: 50%;
  color: var(--text2);
  cursor: pointer;
  transition:
    background 0.16s,
    color 0.16s;
}
.trigger:hover,
.trigger:active {
  color: var(--primary-deep);
  background: var(--primary-soft);
}
.commands {
  width: min(92vw, 540px);
  margin: 10dvh auto auto;
  padding: 0;
  border: 1px solid var(--border);
  color: var(--text1);
  background: var(--bg2);
  border-radius: 18px;
  box-shadow: var(--shadow-lg);
}
.commands::backdrop {
  background: rgb(14 16 38 / 0.45);
}
.inner {
  padding: 12px;
}
.bar {
  border-bottom: 1px solid var(--border);
  padding: 0 7px 8px;
}
.bar input {
  flex: 1;
  min-width: 0;
  font: inherit;
  border: none;
  background: none;
  color: inherit;
}
.bar button,
small {
  color: var(--text2);
}
.commands ul {
  padding: 0;
  margin: 6px 0 0;
  max-height: 55dvh;
  overflow: auto;
}
.commands li {
  justify-content: space-between;
  border-radius: 10px;
  padding: 9px;
  min-height: 44px;
  cursor: pointer;
}
.commands li[aria-selected='true'] {
  background: var(--primary-soft);
  outline: 1px solid var(--primary);
  outline-offset: -1px;
}
</style>
