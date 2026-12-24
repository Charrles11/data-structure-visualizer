<script setup>
import { computed } from 'vue'
import { usePlayerStore } from '@/stores/player'
const emit = defineEmits(['close'])
const player = usePlayerStore()
const operations = computed(() =>
  typeof player.values[0] === 'string'
    ? player.frames.flatMap((f, i) => (f.operation?.first === i ? [f.operation] : []))
    : [],
)
function jump(event) {
  const el = event.target
  if (!el.value) return
  player.pause()
  player.seek(Number(el.value))
  el.value = ''
  emit('close')
}
</script>
<template>
  <select v-if="operations.length" aria-label="回看操作" @change="jump">
    <option value="">回看已应用操作</option>
    <option v-for="op in operations" :key="op.first" :value="op.first">
      {{ op.index + 1 }} · {{ op.label }}
    </option>
  </select>
</template>
<style scoped>
select {
  flex: none;
  position: sticky;
  left: 0;
  z-index: 1;
  max-width: 100%;
  font: inherit;
  color: var(--text1);
  background: var(--bg2);
  border: 1px solid var(--border);
  border-radius: 5px;
  padding: 4px;
}
</style>
