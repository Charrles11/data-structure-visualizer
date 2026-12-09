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
  empty: { type: Boolean, default: false },
  change: { type: Object, default: null },
  motion: { type: Object, default: null },
})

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
const effects = computed(() => (comp.value === CvArray || comp.value === CvLinked)
  ? { change: props.change, motion: props.motion }
  : {})
</script>

<template>
  <div class="cvw">
    <component :is="comp" :state="state" :empty="empty" v-bind="effects" />
  </div>
</template>

<style scoped>
.cvw {
  width: 100%;
  height: 100%;
  display: flex;
  overflow: hidden;
}
</style>
