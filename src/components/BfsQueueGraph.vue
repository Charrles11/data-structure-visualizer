<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { BfsInput, BfsStep } from '../algorithms/bfs'
import type { StepMotion } from '../composables/useStepPlayback'
import { bfsGraphFrame } from '../algorithms/bfs-graph-frame'
import { bfsArrival } from '../algorithms/bfs-presentation'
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
const traversal = computed(() => {
  const action = props.step.action
  return {
    bfs: true,
    edge: 'from' in action ? { from: action.from, to: action.node, kind: action.kind } : null,
  }
})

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
  [() => props.motion, () => props.reducedMotion, () => props.visible, () => props.step],
  ([motion, reduced, visible], [previousMotion], onCleanup) => {
    const pane = surface.value
    const lane = queue.value
    if (
      !pane ||
      !lane ||
      !motion ||
      motion === previousMotion ||
      reduced ||
      !visible ||
      document.hidden
    )
      return

    const { from, to, duration } = motion
    const action = to.action
    if (!('node' in action)) return
    const animations: Animation[] = []
    function animate(
      element: Element | undefined | null,
      frames: Keyframe[],
      options: globalThis.KeyframeAnimationOptions = {},
    ) {
      if (!element?.animate) return
      const animation = element.animate(frames, {
        duration,
        easing: 'cubic-bezier(.2,.7,.3,1)',
        ...options,
      })
      animations.push(animation)
      return animation
    }

    const node = [...pane.querySelectorAll<SVGGElement>('[data-graph-node]')]
      .find((element) => element.dataset.graphNode === action.node)
      ?.querySelector('.node-body')
    const arrival = action.kind === 'discover' ? duration * bfsArrival : 0
    const stroke = pane.querySelector<SVGLineElement>('.bfs-stroke')
    if (stroke && (action.kind === 'check' || action.kind === 'discover')) {
      const length = stroke.getTotalLength()
      const travel = { duration: arrival || duration, easing: 'cubic-bezier(.35,0,.25,1)' }
      animate(stroke, [{ strokeDashoffset: length }, { strokeDashoffset: 0 }], travel)
      animate(
        pane.querySelector('.bfs-tip'),
        [
          { transform: 'translateX(0)', opacity: 0 },
          { opacity: 1, offset: 0.18 },
          { transform: `translateX(${length * 0.78}px)`, opacity: 1 },
        ],
        travel,
      )
    }
    if (action.kind === 'discover') {
      // 保持检查时的外观，到达后才切换入队样式。避免 SVG 在不同颜色空间之间插值。
      const pending = { fill: 'var(--cv-fill-10)', strokeDasharray: 'none' }
      animate(node, [pending, pending], { duration: arrival })
      const label = [...pane.querySelectorAll<SVGTextElement>('[data-distance-node]')].find(
        (element) => element.dataset.distanceNode === action.node,
      )
      animate(label, [{ opacity: 0 }, { opacity: 1 }], {
        delay: arrival,
        duration: duration * 0.18,
        fill: 'backwards',
      })
    } else if (action.kind === 'check') {
      animate(node, [{ strokeWidth: 1.6 }, { strokeWidth: 4, offset: 0.8 }, {}], {
        easing: 'linear',
      })
    } else if (action.kind !== 'skip') {
      animate(node, [{ opacity: 0.65 }, { opacity: 1 }])
    }

    let ghost: HTMLElement | undefined
    let stopTracking: (() => void) | undefined
    function settle() {
      stopTracking?.()
      for (const animation of animations) animation.cancel()
      ghost?.remove()
    }
    onCleanup(settle)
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

      const canvas = pane.querySelector('.graph-surface')!.getBoundingClientRect()
      if (
        queuePoint.x >= laneRect.left &&
        queuePoint.x <= laneRect.right &&
        nodePoint.x >= canvas.left &&
        nodePoint.x <= canvas.right &&
        nodePoint.y >= canvas.top &&
        nodePoint.y <= canvas.bottom
      ) {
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
        const flight = animate(
          ghost,
          [
            { transform: 'translate(-50%, -50%) scale(.84)', opacity: 1 },
            {
              transform: `translate(calc(-50% + ${x * 0.55}px), calc(-50% + ${y * 0.42}px))`,
              opacity: 1,
              offset: 0.62,
            },
            {
              transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`,
              opacity: removing ? 0 : 1,
            },
          ],
          { delay: arrival, duration: duration - arrival, easing: 'ease-in-out' },
        )
        if (flight) {
          // 飞片的端点是相对面板的像素坐标。缩放、转屏、平移后直接显示目标快照。
          const svg = node.closest('svg')!
          const viewport = svg.parentElement!
          const origin = () =>
            [
              svg.clientWidth,
              svg.clientHeight,
              viewport.scrollLeft,
              viewport.scrollTop,
              lane.scrollLeft,
              pane.clientWidth,
            ].join(',')
          const startGeometry = origin()
          const checkPosition = () => {
            if (origin() !== startGeometry) settle()
          }
          const resize = new ResizeObserver(checkPosition)
          resize.observe(svg)
          resize.observe(pane)
          pane.addEventListener('scroll', checkPosition, true)
          stopTracking = () => {
            resize.disconnect()
            pane.removeEventListener('scroll', checkPosition, true)
          }
          flight.onfinish = flight.oncancel = () => {
            stopTracking?.()
            ghost?.remove()
          }
        }
        if (adding)
          animate(chip, [{ opacity: 0 }, { opacity: 0, offset: 0.88 }, { opacity: 1 }], {
            easing: 'linear',
          })
      } else {
        ghost.remove()
      }
    }
  },
  { flush: 'post' },
)
</script>

<template>
  <section ref="surface" class="panel graph-panel" aria-labelledby="graph-title">
    <div class="graph-heading">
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
    </div>
    <div class="graph-surface" :class="{ 'reduce-graph-motion': reducedMotion }">
      <VisualCanvas
        zoomable
        :key="graphKey"
        kind="graph"
        :change="traversal"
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
          :class="{
            'queue-picked': node === selection,
            'queue-new':
              (step.action.kind === 'discover' || step.action.kind === 'enqueue') &&
              step.action.node === node,
          }"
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
.graph-surface :deep(.cv__edge),
.graph-surface :deep(.node-body) {
  transition: none;
}
.graph-surface :deep(.cv__edge:not(.is-related)) {
  stroke: var(--cv-ink-40);
  stroke-width: 1.8;
}
.graph-surface :deep(.cv__edge.is-tree:not(.is-related, .is-extension)) {
  stroke: color-mix(in srgb, var(--cv-cyan) 62%, var(--am-bg));
  stroke-width: 3;
}
.graph-surface :deep(.cv__edge.is-route:not(.is-related, .is-extension)) {
  stroke: var(--cv-cyan);
  stroke-width: 4;
}
.graph-surface :deep(.bfs-visit) {
  fill: none;
  stroke: var(--cv-amber);
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 4;
}
.graph-surface :deep(.bfs-visit[data-kind='discover']) {
  stroke: var(--cv-cyan);
}
.graph-surface :deep(.bfs-visit[data-kind='skip']) {
  stroke-width: 3;
}
.graph-surface :deep(.node-body.is-queued) {
  fill: color-mix(in srgb, var(--cv-cyan) 13%, var(--am-bg));
  stroke-width: 2.5;
  stroke-dasharray: 5 3;
}
.graph-surface :deep(.node-body.is-done) {
  fill: color-mix(in srgb, var(--cv-green) 24%, var(--am-bg));
  stroke: var(--cv-green);
  stroke-width: 2.5;
}
.graph-surface :deep(.node-body.is-on) {
  fill: var(--cv-amber);
  stroke: var(--cv-amber);
}
.graph-surface :deep(.node-body.is-on + .cv__val) {
  fill: var(--cv-amber-ink);
}
.graph-surface :deep(.cv:not(.readable) .cv__val:not(.is-long)) {
  font-size: 21px;
  transform: translateY(1px);
}
.graph-surface :deep(.cv .cv__val.is-long) {
  font-size: 16px;
}
.graph-surface :deep(.cv__label) {
  font-size: 18px;
  font-weight: 600;
  fill: var(--cv-ink-82);
  paint-order: stroke;
  stroke: var(--am-bg);
  stroke-width: 5px;
}
.graph-surface :deep(.cv.readable .cv__label) {
  font-size: 21px;
}
.queue-chip button {
  min-height: 32px;
  padding: 0 0.45rem;
  background: transparent;
  border: 0;
  color: inherit;
  font: inherit;
}
.queue-chip.queue-new {
  background: color-mix(in srgb, var(--cv-cyan) 12%, var(--bg2));
  border-color: var(--cv-cyan);
}
.queue-chip.queue-picked {
  outline: 2px solid var(--primary);
  outline-offset: -2px;
}
</style>
