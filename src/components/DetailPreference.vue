<script setup>
import { useUiStore } from '@/stores/ui'
const ui = useUiStore()
</script>
<template>
  <label class="motion-choice">
    <input
      type="checkbox"
      :checked="ui.detailedSteps"
      @change="ui.setDetailedSteps($event.target.checked)"
    />
    始终展开详细说明
  </label>
</template>
