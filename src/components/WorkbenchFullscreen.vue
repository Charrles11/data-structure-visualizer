<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { Fullscreen, Minimize } from 'lucide-vue-next'
const active = ref(false)
const failed = ref(false)
const button = ref(null)
function sync() {
  active.value = document.fullscreenElement?.contains(button.value) ?? false
}
async function toggle() {
  const stage = button.value.closest('[data-workbench-stage]')
  failed.value = false
  try {
    if (active.value) await document.exitFullscreen()
    else await stage.requestFullscreen()
  } catch {
    failed.value = true
  }
}
onMounted(() => {
  sync()
  document.addEventListener('fullscreenchange', sync)
})
onBeforeUnmount(() => document.removeEventListener('fullscreenchange', sync))
</script>
<template>
  <button
    ref="button"
    class="workbench-screen"
    type="button"
    :aria-pressed="active"
    :title="active ? '退出全屏' : '工作台全屏'"
    :aria-label="active ? '退出全屏' : '工作台全屏'"
    @click="toggle"
  >
    <component :is="active ? Minimize : Fullscreen" :size="17" aria-hidden="true" />
  </button>
  <small v-if="failed" role="status">浏览器未允许全屏</small>
</template>
<style scoped>
button.workbench-screen {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  color: var(--text1);
  background: var(--bg2);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 0;
  cursor: pointer;
}
button.workbench-screen:hover {
  background: var(--primary-soft);
  color: var(--primary-deep);
}
</style>
