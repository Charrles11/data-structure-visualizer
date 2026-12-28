<script setup>
defineProps({ slug: { type: String, required: true } })
</script>

<template>
  <svg
    class="practice-glyph"
    width="60"
    height="46"
    viewBox="0 0 60 46"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <g v-if="slug === 'bfs'">
      <path d="M9 23 28 12 49 6 M28 12 53 23 28 34 9 23 M28 34 49 40" opacity=".55" />
      <g fill="currentColor">
        <circle cx="9" cy="23" r="8" stroke="none" opacity=".15" />
        <circle cx="9" cy="23" r="4.5" />
        <circle cx="28" cy="12" r="4" />
        <circle cx="28" cy="34" r="4" />
      </g>
      <g fill="var(--directory-bg)">
        <circle cx="49" cy="6" r="3.5" />
        <circle cx="53" cy="23" r="3.5" />
        <circle cx="49" cy="40" r="3.5" />
      </g>
    </g>
    <g v-else-if="slug === 'linked-list-insert'" class="teal">
      <path d="M20 12H40" stroke-dasharray="2 4" opacity=".55" />
      <g fill="currentColor" fill-opacity=".14">
        <rect x="3" y="6" width="13" height="13" rx="3" />
        <rect x="44" y="6" width="13" height="13" rx="3" />
      </g>
      <path
        d="M9.5 19V29Q9.5 34 14.5 34H20M17 31 20 34 17 37M37 34H45.5Q50.5 34 50.5 29V23M47.5 26 50.5 23 53.5 26"
      />
      <rect x="23.5" y="27.5" width="13" height="13" rx="3" fill="currentColor" />
      <path d="M27 34H33M30 31V37" stroke="var(--directory-bg)" />
    </g>
    <g v-else-if="slug === 'quick-sort-lomuto'" class="clay">
      <g stroke="none" fill="currentColor">
        <rect
          v-for="(h, i) in [13, 20, 8, 33, 24, 16]"
          :key="i"
          :x="3 + i * 9.5"
          :y="39 - h"
          width="6.5"
          :height="h"
          rx="1.5"
          :opacity="i === 5 ? 1 : 0.39 + 0.2 * (i % 2)"
        />
      </g>
      <path d="M3 23H46" stroke-dasharray="2 4" />
      <path d="M54 6V18M50 14 54 18 58 14" />
    </g>
    <g v-else-if="slug === 'string-kmp'">
      <g fill="currentColor">
        <rect
          v-for="i in 5"
          :key="i"
          :x="11 * i - 7"
          y="6"
          width="8"
          height="8"
          rx="2"
          :fill-opacity="i === 3 ? 1 : 0.12"
        />
        <rect
          v-for="i in 3"
          :key="i"
          :x="11 * i + 4"
          y="20"
          width="8"
          height="8"
          rx="2"
          :fill-opacity="i === 2 ? 1 : 0.12"
        />
      </g>
      <path d="M15 37H44M40 33 44 37 40 41" />
    </g>
    <g v-else-if="slug === 'binary-search'" class="clay">
      <g fill="currentColor">
        <rect
          v-for="i in 5"
          :key="i"
          :x="11 * i - 7"
          y="16"
          width="8"
          height="13"
          rx="2"
          :fill-opacity="i === 3 ? 1 : 0.12"
          :opacity="i < 3 ? 0.32 : 1"
        />
      </g>
      <path d="M30 4V12M26 8 30 12 34 8M37 34V38H56V34" />
    </g>
    <g v-else-if="slug === 'stack-array'" class="teal">
      <path d="M9 13V36Q9 40 13 40H35Q39 40 39 36V13" />
      <g fill="currentColor">
        <rect x="14" y="29" width="20" height="6" rx="2" fill-opacity=".12" />
        <rect x="14" y="18" width="20" height="6" rx="2" fill-opacity=".3" />
        <rect x="14" y="4" width="20" height="6" rx="2" />
      </g>
      <path d="M48 25V6M44 10 48 6 52 10" />
    </g>
    <g v-else-if="slug === 'tree-avl'">
      <path d="M7 39 17 23 30 7 43 23 53 39 M17 23 27 39" opacity=".62" />
      <g fill="var(--directory-bg)">
        <circle cx="7" cy="39" r="3.5" />
        <circle cx="27" cy="39" r="3.5" />
        <circle cx="53" cy="39" r="3.5" />
      </g>
      <g fill="currentColor">
        <circle cx="30" cy="7" r="4.5" />
        <circle cx="17" cy="23" r="4" />
        <circle cx="43" cy="23" r="4" />
      </g>
    </g>
  </svg>
</template>

<style scoped>
.practice-glyph {
  color: #5c48d4;
  --teal: #05746c;
  --clay: #aa5021;
}
[data-theme='dark'] .practice-glyph {
  color: #ae9cff;
  --teal: #65d9c1;
  --clay: #ffb477;
}
.teal {
  color: var(--teal);
}
.clay {
  color: var(--clay);
}
</style>
