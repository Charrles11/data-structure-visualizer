<script setup>
import { computed, ref, useId, watch } from 'vue'
import { useUiStore } from '@/stores/ui'

const props = defineProps({ text: String, action: String, frame: Object, committedFrame: Object })
const ui = useUiStore()
const id = useId()
const local = ref(null)
const open = computed(() => local.value ?? ui.detailedSteps)
watch([() => props.committedFrame ?? props.frame, () => ui.detailedSteps], () => {
  local.value = null
})

// 整句保留动作和结果。错序、不可达等诊断和没有附加推导的步骤不折叠。
const brief = computed(() => {
  const text = props.text
  if (!props.action || ['skip', 'finish', 'done'].includes(props.action)) return text
  if (props.action === 'placePivot') {
    const { to, moved } = props.frame.action
    const value = props.frame.state.arr[to]
    return moved ? `基准 ${value} 归位到下标 ${to}。` : `基准 ${value} 已在下标 ${to}，无需交换。`
  }
  if (props.action === 'init' && props.frame.state?.kind === 'linked') return text
  const end = text.indexOf('。')
  return end < 0 ? text : text.slice(0, end + 1)
})
</script>
<template>
  <template v-if="brief !== text">
    <span :id="id">{{ open ? text : brief }}</span>
    <button
      type="button"
      class="why"
      :aria-controls="id"
      :aria-expanded="open"
      @click="local = !open"
    >
      {{ open ? '收起说明' : '为什么？' }}
    </button>
  </template>
  <template v-else>{{ text }}</template>
</template>
<style scoped>
button.why {
  font: inherit;
  color: var(--primary);
  font-weight: 600;
  padding: 0 4px;
  background: none;
  border: none;
  cursor: pointer;
  white-space: nowrap;
  min-height: 0;
}
.why:hover,
.why:focus-visible {
  text-decoration: underline;
}
</style>
