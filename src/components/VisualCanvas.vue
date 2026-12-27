<script setup>
import ActionButton from '@/components/ActionButton.vue'
/**
 * 画布分发器
 * 按 state.kind 或外部 kind 选择渲染器，渲染器只管画，不管算法。
 * 8 类：array / linked / tree / graph / matrix / string / hash / heap
 */
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { ZoomIn, ZoomOut } from 'lucide-vue-next'
import CvHuffman from './renderers/CvHuffman.vue'
import CvExpression from './renderers/CvExpression.vue'
import CvArray from './renderers/CvArray.vue'
import CvLinked from './renderers/CvLinked.vue'
import CvTree from './renderers/CvTree.vue'
import CvGraph from './renderers/CvGraph.vue'
import CvMatrix from './renderers/CvMatrix.vue'
import CvString from './renderers/CvString.vue'
import CvHash from './renderers/CvHash.vue'

const props = defineProps({
  studio: Boolean,
  pointerRows: { type: Number, default: 0 },
  previewing: Boolean,
  zoomable: Boolean,
  desktopZoom: Boolean,
  visiting: Boolean,
  kind: { type: String, default: 'array' },
  state: { type: Object, default: null },
  selection: { type: [String, Number, null], default: undefined },
  empty: { type: Boolean, default: false },
  interactive: Boolean,
  prediction: { type: Object, default: null },
  change: { type: Object, default: null },
  motion: { type: Object, default: null },
})

defineEmits(['inspect', 'select'])

const MAP = {
  huffman: CvHuffman,
  array: CvArray,
  linked: CvLinked,
  tree: CvTree,
  heap: CvTree,
  graph: CvGraph,
  matrix: CvMatrix,
  string: CvString,
  hash: CvHash,
}

