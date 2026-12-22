<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { BfsInput, BfsStep } from '../algorithms/bfs'
import type { StepMotion } from '../composables/useStepPlayback'
import { bfsGraphFrame } from '../algorithms/bfs-graph-frame'
import VisualCanvas from './VisualCanvas.vue'

const props = defineProps<{
  input: BfsInput
  step: BfsStep
  diamond: boolean
  motion: StepMotion<BfsStep> | null
  reducedMotion: boolean
  visible: boolean
  selection?: string | null
  choosing?: boolean
}>()
defineEmits<{ inspect: []; select: [id: string | null] }>()
const surface = ref<HTMLElement>()
const queue = ref<HTMLOListElement>()
const graphKey = computed(() =>
  JSON.stringify([props.input.nodes, props.input.edges, props.input.start]),
)
const graphState = computed(() =>
  bfsGraphFrame(props.input, props.step, {
    diamond: props.diamond,
    compact: true,
    showQueue: false,
  }),
)

const clippedHead = ref(false)
const clippedTail = ref(false)
function updateEnds() {
  const lane = queue.value
  if (!lane) return
  clippedHead.value = lane.scrollLeft > 1
  clippedTail.value = lane.scrollWidth - lane.clientWidth - lane.scrollLeft > 1
}

// 先定位队列，再读取飞行动画的终点。只在换帧、切换视图或队列宽度变化时跟随。
function followQueue() {
  const lane = queue.value
  if (!lane || !lane.clientWidth) return
  const kind = props.step.action.kind
  if (kind === 'discover' || kind === 'enqueue') lane.scrollLeft = lane.scrollWidth
  else if (kind === 'dequeue' || !props.step.snapshot.queue.length) lane.scrollLeft = 0
  updateEnds()
}
watch([() => props.step, () => props.visible], followQueue, { flush: 'post' })
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(followQueue)
  if (queue.value) observer.observe(queue.value)
})
onUnmounted(() => observer?.disconnect())

