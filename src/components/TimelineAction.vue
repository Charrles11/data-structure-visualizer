<script setup lang="ts">
import { RotateCcw } from 'lucide-vue-next'
defineProps<{ speed?: number; disabled?: boolean }>()
const emit = defineEmits<{ reset: []; speed: [value: number] }>()
const rates = [0.5, 1, 1.5, 2]
</script>
<template>
  <button
    v-if="speed !== undefined"
    class="timeline-action rate"
    type="button"
    :aria-label="'切换倍速，当前 ' + speed + '×'"
    title="切换倍速"
    @click="emit('speed', rates[(rates.indexOf(speed) + 1) % rates.length])"
  >
    {{ speed }}×
  </button>
  <button
    v-else
    class="timeline-action"
    type="button"
    aria-label="回到起点"
    title="回到起点并暂停"
    :disabled="disabled"
    @click="emit('reset')"
  >
    <RotateCcw :size="17" aria-hidden="true" /><span>回到起点</span>
  </button>
</template>
<style scoped>
button.timeline-action {
  display: inline-flex;
  position: relative;
  align-items: center;
  justify-content: center;
  flex: none;
  gap: 5px;
  min-width: 44px;
  min-height: 28px;
  padding: 3px 5px;
  border: 0;
  border-radius: var(--radius-xs);
  color: var(--text2);
  background: transparent;
  font-size: 13px;
  white-space: nowrap;
}
button.rate {
  background: var(--primary-soft);
  color: var(--primary-deep);
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
button.timeline-action:hover:not(:disabled) {
  background: var(--hover);
  color: var(--primary);
}
button.timeline-action:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 1px;
}
button.timeline-action:disabled {
  opacity: 0.45;
}
@media (max-width: 1150px) {
  .timeline-action span {
    display: none;
  }
}
@media (pointer: coarse) {
  .timeline-action::before {
    content: '';
    position: absolute;
    inset: 50% 0 auto;
    height: 44px;
    transform: translateY(-50%);
  }
}
</style>
