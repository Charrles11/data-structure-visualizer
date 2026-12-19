<script setup>
/**
 * 画布分发器
 * 按 state.kind 或外部 kind 选择渲染器，渲染器只管画，不管算法。
 * 8 类：array / linked / tree / graph / matrix / string / hash / heap
 */
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import CvArray from './renderers/CvArray.vue'
import CvLinked from './renderers/CvLinked.vue'
import CvTree from './renderers/CvTree.vue'
import CvGraph from './renderers/CvGraph.vue'
import CvMatrix from './renderers/CvMatrix.vue'
import CvString from './renderers/CvString.vue'
import CvHash from './renderers/CvHash.vue'

const props = defineProps({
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
  array: CvArray,
  linked: CvLinked,
  tree: CvTree,
  heap: CvTree,
  graph: CvGraph,
  matrix: CvMatrix,
  string: CvString,
  hash: CvHash,
}

const comp = computed(() => MAP[props.state?.kind || props.kind] || CvArray)
const effects = computed(() =>
  comp.value === CvArray || comp.value === CvLinked
    ? {
        change: props.change,
        motion: props.motion,
        interactive: props.interactive,
        prediction: props.prediction,
      }
    : {},
)
const viewport = ref(null)
const overflow = ref(false)
const horizontal = ref(false)
function follow() {
  const el = viewport.value
  if (!el) return
  horizontal.value = el.scrollWidth > el.clientWidth + 1
  overflow.value = horizontal.value || el.scrollHeight > el.clientHeight + 1
  if (!overflow.value) return
  const focus = el.querySelector('[data-follow]') ?? el.querySelector('.cv__null')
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
  observer = new ResizeObserver(follow)
  observer.observe(viewport.value)
})
onBeforeUnmount(() => observer?.disconnect())
watch(() => props.state, follow, { flush: 'post' })
</script>

<template>
  <div
    ref="viewport"
    class="cvw"
    :tabindex="overflow ? 0 : undefined"
    :role="overflow ? 'region' : undefined"
    :aria-label="overflow ? '可滚动画布，左右滑动查看完整数据' : undefined"
  >
    <component
      :is="comp"
      :state="state"
      :empty="empty"
      v-bind="effects"
      :selection="selection"
      @select="(id, trigger) => $emit('select', id, trigger)"
      @inspect="$emit('inspect')"
    />
  </div>
  <span v-if="horizontal" aria-hidden="true" class="pan-hint">↔ 左右滑动</span>
</template>

<style scoped>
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
