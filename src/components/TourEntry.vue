<script setup>
import { ref, shallowRef, watch, onBeforeUnmount, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { CircleHelp, CirclePlay } from 'lucide-vue-next'
import { appStorage } from '@/lib/appStorage'
const props = defineProps({ home: Boolean })
const Tour = shallowRef()
const loading = ref(false)
const failure = ref()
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
  if (loading.value || active.value || document.querySelector('dialog[open]')) return
  dismiss()
  const source = route.fullPath
  const state = { tourSource: source }
  window.dispatchEvent(new CustomEvent('tuzhan:inspect', { detail: state }))
  loading.value = true
  try {
    Tour.value = (await import('./BubbleTour.vue')).default
  } catch {
    if (source === route.fullPath) failure.value?.showModal()
    return
  } finally {
    loading.value = false
  }
  if (!trigger.value || source !== route.fullPath) return
  const hash = route.hash === '#try-bubble' ? '#try-again' : '#try-bubble'
  if (await router.push({ path: route.path, query: route.query, hash, state })) return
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
onMounted(() => {
  // 刷新后弹窗已销毁，移除引导专用锚点，同时保留课程地址和筛选条件。
  if (route.hash !== '#try-bubble' && route.hash !== '#try-again') return
  const source = window.history.state?.tourSource
  if (source && window.history.state?.back === source && source === route.fullPath.split('#')[0]) {
    router.back()
  } else {
    router.replace({ path: route.path, query: route.query, hash: '' })
  }
})
onBeforeUnmount(() => clearTimeout(timer))
</script>
<template>
  <button
    ref="trigger"
    :aria-busy="loading"
    type="button"
    :class="home ? 'try' : 'help'"
    :aria-label="home ? '第一次用？跟我操作' : '新手操作引导'"
    @click="start"
  >
    <template v-if="home"><CirclePlay :size="17" aria-hidden="true" /> 新手引导</template>
    <template v-else><CircleHelp :size="19" /><span v-if="hint">用 1 分钟试试操作</span></template>
  </button>
  <Teleport to="body">
    <dialog ref="failure" aria-label="引导加载失败" @keydown.stop>
      <p>引导未能加载。请检查网络，刷新页面后重试。</p>
      <form method="dialog"><button class="btn btn--primary">返回</button></form>
    </dialog>
    <component :is="Tour" v-if="active" :home="home" @close="router.back()"
  /></Teleport>
</template>
<style scoped>
dialog {
  margin: auto;
  padding: 20px;
  color: var(--text1);
  background: var(--bg2);
  border: 1px solid var(--border);
  border-radius: 14px;
  max-width: 90vw;
}
dialog form {
  margin-top: 12px;
}
button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 44px;
  font-size: 14px;
  color: var(--primary-deep);
  cursor: pointer;
  background: none;
  border: 0;
}
.try {
  min-height: 44px;
  padding-inline: 8px;
  gap: 6px;
  color: var(--directory-sub);
  border-radius: var(--radius-xs);
}
.help {
  width: 44px;
  border-radius: 50%;
  color: var(--directory-sub);
  position: relative;
}
@media (hover: hover) and (pointer: fine) {
  .help:hover,
  .try:hover {
    background: var(--primary-soft);
    color: var(--primary-deep);
  }
}
.help:active,
.try:active {
  background: var(--primary-soft);
  color: var(--primary-deep);
}
span {
  position: absolute;
  right: 44px;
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