watch(
  [() => props.motion, () => props.reducedMotion, () => props.visible],
  ([motion, reduced, visible], [previousMotion], onCleanup) => {
    const pane = surface.value
    const lane = queue.value
    if (!pane || !lane || !motion || motion === previousMotion || reduced || !visible) return

    const { from, to, duration } = motion
    const action = to.action
    if (!('node' in action)) return
    const animations: Animation[] = []
    function animate(element: Element | undefined | null, frames: Keyframe[]) {
      if (!element?.animate) return
      const animation = element.animate(frames, { duration, easing: 'cubic-bezier(.2,.7,.3,1)' })
      animations.push(animation)
      return animation
    }

    const node = [...pane.querySelectorAll<SVGGElement>('[data-graph-node]')]
      .find((element) => element.dataset.graphNode === action.node)
      ?.querySelector('.node-body')
    const edge = pane.querySelector('.cv__edge.is-hot')
    animate(edge, [{ strokeWidth: '2' }, { strokeWidth: '7', offset: 0.36 }, { strokeWidth: '4' }])
    animate(node, [{ opacity: 0.48 }, { opacity: 1 }])

    let ghost: HTMLElement | undefined
    const removing = action.kind === 'dequeue' && from.snapshot.queue[0] === action.node
    const adding =
      (action.kind === 'enqueue' || action.kind === 'discover') &&
      to.snapshot.queue.at(-1) === action.node
    if (
      node &&
      (adding || (removing && lane.scrollLeft === 0)) &&
      typeof pane.animate === 'function'
    ) {
      const chip = [...lane.querySelectorAll<HTMLElement>('[data-queue-node]')].find(
        (element) => element.dataset.queueNode === action.node,
      )
      const nodeRect = node.getBoundingClientRect()
      const laneRect = lane.getBoundingClientRect()
      const chipRect = chip?.getBoundingClientRect()
      const laneStyle = getComputedStyle(lane)
      ghost = document.createElement('span')
      ghost.className = 'queue-chip queue-flight'
      ghost.textContent = action.node
      ghost.setAttribute('aria-hidden', 'true')
      pane.append(ghost)
      const ghostWidth = ghost.offsetWidth
      const queuePoint = {
        x: chipRect
          ? chipRect.left + chipRect.width / 2
          : laneRect.left + parseFloat(laneStyle.paddingLeft) + ghostWidth / 2,
        y: chipRect
          ? chipRect.top + chipRect.height / 2
          : laneRect.top + parseFloat(laneStyle.paddingTop) + ghost.offsetHeight / 2,
      }
      const nodePoint = {
        x: nodeRect.left + nodeRect.width / 2,
        y: nodeRect.top + nodeRect.height / 2,
      }

      if (queuePoint.x >= laneRect.left && queuePoint.x <= laneRect.right) {
        const paneRect = pane.getBoundingClientRect()
        const start = removing ? queuePoint : nodePoint
        const end = removing ? nodePoint : queuePoint
        const x = end.x - start.x
        const y = end.y - start.y
        ghost.style.left = `${start.x - paneRect.left - pane.clientLeft}px`
        ghost.style.top = `${start.y - paneRect.top - pane.clientTop}px`
        if (removing) {
          const gap = parseFloat(laneStyle.columnGap) || 0
          for (const remaining of lane.querySelectorAll('[data-queue-node]')) {
            animate(remaining, [
              { transform: `translateX(${ghostWidth + gap}px)` },
              { transform: 'translateX(0)' },
            ])
          }
        }
        const flight = animate(ghost, [
          { transform: 'translate(-50%, -50%) scale(.84)', opacity: 0.95 },
          {
            transform: `translate(calc(-50% + ${x * 0.55}px), calc(-50% + ${y * 0.42}px))`,
            opacity: 1,
            offset: 0.62,
          },
          {
            transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`,
            opacity: removing ? 0 : 1,
          },
        ])
        if (flight) flight.onfinish = () => ghost?.remove()
        if (adding) animate(chip, [{ opacity: 0 }, { opacity: 0, offset: 0.82 }, { opacity: 1 }])
      } else {
        ghost.remove()
      }
    }

    onCleanup(() => {
      for (const animation of animations) animation.cancel()
      ghost?.remove()
    })
  },
  { flush: 'post' },
)
</script>

<template>
  <section ref="surface" class="panel graph-panel" aria-labelledby="graph-title">
    <div class="panel-heading">
      <h2 id="graph-title">图与队列</h2>
      <span class="start-label"
        >起点 <b>{{ input.start }}</b></span
      >
    </div>
    <div class="legend" aria-hidden="true">
      <span><i class="legend-dot unseen"></i>未发现</span
      ><span><i class="legend-dot queued"></i>已入队</span>
      <span><i class="legend-dot current"></i>处理中</span
      ><span><i class="legend-dot processed"></i>已处理</span>
    </div>
    <div class="graph-surface" :class="{ 'reduce-graph-motion': reducedMotion }">
      <VisualCanvas
        zoomable
        :key="graphKey"
        kind="graph"
        :selection="selection"
        @select="$emit('select', $event)"
        @inspect="$emit('inspect')"
        :state="graphState"
      />
    </div>
    <div class="queue-line">
      <strong><slot name="queue-label">队列</slot></strong>
      <span class="queue-label" aria-hidden="true">{{ clippedHead ? '‹ …' : '队首' }}</span>
      <ol
        ref="queue"
        @scroll.passive="updateEnds"
        class="queue-items"
        aria-label="从队首到队尾"
        tabindex="0"
      >
        <li v-if="step.snapshot.queue.length === 0" class="empty-chip">空队列</li>
        <li
          v-for="node in step.snapshot.queue"
          :key="node"
          class="queue-chip"
          :class="{ 'queue-picked': node === selection }"
          :data-queue-node="node"
        >
          <button
            type="button"
            :aria-label="(choosing ? '预测出队 ' : '追踪 ') + node"
            :aria-pressed="node === selection"
            @click="$emit('select', node === selection ? null : node)"
          >
            {{ node }}
          </button>
        </li>
      </ol>
      <span class="queue-label" aria-hidden="true">{{ clippedTail ? '… ›' : '队尾' }}</span>
    </div>
    <slot />
  </section>
</template>

<style scoped>
.queue-chip button {
  min-height: 32px;
  padding: 0 0.45rem;
  background: transparent;
  border: 0;
  color: inherit;
  font: inherit;
}
.queue-chip.queue-picked {
  outline: 2px solid var(--primary);
  outline-offset: -2px;
}
</style>
