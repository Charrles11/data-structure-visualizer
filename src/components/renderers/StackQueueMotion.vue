<script setup>
import { computed, nextTick, ref, watch } from 'vue'

const props = defineProps({
  frame: { type: Object, default: null },
  state: { type: Object, default: null },
  cells: { type: Array, required: true },
  layout: { type: Object, required: true },
  vbW: { type: Number, required: true },
  wide: Boolean,
  itemLayer: { type: Object, default: null },
  change: { type: Object, default: null },
  motion: { type: Object, default: null },
})

const layer = ref(null)
const leaving = ref(null)

const topY = computed(() => props.layout.baseY - props.layout.boxH / 2 - 14)
const frontY = computed(() => props.layout.baseY + (props.wide ? 104 : 96))
const rearY = computed(() => props.layout.baseY + (props.wide ? 136 : 120))

function badgeX(name, index) {
  if (index == null) return 0
  if (props.cells[index]) return props.cells[index].cx
  if (name === 'rear' && index === props.cells.length) return props.vbW - 52
  const { startX, slot } = props.layout
  return startX + index * slot + slot / 2
}

const wraps = computed(() => {
  const list = props.change?.stackQueue?.wraps
  if (!list?.length || !props.cells.length) return []
  const { baseY, boxH } = props.layout
  const edgeY = baseY + boxH / 2 + 46
  const loopY = rearY.value + 38
  return list.map((w) => {
    const fromX = badgeX(w.name, w.from)
    const toX = badgeX(w.name, w.to)
    const dir = w.dir === 'backward' ? -1 : 1
    const outX = fromX + dir * 34
    const inX = toX - dir * 34
    const d = `M ${fromX} ${edgeY} C ${outX} ${loopY}, ${inX} ${loopY}, ${toX} ${edgeY}`
    return {
      ...w,
      d,
      midX: (fromX + toX) / 2,
      labelY: loopY + 18,
      arrow: `M ${toX - 6} ${edgeY + 10} L ${toX} ${edgeY} L ${toX + 6} ${edgeY + 10}`,
    }
  })
})

function ghostGeometry(leave) {
  const { startX, slot, boxW, boxH, baseY } = props.layout
  const cell = props.cells[leave.slot]
  const x = cell ? cell.x : startX + leave.slot * slot + (slot - boxW) / 2
  const cx = cell ? cell.cx : startX + leave.slot * slot + slot / 2
  return {
    ...leave,
    x,
    y: baseY - boxH / 2,
    cx,
    textY: baseY + 8,
    width: boxW,
    height: boxH,
    rx: boxH > 70 ? 6 : 3,
  }
}

watch(
  [() => props.motion, () => props.state],
  async ([motion], [previous], onCleanup) => {
    leaving.value = null
    const sq = props.change?.stackQueue
    if (!motion || motion === previous || motion.reverse || !sq) return

    let cancelled = false
    const animations = []
    const cancelAll = () => {
      cancelled = true
      for (const anim of animations) {
        anim.onfinish = null
        anim.cancel()
      }
      animations.length = 0
      leaving.value = null
    }
    const onVisibility = () => {
      if (document.hidden) cancelAll()
    }
    document.addEventListener('visibilitychange', onVisibility)
    onCleanup(() => {
      document.removeEventListener('visibilitychange', onVisibility)
      cancelAll()
    })

    const run = (el, frames, options = {}) => {
      if (cancelled || !el?.animate) return null
      const anim = el.animate(frames, {
        duration: motion.duration,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        ...options,
      })
      animations.push(anim)
      return anim
    }

    // 1. 入栈 / 入队：目标槽位从对应方向进入
    if (sq.enter && props.itemLayer) {
      const target = props.itemLayer.querySelector(`[data-slot-index="${sq.enter.slot}"]`)
      if (target) {
        const dx = sq.enter.from === 'right' ? 46 : sq.enter.from === 'left' ? -46 : 0
        const dy = sq.enter.from === 'top' ? -46 : 0
        run(target, [
          { transform: `translate(${dx}px, ${dy}px)`, opacity: 0.15 },
          { transform: 'translate(0px, 0px)', opacity: 1 },
        ])
      }
    }

    // 2. 栈顶 / 队头 / 队尾徽标平移或外侧回绕
    if (sq.badges?.length && layer.value) {
      for (const b of sq.badges) {
        const el = layer.value.querySelector(`[data-queue-pointer="${b.name}"]`)
        if (!el) continue
        const dx = badgeX(b.name, b.from) - badgeX(b.name, b.to)
        if (!dx) continue
        if (b.wrap) {
          const sign = b.wrap === 'backward' ? -1 : 1
          run(el, [
            { transform: `translate(${dx}px, 0px)` },
            { transform: `translate(${dx + sign * 30}px, 42px)`, offset: 0.3 },
            { transform: `translate(${-sign * 30}px, 42px)`, offset: 0.7 },
            { transform: 'translate(0px, 0px)' },
          ])
        } else {
          run(el, [{ transform: `translate(${dx}px, 0px)` }, { transform: 'translate(0px, 0px)' }])
        }
      }
    }

    // 3. 出栈 / 出队：离场临时副本沿对应方向离开并自动卸载
    if (sq.leave) {
      leaving.value = ghostGeometry(sq.leave)
      await nextTick()
      if (cancelled) {
        leaving.value = null
        return
      }
      const ghostEl = layer.value?.querySelector('.sq-ghost')
      if (ghostEl) {
        const dx = sq.leave.to === 'left' ? -52 : sq.leave.to === 'right' ? 52 : 0
        const dy = sq.leave.to === 'top' ? -52 : 0
        const anim = run(
          ghostEl,
          [
            { transform: 'translate(0px, 0px)', opacity: 0.96 },
            { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 },
          ],
          { fill: 'forwards' },
        )
        if (anim) {
          anim.onfinish = () => {
            if (!cancelled) leaving.value = null
          }
        }
      } else {
        leaving.value = null
      }
    }
  },
  { flush: 'post' },
)
</script>

