<script setup>
/**
 * 画布分发器
 * 按 state.kind 或外部 kind 选择渲染器，渲染器只管画，不管算法。
 * 8 类：array / linked / tree / graph / matrix / string / hash / heap
 */
import { computed } from 'vue'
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
</script>

<template>
  <div class="cvw">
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
</template>

<style scoped>
.cvw {
  width: 100%;
  height: 100%;
  display: flex;
  overflow: hidden;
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
