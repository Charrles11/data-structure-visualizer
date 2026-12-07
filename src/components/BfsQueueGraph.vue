<script setup lang="ts">
import { computed, ref, watch } from 'vue'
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
}>()
const surface = ref<HTMLElement>()
const queue = ref<HTMLOListElement>()
const graphState = computed(() => bfsGraphFrame(props.input, props.step, {
  diamond: props.diamond, compact: true, showQueue: false,
}))

watch(() => props.motion, (motion, _previous, onCleanup) => {
  const pane = surface.value
  const lane = queue.value
  if (!pane || !lane || !motion || props.reducedMotion) return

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
    .find((element) => element.dataset.graphNode === action.node)?.querySelector('.node-body')
  const edge = pane.querySelector('.cv__edge.is-hot')
  animate(edge, [{ strokeWidth: '2' }, { strokeWidth: '7', offset: .36 }, { strokeWidth: '4' }])
  animate(node, [{ opacity: .48 }, { opacity: 1 }])

  let ghost: HTMLElement | undefined
  const removing = action.kind === 'dequeue' && from.snapshot.queue[0] === action.node
  const adding = (action.kind === 'enqueue' || action.kind === 'discover')
    && to.snapshot.queue.at(-1) === action.node
  if (node && (removing || adding) && typeof pane.animate === 'function') {
    const chip = [...lane.querySelectorAll<HTMLElement>('[data-queue-node]')]
      .find((element) => element.dataset.queueNode === action.node)
    const nodeRect = node.getBoundingClientRect()
    const laneRect = lane.getBoundingClientRect()
    const chipRect = chip?.getBoundingClientRect()
    const queuePoint = {
      x: chipRect ? chipRect.left + chipRect.width / 2 : laneRect.left + 18,
      y: chipRect ? chipRect.top + chipRect.height / 2 : laneRect.top + laneRect.height / 2,
    }
    const nodePoint = { x: nodeRect.left + nodeRect.width / 2, y: nodeRect.top + nodeRect.height / 2 }

    if (queuePoint.x >= laneRect.left && queuePoint.x <= laneRect.right) {
      const paneRect = pane.getBoundingClientRect()
      const start = removing ? queuePoint : nodePoint
      const end = removing ? nodePoint : queuePoint
      const x = end.x - start.x
      const y = end.y - start.y
      ghost = document.createElement('span')
      ghost.className = 'queue-chip queue-flight'
      ghost.textContent = action.node
      ghost.setAttribute('aria-hidden', 'true')
      ghost.style.left = `${start.x - paneRect.left}px`
      ghost.style.top = `${start.y - paneRect.top}px`
      pane.append(ghost)
      const flight = animate(ghost, [
        { transform: 'translate(-50%, -50%) scale(.84)', opacity: .95 },
        { transform: `translate(calc(-50% + ${x * .55}px), calc(-50% + ${y * .42}px))`, opacity: 1, offset: .62 },
        { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`, opacity: removing ? 0 : 1 },
      ])
      if (flight) flight.onfinish = () => ghost?.remove()
      if (adding) animate(chip, [{ opacity: 0 }, { opacity: 0, offset: .82 }, { opacity: 1 }])
    }
  }

  onCleanup(() => {
    for (const animation of animations) animation.cancel()
    ghost?.remove()
  })
}, { flush: 'post' })
</script>

<template>
  <section ref="surface" class="panel graph-panel" aria-labelledby="graph-title">
    <div class="panel-heading">
      <h2 id="graph-title">图与队列</h2>
      <span class="start-label">起点 <b>{{ input.start }}</b></span>
    </div>
    <div class="legend" aria-hidden="true">
      <span><i class="legend-dot unseen"></i>未发现</span><span><i class="legend-dot queued"></i>已入队</span>
      <span><i class="legend-dot current"></i>处理中</span><span><i class="legend-dot processed"></i>已处理</span>
    </div>
    <div class="graph-surface" :class="{ 'reduce-graph-motion': reducedMotion }" aria-hidden="true">
      <VisualCanvas kind="graph" :state="graphState" />
    </div>
    <div class="queue-line">
      <strong>队列</strong>
      <span class="queue-label" aria-hidden="true">队首</span>
      <ol ref="queue" class="queue-items" aria-label="从队首到队尾" tabindex="0">
        <li v-if="step.snapshot.queue.length === 0" class="empty-chip">空队列</li>
        <li v-for="node in step.snapshot.queue" :key="node" class="queue-chip" :data-queue-node="node">{{ node }}</li>
      </ol>
      <span class="queue-label" aria-hidden="true">队尾</span>
    </div>
  </section>
</template>