const comp = computed(() =>
  props.state?.expression ? CvExpression : MAP[props.state?.kind || props.kind] || CvArray,
)
const effects = computed(() =>
  comp.value === CvTree
    ? { motion: props.motion, change: props.change, visiting: props.visiting }
    : comp.value === CvArray || comp.value === CvLinked
      ? {
          studio: props.studio,
          ...(comp.value === CvArray ? { pointerRows: props.pointerRows } : {}),
          change: props.change,
          motion: props.motion,
          interactive: props.interactive,
          prediction: props.prediction,
        }
      : [CvGraph, CvMatrix, CvString, CvHash].includes(comp.value)
        ? { motion: props.motion, change: props.change }
        : {},
)
const media = globalThis.matchMedia?.('(max-width: 900px)')
const mobile = ref(media?.matches ?? false)
const canZoom = computed(
  () =>
    comp.value !== CvHuffman && !props.empty && (mobile.value ? props.zoomable : props.desktopZoom),
)
const magnified = ref(false)
const zoomStyle = ref(null)
function toggleMagnification() {
  const svg = viewport.value.querySelector('svg.cv')
  if (!svg) return
  magnified.value = !magnified.value
  const { width, height } = svg.viewBox.baseVal
  const scale = Math.max(
    svg.classList.contains('readable') || svg.classList.contains('cv--wide') ? 0.65 : 1.1,
    Math.min(svg.clientWidth / width, svg.clientHeight / height) * 1.8,
  )
  zoomStyle.value = { width: width * scale + 'px', height: height * scale + 'px' }
}
function updateSize() {
  mobile.value = media.matches
  magnified.value = false
}
media?.addEventListener('change', updateSize)
onBeforeUnmount(() => media?.removeEventListener('change', updateSize))
const viewport = ref(null)
const overflow = ref(false)
const horizontal = ref(false)
// Keep the same point in view when the editor changes column widths.
let savedCenter
function captureView() {
  const el = viewport.value
  if (!el) return
  // A wider pane can clamp scrolling. Reuse the original center until the user pans.
  const unchanged =
    savedCenter && el.scrollLeft === savedCenter.left && el.scrollTop === savedCenter.top
  const x = unchanged ? savedCenter.x : (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth
  const y = unchanged ? savedCenter.y : (el.scrollTop + el.clientHeight / 2) / el.scrollHeight
  return () => {
    el.scrollLeft = x * el.scrollWidth - el.clientWidth / 2
    el.scrollTop = y * el.scrollHeight - el.clientHeight / 2
    savedCenter = { x, y, left: el.scrollLeft, top: el.scrollTop }
  }
}
defineExpose({ captureView })

// 聚焦可滚动画布时不换帧。浏览器默认的 Home/End 只处理纵向滚动。
function scrollKey(event) {
  if ((!props.studio && !props.pointerRows) || !overflow.value) return
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.stopPropagation()
  if (horizontal.value && (event.key === 'Home' || event.key === 'End')) {
    event.preventDefault()
    const el = event.currentTarget
    el.scrollLeft = event.key === 'Home' ? 0 : el.scrollWidth
  }
}

function follow(keepPosition = false) {
  if (!keepPosition) savedCenter = undefined
  const el = viewport.value
  if (!el) return
  horizontal.value = el.scrollWidth > el.clientWidth + 1
  overflow.value = horizontal.value || el.scrollHeight > el.clientHeight + 1
  if (keepPosition || !overflow.value) return
  // 柱子本身可能比视口高，优先让柱顶数值完整可见。
  const focus =
    (magnified.value ? el.querySelector('.cv__barnum.is-on') : null) ??
    el.querySelector('[data-follow]') ??
    el.querySelector('.node-body.is-scan, .node-body.is-on') ??
    (magnified.value
      ? (el.querySelector('.cv__node.is-on, .cv__keys.is-on, .cv__cell.is-on') ??
        el.querySelector('.cv__val,.cv__barnum'))
      : null) ??
    el.querySelector('.cv__null')
  if (!focus) return
  const area = el.getBoundingClientRect()
  const box = focus.getBoundingClientRect()
  if (box.left < area.left + 6 || box.right > area.right - 6)
    el.scrollLeft += (box.left + box.right - area.left - area.right) / 2
  if (box.top < area.top || box.bottom > area.bottom)
    el.scrollTop += (box.top + box.bottom - area.top - area.bottom) / 2
}
let observer
onMounted(() => {
  observer = new ResizeObserver(() => follow(props.desktopZoom && !!savedCenter))
  observer.observe(viewport.value)
  // 标签排版可能在容器调整后的下一次绘制才完成，此时重新判断横向滚动提示。
  const chart = viewport.value.querySelector('.cv--pointers')
  if (chart) observer.observe(chart)
})
onBeforeUnmount(() => observer?.disconnect())
watch(
  magnified,
  () => {
    const el = viewport.value
    el.scrollLeft = magnified.value ? (el.scrollWidth - el.clientWidth) / 2 : 0
    el.scrollTop = magnified.value ? (el.scrollHeight - el.clientHeight) / 2 : 0
    follow()
  },
  { flush: 'post' },
)
// 在预览帧更新 DOM 前记住手动平移的位置。只有回到原帧时才还原视口。
let previewOrigin
watch([() => props.state, () => props.previewing], ([, preview], [state, wasPreview]) => {
  const el = viewport.value
  if (preview && !wasPreview && el)
    previewOrigin = { state, left: el.scrollLeft, top: el.scrollTop }
})
watch(
  [() => props.state, () => props.previewing],
  ([state, preview], [previous, wasPreview]) => {
    if (!preview && wasPreview) {
      const origin = previewOrigin
      previewOrigin = undefined
      if (origin && origin.state === state) {
        viewport.value?.scrollTo(origin.left, origin.top)
        follow(true)
        return
      }
    }
    if (state !== previous) follow()
  },
  { flush: 'post' },
)
</script>

<template>
  <div
    ref="viewport"
    class="cvw"
    :class="{ 'cvw--preview': previewing, 'cvw--zoomable': mobile && zoomable && !empty }"
    :tabindex="overflow ? 0 : undefined"
    :role="overflow ? 'region' : undefined"
    :aria-label="overflow ? '可滚动画布，左右滑动查看完整数据' : undefined"
    @keydown.self="scrollKey"
  >
    <component
      :is="comp"
      :mobile="
        [CvArray, CvLinked, CvGraph, CvTree, CvHash, CvString, CvMatrix].includes(comp)
          ? mobile
          : undefined
      "
      :style="magnified ? { ...zoomStyle, flex: 'none' } : null"
      :state="state"
      :empty="empty"
      v-bind="effects"
      :selection="selection"
      @select="(id, trigger) => $emit('select', id, trigger)"
      @inspect="$emit('inspect')"
    />
  </div>
  <ActionButton
    v-if="canZoom"
    class="cv-zoom"
    :class="{ desktop: desktopZoom }"
    caption="never"
    :icon="magnified ? ZoomOut : ZoomIn"
    :aria-pressed="magnified"
    :label="magnified ? '还原图形' : '放大图形'"
    @click="toggleMagnification"
  />
  <span v-if="horizontal && !magnified" aria-hidden="true" class="pan-hint">{{
    zoomable ? '左右滑动' : '↔ 左右滑动'
  }}</span>
</template>

<style scoped>
.cvw--preview :deep(*) {
  transition: none !important;
  animation: none !important;
}

.cv-zoom {
  position: absolute;
  right: 3px;
  top: 3px;
  z-index: 1;
  background: var(--card);
  color: var(--text1);
  border: 1px solid var(--border);
  width: 30px;
  height: 30px;
  min-height: 30px;
  padding: 0;
  border-radius: 8px;
  line-height: 1;
  font-size: 18px;
  cursor: pointer;
}
.cv-zoom.desktop {
  color: var(--primary-deep);
  background: var(--bg2);
}
.cv-zoom::after {
  content: '';
  position: absolute;
  inset: -7px;
}
.cvw.cvw--zoomable {
  width: calc(100% - 34px);
}
.cvw--zoomable + .cv-zoom + .pan-hint {
  writing-mode: vertical-rl;
  right: 5px;
  bottom: 3px;
  padding: 3px;
  line-height: 1.2;
}
.pan-hint {
  position: absolute;
  right: 6px;
  bottom: 5px;
  font-size: 11px;
  line-height: 1.5;
  padding-inline: 5px;
  border-radius: 5px;
  background: var(--card);
  color: var(--text2);
  pointer-events: none;
}
.cvw {
  width: 100%;
  height: 100%;
  display: flex;
  overflow: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: thin;
}
.cvw :deep(.diagram-node) {
  cursor: pointer;
  touch-action: manipulation;
}
.cvw :deep(.selection-ring) {
  fill: transparent;
  stroke: transparent;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.cvw :deep(.diagram-node[aria-pressed='true'] .selection-ring) {
  stroke: var(--cv-cyan);
}
.cvw :deep(.diagram-node:focus-visible) {
  outline: 2px dashed var(--cv-ink);
  outline-offset: 3px;
}
.cvw :deep(.diagram-node:hover .selection-ring) {
  stroke: var(--cv-ink-75);
}
.cvw :deep(.cv .is-related) {
  stroke: var(--cv-cyan);
  stroke-width: 2.5;
  vector-effect: non-scaling-stroke;
}
</style>
