<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watch } from 'vue'
import type { BfsStep } from '../algorithms/bfs'
import type { StepMotion } from '../composables/useStepPlayback'
import { bfsArrival } from '../algorithms/bfs-presentation'

const props = defineProps<{
  nodes: readonly string[]
  step: BfsStep
  motion?: StepMotion<BfsStep> | null
}>()
const rows = computed(() => {
  const { snapshot, action } = props.step
  return props.nodes.map((node) => {
    const distance = snapshot.distance.get(node)
    const unreachable = distance === undefined && action.kind === 'finish'
    const status =
      snapshot.current === node
        ? '处理中'
        : snapshot.processed.includes(node)
          ? '已处理'
          : snapshot.queue.includes(node)
            ? '已入队'
            : unreachable
              ? '不可达'
              : '未发现'
    return {
      node,
      status,
      active: 'node' in action && action.node === node,
      distance: distance ?? (unreachable ? '∞' : '—'),
      parent: snapshot.parent.get(node) ?? '—',
    }
  })
})
const viewport = ref<HTMLElement>()
function followActiveRow() {
  const box = viewport.value
  if (!box) return
  const row = box.querySelector('tr[aria-current]')
  if (!row || box.scrollHeight <= box.clientHeight) {
    box.scrollTop = 0
    return
  }
  const bounds = box.getBoundingClientRect()
  const top = bounds.top + (box.querySelector('thead')?.getBoundingClientRect().height ?? 0)
  const rect = row.getBoundingClientRect()
  if (rect.bottom > bounds.bottom) box.scrollTop += Math.ceil(rect.bottom - bounds.bottom)
  else if (rect.top < top) box.scrollTop -= Math.ceil(top - rect.top)
}
watch(() => props.step, followActiveRow, { flush: 'post' })
// DOM 始终是当前快照，只在首次发现时让新值和图上的距离一起显现。
watch(
  () => props.motion,
  (motion, _, onCleanup) => {
    if (!motion || motion.to.action.kind !== 'discover') return
    const cells = viewport.value?.querySelectorAll('tr[aria-current] td')
    if (!cells) return
    const animations = [...cells].map((cell) =>
      cell.animate?.([{ opacity: 0 }, { opacity: 1 }], {
        delay: motion.duration * bfsArrival,
        duration: motion.duration * 0.18,
        fill: 'backwards',
      }),
    )
    onCleanup(() => animations.forEach((animation) => animation?.cancel()))
  },
  { flush: 'post' },
)
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(followActiveRow)
  if (viewport.value) observer.observe(viewport.value)
})
onUnmounted(() => observer?.disconnect())
</script>

<template>
  <div ref="viewport" class="state-viewport">
    <table class="node-state">
      <caption>
        节点状态
        <span>已发现 {{ step.snapshot.distance.size }} / {{ nodes.length }}</span>
      </caption>
      <thead>
        <tr>
          <th scope="col">节点</th>
          <th scope="col">状态</th>
          <th scope="col">距离</th>
          <th scope="col">父节点</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.node" :aria-current="row.active ? 'step' : undefined">
          <th scope="row">{{ row.node }}</th>
          <td>{{ row.status }}</td>
          <td>{{ row.distance }}</td>
          <td>{{ row.parent }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.state-viewport {
  min-width: 0;
}
@media (max-width: 900px) {
  .state-viewport {
    max-height: clamp(108px, calc(100dvh - 405px), 340px);
    overflow-y: auto;
  }
  thead {
    position: sticky;
    top: 0;
    background: var(--bg2);
    z-index: 1;
  }
  .state-viewport .node-state {
    margin: 0;
  }
}
@media (min-width: 511px) and (max-width: 900px) and (max-height: 500px) {
  .state-viewport {
    max-height: clamp(88px, calc(100dvh - 204px), 250px);
  }
}

.node-state {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: 0.84rem;
  font-variant-numeric: tabular-nums;
  margin: 0.5rem 0;
}
caption {
  text-align: left;
  font-weight: 600;
  padding: 0.2rem 0 0.42rem;
}
caption span {
  float: right;
  font-weight: 400;
}
caption span,
thead {
  color: var(--bfs-muted);
}
.node-state :is(th, td) {
  padding: 0.24rem 0.35rem;
  overflow-wrap: anywhere;
  line-height: 1.35;
}
tbody th,
tbody td:nth-child(n + 3) {
  font-family: var(--font-mono);
}
tr[aria-current] {
  background: var(--primary-soft);
  box-shadow: inset 3px 0 var(--primary);
  font-weight: 600;
}
tr[aria-current] th {
  color: var(--bfs-active);
}
</style>