<template>
  <g v-if="frame || leaving || wraps.length" ref="layer" class="sq-motion">
    <g
      v-for="w in wraps"
      :key="`${w.name}-${w.from}-${w.to}`"
      class="queue-wrap-arc"
      :data-wrap="w.name"
      pointer-events="none"
    >
      <path :d="w.d" class="sq-wrap-path" :class="w.name === 'front' ? 'tone-gold' : 'tone-cyan'" />
      <path
        :d="w.arrow"
        class="sq-wrap-arrow"
        :class="w.name === 'front' ? 'tone-gold' : 'tone-cyan'"
      />
      <text
        :x="w.midX"
        :y="w.labelY"
        class="sq-wrap-label"
        :class="w.name === 'front' ? 'tone-gold' : 'tone-cyan'"
      >
        {{ w.name }} 回绕 {{ w.from }} → {{ w.to }}
      </text>
    </g>

    <g
      v-if="leaving"
      class="sq-ghost"
      :data-sq-leave="leaving.to"
      :data-sq-slot="leaving.slot"
      pointer-events="none"
    >
      <rect
        :x="leaving.x"
        :y="leaving.y"
        :width="leaving.width"
        :height="leaving.height"
        :rx="leaving.rx"
        class="sq-ghost-cell"
      />
      <text :x="leaving.cx" :y="leaving.textY" class="sq-ghost-val">{{ leaving.value }}</text>
    </g>

    <template v-if="frame">
      <text
        v-if="frame.stackTop !== null"
        :x="badgeX('top', frame.stackTop)"
        :y="topY"
        class="cv__badge"
        data-queue-pointer="top"
        :data-pointer-index="frame.stackTop"
      >
        top
      </text>
      <text
        v-if="frame.front !== null"
        :x="badgeX('front', frame.front)"
        :y="frontY"
        class="cv__badge tone-gold"
        data-queue-pointer="front"
        :data-pointer-index="frame.front"
      >
        front
      </text>
      <text
        v-if="frame.rear !== null"
        :x="badgeX('rear', frame.rear)"
        :y="rearY"
        class="cv__badge tone-cyan"
        data-queue-pointer="rear"
        :data-pointer-index="frame.rear"
      >
        {{ frame.rear === cells.length ? 'rear=' + frame.rear : 'rear' }}
      </text>
    </template>
  </g>
</template>

<style scoped>
.sq-wrap-path {
  fill: none;
  stroke: var(--cv-cyan);
  stroke-width: 2.5;
  stroke-dasharray: 6 5;
  stroke-linecap: round;
}
.sq-wrap-path.tone-gold {
  stroke: var(--cv-amber);
}
.sq-wrap-arrow {
  fill: none;
  stroke: var(--cv-cyan);
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.sq-wrap-arrow.tone-gold {
  stroke: var(--cv-amber);
}
.sq-wrap-label {
  fill: var(--cv-cyan);
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 700;
  text-anchor: middle;
}
.sq-wrap-label.tone-gold {
  fill: var(--cv-amber);
}
@media (max-width: 900px) {
  .sq-wrap-label {
    font-size: 28px;
    transform: translateY(10px);
  }
}
.sq-ghost-cell {
  fill: var(--cv-amber);
  stroke: var(--cv-amber);
  stroke-width: 1.5;
}
.sq-ghost-val {
  fill: var(--cv-amber-ink);
  font-family: var(--font-mono);
  font-size: 26px;
  font-weight: 600;
  text-anchor: middle;
}
</style>
