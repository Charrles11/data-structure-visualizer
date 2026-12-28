<script setup>
import { ref, computed, nextTick, onBeforeUnmount, watch } from 'vue'
import { ChevronDown, Check } from 'lucide-vue-next'
const props = defineProps({ options: { type: Object, required: true } })
const value = defineModel({ type: String, required: true })
const keys = computed(() => Object.keys(props.options))
const active = ref(0),
  button = ref(),
  menu = ref(),
  opened = ref(false)
defineExpose({
  focus: (options) => button.value.focus(options),
  scrollIntoView: (options) => button.value.scrollIntoView(options),
})
function position() {
  const box = button.value.getBoundingClientRect()
  if (box.bottom <= 0 || box.top >= window.innerHeight) {
    opened.value = false
    return
  }
  const below = window.innerHeight - box.bottom - 12
  const above = box.top - 12
  // 短横屏用两列容纳全部选项，优先让下方的课程名称保持可见。
  const wide = window.matchMedia('(min-width: 901px) and (max-height: 500px)').matches
  const up = wide ? above >= 132 || above > below : below < 276 && above > below
  const width = wide ? 224 : 154
  Object.assign(menu.value.style, {
    left: Math.max(6, Math.min(box.right - width, window.innerWidth - width - 6)) + 'px',
    top: up ? 'auto' : box.bottom + 6 + 'px',
    bottom: up ? window.innerHeight - box.top + 6 + 'px' : 'auto',
    maxHeight: Math.max(0, up ? above : below) + 'px',
  })
}
function outside(e) {
  if (!button.value.contains(e.target) && !menu.value.contains(e.target)) opened.value = false
}
function detach() {
  window.removeEventListener('pointerdown', outside, true)
  window.removeEventListener('focusin', outside, true)
  window.removeEventListener('resize', position)
  window.removeEventListener('scroll', position, true)
}
watch(opened, (v) => {
  if (!v) return detach()
  active.value = keys.value.indexOf(value.value)
  position()
  nextTick(() => menu.value?.children[active.value]?.scrollIntoView({ block: 'nearest' }))
  window.addEventListener('pointerdown', outside, true)
  window.addEventListener('focusin', outside, true)
  window.addEventListener('resize', position)
  window.addEventListener('scroll', position, true)
})
onBeforeUnmount(detach)
function choose(key) {
  value.value = key
  opened.value = false
  button.value.focus({ preventScroll: true })
}
function keysDown(e) {
  if (e.key === 'Tab') {
    opened.value = false
    return
  }
  if (e.key === 'Escape' && opened.value) {
    e.preventDefault()
    e.stopPropagation()
    opened.value = false
    return
  }
  if (!['ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter', ' '].includes(e.key)) return
  e.preventDefault()
  if (!opened.value) {
    opened.value = true
    return
  }
  if (e.key === 'Enter' || e.key === ' ') return choose(keys.value[active.value])
  const end = keys.value.length - 1
  active.value =
    e.key === 'Home'
      ? 0
      : e.key === 'End'
        ? end
        : Math.max(0, Math.min(end, active.value + (e.key === 'ArrowUp' ? -1 : 1)))
  nextTick(() => menu.value?.children[active.value]?.scrollIntoView({ block: 'nearest' }))
}
</script>
<template>
  <button
    ref="button"
    type="button"
    class="picker"
    role="combobox"
    aria-label="学习状态"
    aria-controls="status-options"
    aria-haspopup="listbox"
    :aria-expanded="opened"
    :aria-activedescendant="opened ? 'status-' + active : undefined"
    :value="value"
    @keydown="keysDown"
    @click="opened = !opened"
  >
    {{ options[value] }}<ChevronDown :size="15" />
  </button>
  <Teleport to="body">
    <ul
      ref="menu"
      v-show="opened"
      id="status-options"
      role="listbox"
      aria-label="可选状态"
      @mousedown.prevent
    >
      <li
        v-for="(key, i) in keys"
        :id="'status-' + i"
        :key="key"
        role="option"
        :aria-selected="key === value"
        :class="{ current: active === i }"
        @pointermove="active = i"
        @click="choose(key)"
      >
        {{ options[key] }}<Check v-if="value === key" :size="16" />
      </li>
    </ul>
  </Teleport>
</template>
<style scoped>
button.picker.picker {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  border: 0;
  color: var(--text1);
  background: transparent;
}
button.picker.picker:is(:hover, [aria-expanded='true']) {
  background: var(--primary-soft);
  color: var(--primary-deep);
}
.picker:focus:not(:focus-visible) {
  outline: none;
  box-shadow: none;
}
.picker[aria-expanded='true'] svg {
  transform: rotate(180deg);
}
ul {
  position: fixed;
  z-index: 2000;
  overflow: auto;
  background: var(--bg2);
  color: var(--text1);
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: var(--shadow-lg);
  width: 154px;
  padding: 5px;
  margin: 0;
  font-size: 14px;
}
li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 40px;
  padding: 0 10px;
  border-radius: 7px;
  cursor: pointer;
}
.current {
  color: var(--primary-deep);
  background: var(--primary-soft);
}
@media (min-width: 901px) and (max-height: 500px) {
  ul {
    display: grid;
    grid-template-columns: 1fr 1fr;
    width: 224px;
  }
}
@media (pointer: coarse) and (min-height: 501px) {
  li {
    min-height: 44px;
  }
}
.picker svg {
  transition: transform 150ms ease-out;
}
@media (hover: none) {
  button.picker.picker:hover:not([aria-expanded='true']) {
    background: transparent;
    color: var(--text1);
  }
}
</style>
