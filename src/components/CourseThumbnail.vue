<script setup>
defineProps({ slug: { type: String, required: true } })
</script>
<template>
  <svg
    class="course-art"
    viewBox="0 0 128 100"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <g v-if="slug === 'bfs'">
      <g stroke-dasharray="2 5" opacity=".38" stroke-width="1.5">
        <path d="M28 6a46 46 0 0 1 0 88M84 1a86 86 0 0 1 0 98" />
      </g>
      <path d="M17 50 57 24V76L17 50M57 24 101 12M57 24 110 50 57 76 101 88" opacity=".55" />
      <circle cx="17" cy="50" r="17" stroke="none" fill="currentColor" opacity=".16" />
      <circle cx="17" cy="50" r="10" fill="currentColor" />
      <g class="frontier" fill="currentColor">
        <circle cx="57" cy="24" r="8" />
        <circle cx="57" cy="76" r="8" />
      </g>
      <g class="neighbors" fill="var(--wash)">
        <circle cx="101" cy="12" r="6.5" />
        <circle cx="110" cy="50" r="7" />
        <circle cx="101" cy="88" r="6.5" />
      </g>
    </g>
    <g v-else-if="slug === 'linked-list-insert'">
      <path d="M34 29H92M87 24 93 29 87 34" stroke-dasharray="3 5" opacity=".55" />
      <path
        d="M18 45V62Q18 74 30 74H45M39 68 45 74 39 80M81 74H98Q110 74 110 62V47M104 53 110 47 116 53"
      />
      <g fill="currentColor" fill-opacity=".11">
        <rect x="4" y="15" width="29" height="29" rx="7" />
        <rect x="95" y="15" width="29" height="29" rx="7" />
      </g>
      <circle cx="18.5" cy="29.5" r="3" fill="currentColor" />
      <circle cx="109.5" cy="29.5" r="3" fill="currentColor" />
      <g class="insert">
        <rect x="50" y="60" width="28" height="28" rx="7" fill="currentColor" />
        <path d="M58 74H70M64 68V80" stroke="var(--wash)" stroke-width="3" />
      </g>
    </g>
    <g v-else>
      <path d="M3 87H125" opacity=".32" />
      <g fill="currentColor" stroke="none">
        <rect
          v-for="(h, i) in [25, 40, 14, 65, 49, 32]"
          :key="i"
          :x="7 + i * 20"
          :y="82 - h"
          width="14"
          :height="h"
          rx="3"
          :opacity="i === 5 ? 1 : 0.32 + 0.18 * (i % 2)"
        />
      </g>
      <path d="M4 50H100" stroke-width="1.5" stroke-dasharray="3 5" />
      <path class="pivot" d="M114 20V40M108 34 114 40 120 34" stroke-width="3" />
    </g>
  </svg>
</template>
<style scoped>
.course-art {
  width: 36%;
  max-width: 125px;
  height: auto;
  flex: none;
  align-self: center;
  color: var(--ink);
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .neighbors,
  .pivot,
  .insert {
    transition:
      transform 180ms cubic-bezier(0.2, 0.75, 0.22, 1),
      fill 180ms ease-out;
  }
  .catalog:not(.catalog--still) a:is(:hover, :focus-visible) .neighbors {
    fill: currentColor;
    transition-delay: 60ms;
  }
  .catalog:not(.catalog--still) a:is(:hover, :focus-visible) .insert {
    transform: translateY(-5px);
  }
  .catalog:not(.catalog--still) a:is(:hover, :focus-visible) .pivot {
    transform: translateY(5px);
  }
}
</style>
