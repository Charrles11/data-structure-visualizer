<script setup>
/**
 * 卡片微型示意图 —— 按数据结构类别画 48×48 的最小形态。
 * 目的：让 58 张卡片一眼可分，不再靠纯文字辨识。
 * 只用 currentColor，颜色由父级控制。
 */
defineProps({
  cat: { type: String, default: '' },
})
</script>

<template>
  <svg class="mini" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <!-- 线性表：三格 + 连线 -->
    <g v-if="cat === 'list'" stroke="currentColor" stroke-width="1.6">
      <rect x="4" y="19" width="11" height="11" rx="3" />
      <rect x="18.5" y="19" width="11" height="11" rx="3" />
      <rect x="33" y="19" width="11" height="11" rx="3" />
      <path d="M15 24.5h3.5M29.5 24.5H33" stroke-linecap="round" />
    </g>

    <!-- 栈队列：三层横条 -->
    <g v-else-if="cat === 'stack'" stroke="currentColor" stroke-width="1.6">
      <rect x="9" y="8" width="30" height="9" rx="3" />
      <rect x="9" y="20" width="30" height="9" rx="3" />
      <rect x="9" y="32" width="30" height="9" rx="3" />
    </g>

    <!-- 数组：3×3 方格 -->
    <g v-else-if="cat === 'array'" stroke="currentColor" stroke-width="1.5">
      <rect x="8" y="8" width="10" height="10" rx="2.5" />
      <rect x="19" y="8" width="10" height="10" rx="2.5" />
      <rect x="30" y="8" width="10" height="10" rx="2.5" />
      <rect x="8" y="19" width="10" height="10" rx="2.5" />
      <rect x="19" y="19" width="10" height="10" rx="2.5" />
      <rect x="30" y="19" width="10" height="10" rx="2.5" />
      <rect x="8" y="30" width="10" height="10" rx="2.5" />
      <rect x="19" y="30" width="10" height="10" rx="2.5" />
      <rect x="30" y="30" width="10" height="10" rx="2.5" />
    </g>

    <!-- 串：字符框 + 下标 -->
    <g v-else-if="cat === 'string'" stroke="currentColor" stroke-width="1.6">
      <rect x="5" y="14" width="11" height="14" rx="3" />
      <rect x="18.5" y="14" width="11" height="14" rx="3" />
      <rect x="32" y="14" width="11" height="14" rx="3" />
      <path d="M10.5 33h0M24 33h0M37.5 33h0" stroke-linecap="round" stroke-width="2.4" />
    </g>

    <!-- 树：根 + 两子 -->
    <g v-else-if="cat === 'tree'" stroke="currentColor" stroke-width="1.6">
      <circle cx="24" cy="11" r="5.5" />
      <circle cx="11" cy="34" r="5.5" />
      <circle cx="37" cy="34" r="5.5" />
      <path d="M20.5 15.5 13.5 29M27.5 15.5 34.5 29" stroke-linecap="round" />
    </g>

    <!-- 图：三节点成环 -->
    <g v-else-if="cat === 'graph'" stroke="currentColor" stroke-width="1.6">
      <circle cx="24" cy="10" r="5" />
      <circle cx="9" cy="35" r="5" />
      <circle cx="39" cy="35" r="5" />
      <path d="M21 14.2 12.5 30M27 14.2 35.5 30M14 35h20" stroke-linecap="round" />
    </g>

    <!-- 查找：放大镜 + 刻度 -->
    <g v-else-if="cat === 'search'" stroke="currentColor" stroke-width="1.7">
      <circle cx="21" cy="21" r="11" />
      <path d="M29.5 29.5 39 39" stroke-linecap="round" stroke-width="2.2" />
      <path d="M16 17h6M16 21.5h4M16 26h6" stroke-linecap="round" stroke-width="1.3" opacity=".7" />
    </g>

    <!-- 排序：高低柱 + 箭头 -->
    <g v-else-if="cat === 'sort'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
      <path d="M10 38V24M18.5 38V15M27 38V29M35.5 38V9" stroke-width="3.2" />
      <path d="M8 42.5h32" opacity=".5" />
    </g>

    <!-- 兜底：四格 -->
    <g v-else stroke="currentColor" stroke-width="1.5">
      <rect x="9" y="9" width="12" height="12" rx="3" />
      <rect x="27" y="9" width="12" height="12" rx="3" />
      <rect x="9" y="27" width="12" height="12" rx="3" />
      <rect x="27" y="27" width="12" height="12" rx="3" />
    </g>
  </svg>
</template>

<style scoped>
.mini {
  display: block;
  width: 46px;
  height: 46px;
  padding: 5px;
  box-sizing: border-box;
  border-radius: 14px;
  background: linear-gradient(145deg, rgba(91, 77, 240, 0.1), rgba(91, 77, 240, 0.03));
  color: var(--primary);
  opacity: 0.85;
  transition:
    opacity 0.26s ease,
    transform 0.26s cubic-bezier(0.22, 1, 0.36, 1),
    background 0.26s ease;
}
</style>
