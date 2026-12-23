<script setup>
import { ref, defineAsyncComponent, watch, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { CircleHelp, ArrowRight } from 'lucide-vue-next'
import { appStorage } from '@/lib/appStorage'
const props = defineProps({ home: Boolean })
const Tour = defineAsyncComponent(() => import('./BubbleTour.vue'))
const router = useRouter(),
  route = useRoute()
const active = ref(false),
  trigger = ref(),
  hint = ref(false)
const key = 'tuzhan.tour.seen'
let timer
function dismiss() {
  hint.value = false
  clearTimeout(timer)
  appStorage.setItem(key, '1')
}
watch(
  () => route.path,
  () => {
    clearTimeout(timer)
    if (!props.home && !appStorage.getItem(key)) {
      hint.value = true
      timer = setTimeout(dismiss, 6000)
    }
  },
  { immediate: true },
)
async function start() {
  if (active.value || document.querySelector('dialog[open]')) return
  dismiss()
  window.dispatchEvent(new Event('tuzhan:inspect'))
  const hash = route.hash === '#try-bubble' ? '#try-again' : '#try-bubble'
  if (await router.push({ path: route.path, query: route.query, hash })) return
  active.value = true
}
watch(
  () => route.fullPath,
  () => {
    if (active.value) {
      active.value = false
      trigger.value?.focus({ preventScroll: true })
    }
  },
)
onBeforeUnmount(() => clearTimeout(timer))
</script>
<template>
  <button
    ref="trigger"
    type="button"
    :class="home ? 'try' : 'help'"
    :aria-label="home ? '第一次用？跟我操作' : '新手操作引导'"
    @click="start"
  >
    <template v-if="home">第一次用？跟我操作 <ArrowRight :size="15" /></template>
    <template v-else><CircleHelp :size="19" /><span v-if="hint">用 1 分钟试试操作</span></template>
  </button>
  <Teleport to="body"><Tour v-if="active" :home="home" @close="router.back()" /></Teleport>
</template>
<style scoped>
button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 40px;
  font-size: 14px;
  color: var(--primary-deep);
  cursor: pointer;
  background: none;
  border: 0;
}
.try:hover {
  text-decoration: underline;
}
.help {
  width: 40px;
  border-radius: 50%;
  color: var(--text2);
  position: relative;
}
.help:hover {
  background: var(--primary-soft);
  color: var(--primary-deep);
}
span {
  position: absolute;
  right: 36px;
  white-space: nowrap;
  font-size: 12px;
  color: var(--primary-deep);
  background: var(--primary-soft);
  border-radius: 6px;
  padding: 5px 8px;
}
@media (max-width: 1150px) {
  span {
    display: none;
  }
}
</style>
