<script setup>
defineProps({ slug: { type: String, required: true } })
</script>
<template>
  <svg
    class="course-art"
    viewBox="0 0 60 44"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linejoin="round"
    stroke-linecap="round"
  >
    <g v-if="slug === 'bfs'">
      <path d="M12 22 30 10 48 10M12 22 30 34 48 34M30 10 48 34" opacity=".6" />
      <g fill="currentColor">
        <circle cx="12" cy="22" r="6" />
        <circle cx="30" cy="10" r="4" />
        <circle cx="30" cy="34" r="4" />
      </g>
      <g fill="var(--bg2)">
        <circle cx="48" cy="10" r="4" />
        <circle cx="48" cy="34" r="4" />
      </g>
    </g>
    <g v-else-if="slug === 'linked-list-insert'">
      <rect x="4" y="8" width="12" height="12" rx="3" />
      <rect x="44" y="8" width="12" height="12" rx="3" />
      <path d="M16 14H44" stroke-dasharray="3 4" opacity=".45" />
      <path d="M10 20V31H23M37 31H50V21M19 27L23 31 19 35M46 25L50 21 54 25" />
      <rect x="24" y="25" width="12" height="12" rx="3" fill="currentColor" />
    </g>
    <g v-else fill="currentColor" stroke="none">
      <rect
        v-for="(h, i) in [13, 20, 26, 17, 31]"
        :key="i"
        :x="6 + i * 10"
        :y="38 - h"
        width="7"
        :height="h"
        rx="1.5"
        :opacity="i === 2 ? 1 : 0.45"
      />
      <path d="M25 4H34L29.5 10Z" />
    </g>
  </svg>
</template>
<style scoped>
.course-art {
  width: 54px;
  align-self: center;
  background: var(--primary-soft);
  color: var(--primary-deep);
  border-radius: var(--radius-sm);
  padding-block: 6px;
}
</style>
