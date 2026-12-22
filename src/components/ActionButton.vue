<script setup lang="ts">
import type { Component } from 'vue'
defineProps<{
  icon: Component
  label: string
  disabled?: boolean
  caption?: 'always' | 'wide' | 'never'
}>()
</script>
<template>
  <button
    class="action-button"
    type="button"
    :title="label"
    :aria-label="label"
    :disabled="disabled"
  >
    <component :is="icon" :size="19" :stroke-width="1.8" aria-hidden="true" />
    <span v-if="caption !== 'never'" :class="{ 'wide-only': caption !== 'always' }">{{
      label
    }}</span>
  </button>
</template>
<style scoped>
.action-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  white-space: nowrap;
}
.action-button svg {
  flex: none;
}
.action-button:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
@media (max-width: 900px) {
  .wide-only {
    display: none;
  }
}
</style>
