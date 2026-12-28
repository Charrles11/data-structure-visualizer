<script setup>
/**
 * 图渲染器：邻接矩阵 / 邻接表 / BFS / DFS / Prim / Kruskal / Dijkstra /
 *          Floyd / BellmanFord / 拓扑排序 / 关键路径
 *
 * state 约定
 *   nodes     : [{ id, x, y }]         x/y 取 0~1 归一化
 *   edges     : [{ u, v, w, state }]   state: '' | 'tree' | 'hot' | 'drop'
 *   directed  : 有向图
 *   visited   : [id]   已访问
 *   current   : 当前顶点
 *   scanning  : [id]   正在检查的邻居
 *   queue / stack : [id]  容器内容（队列条 / 栈条）
 *   labels    : [{ id, text, tone }]  节点旁小标注（dist / 入度 / 最早开始）
 *   note      : 顶部提示
 */
import { computed, ref } from 'vue'
import { useTeachingMotion } from '@/composables/useTeachingMotion'

import { useNodeSelection } from '@/composables/useNodeSelection'

const emit = defineEmits(['inspect', 'select'])
const props = defineProps({
  motion: Object,
  change: Object,
  mobile: Boolean,
  selection: { default: undefined },
  state: { type: Object, default: null },
  empty: { type: Boolean, default: false },
})

const compact = computed(() => props.state?.compact === true)
const readable = computed(
  () => props.mobile && compact.value && props.state.nodes.every((n) => n.id.length <= 2),
)
const shortLayout = computed(() => readable.value || (props.mobile && props.change?.bfs))
// Prim 与 Kruskal 共用固定图。把 C 放在环内，十条边无需交叉。
const custom = computed(() => props.state?.customGraph)
const mst = computed(() => !custom.value && props.mobile && props.state?.layout === 'mst')
const phone = computed(() => props.mobile && !compact.value && !mst.value)
const mstPositions = {
  A: { x: 38, y: 155 },
  B: { x: 167, y: 76 },
  C: { x: 240, y: 165 },
  D: { x: 155, y: 262 },
  E: { x: 372, y: 76 },
  F: { x: 472, y: 240 },
}
const VB_W = computed(() => (phone.value || mst.value || compact.value ? 520 : 1000))
const VB_H = computed(() =>
  phone.value ? 360 : mst.value ? 300 : shortLayout.value ? 188 : compact.value ? 310 : 520,
)
const R = computed(() => (phone.value ? 25 : mst.value ? 28 : compact.value ? 23 : 22))
const padX = computed(() => (compact.value ? 43 : 90))
const padTop = computed(() => (shortLayout.value ? 22 : compact.value ? 34 : 70))
const padBottom = computed(() => (shortLayout.value ? 22 : compact.value ? 44 : 100))

const nodes = computed(() => props.state?.nodes || [])
const { selected, nodeProps, incident } = useNodeSelection(nodes, emit, props)
const pos = computed(() => {
  const m = new Map()
  nodes.value.forEach((n) => {
    if (custom.value) {
      const x = phone.value ? 35 + n.x * 470 : 88 + n.x * 866
      const y = phone.value ? 60 + n.y * (props.state.stack ? 180 : 217) : 80 + n.y * 330
      return m.set(n.id, { x, y })
    }
    if (mst.value) return m.set(n.id, mstPositions[n.id])
    if (phone.value) {
      // 与 Prim 共用同一带权图时沿用相同的平面布局。
      if (props.state.layout === 'distance') {
        const pos = mstPositions[n.id]
        return m.set(n.id, { x: pos.x, y: pos.y * 0.91 })
      }
      return m.set(n.id, {
        x: props.state.stack ? 12 + n.x * 495 : 12 + n.x * 535,
        y: 53 + n.y * 228,
      })
    }
    m.set(n.id, {
      x: padX.value + (n.x ?? 0.5) * (VB_W.value - 2 * padX.value),
      y: padTop.value + (n.y ?? 0.5) * (VB_H.value - padTop.value - padBottom.value),
    })
  })
  return m
})

const visited = computed(() => new Set(props.state?.visited || []))
const discovered = computed(() => new Set(props.state?.discovered || []))
const scanning = computed(() => new Set(props.state?.scanning || []))

const items = computed(() =>
  nodes.value.map((n) => {
    const p = pos.value.get(n.id) || { x: VB_W.value / 2, y: VB_H.value / 2 }
    return {
      ...n,
      cx: p.x,
      cy: p.y,
      on: n.id === props.state?.current,
      done: visited.value.has(n.id),
      scan: scanning.value.has(n.id),
      queued:
        discovered.value.has(n.id) && !visited.value.has(n.id) && n.id !== props.state?.current,
    }
  }),
)

const byId = computed(() => new Map(items.value.map((n) => [n.id, n])))

const edges = computed(() => {
  const labels = []
  const list = props.state?.edges || []
  return list
    .map((e) => {
      const a = byId.value.get(e.u)
      const b = byId.value.get(e.v)
      if (!a || !b) return null
      const dx = b.cx - a.cx
      const dy = b.cy - a.cy
      const len = Math.hypot(dx, dy) || 1
      const ux = dx / len
      const uy = dy / len
      // 双向弧各自沿法线错开。稠密图优先在本边上选不遮挡节点或其它权值的位置。
      const shift =
        custom.value && props.state.directed && list.some((l) => l.u === e.v && l.v === e.u)
          ? 11
          : 0
      const px = a.cx - uy * shift,
        py = a.cy + ux * shift
      let mx = px + dx / 2,
        my = py + dy / 2 + (mst.value || phone.value ? 8 : -8)
      if (custom.value && e.w !== '') {
        const width = String(e.w).length * (phone.value ? 13 : 10) + 6
        let best = -Infinity
        for (const t of [0.5, 0.4, 0.6, 0.3, 0.7, 0.24, 0.76]) {
          const x = px + t * dx,
            y = py + t * dy
          const clear = Math.min(
            ...items.value.map((n) => Math.hypot(n.cx - x, n.cy - y) - R.value - width / 2),
            ...labels.map((l) =>
              Math.max(
                Math.abs(l.x - x) - (l.width + width) / 2,
                Math.abs(l.y - y) - (phone.value ? 24 : 19),
              ),
            ),
          )
          const score = Math.min(5, clear) - Math.abs(0.5 - t)
          if (score > best) {
            best = score
            mx = x
            my = y + (phone.value ? 7 : 5)
          }
        }
        labels.push({ x: mx, y: my - (phone.value ? 7 : 5), width })
      }
      return {
        ...e,
        x1: px + ux * R.value,
        y1: py + uy * R.value,
        x2: px + dx - ux * (R.value + 2),
        y2: py + dy - uy * (R.value + 2),
        mx,
        my,
        cls: e.state || (e.inTree ? 'tree' : ''),
        w: e.w,
        directed: Boolean(props.state?.directed),
      }
    })
    .filter(Boolean)
})

// 以本步实际访问的端点定向。无向边的存储顺序不代表本次访问方向。
const trace = ref(null)
const path = computed(() => {
  const visit = props.change?.edge
  if (!visit) return null
  const e = edges.value.find(
    ({ u, v }) =>
      (u === visit.from && v === visit.to) ||
      (!props.state.directed && v === visit.from && u === visit.to),
  )
  if (!e) return null
  const reverse = e.u !== visit.from
  const dx = (e.x2 - e.x1) * (reverse ? -1 : 1)
  const dy = (e.y2 - e.y1) * (reverse ? -1 : 1)
  return {
    x: reverse ? e.x2 : e.x1,
    y: reverse ? e.y2 : e.y1,
    dx,
    dy,
    length: Math.hypot(dx, dy),
    angle: (Math.atan2(dy, dx) * 180) / Math.PI,
  }
})
useTeachingMotion(props, ({ edge }, animate) => {
  if (!edge || !path.value) return
  const { dx, dy } = path.value
  animate(trace.value, [
    { transform: 'translate(0,0)', opacity: 0 },
    { opacity: 1, offset: 0.12 },
    { opacity: 1, offset: 0.85 },
    { transform: `translate(${dx}px,${dy}px)`, opacity: 0 },
  ])
})
const labels = computed(() => {
  const list = props.state?.labels || []
  return list
    .map((l, i) => {
      const n = byId.value.get(l.id)
      if (!n) return null
      // 邻接表较长，分两行排列。其他算法将每个顶点与对应数值排成一列。
      if (custom.value && !phone.value) {
        const x = ((i + 0.5) * 1000) / list.length
        return { ...l, x, y: bar.value ? 442 : 492, titleX: x, titleY: bar.value ? 418 : 466 }
      }
      if (phone.value) {
        if (props.state.layout === 'adjacency')
          return {
            ...l,
            x: (l.id.length > 1 ? 43 : 36) + (i % 3) * 172,
            y: 307 + Math.floor(i / 3) * 40,
            titleX: 7 + (i % 3) * 172,
            titleY: 307 + Math.floor(i / 3) * 40,
          }
        return {
          ...l,
          x: ((i + 0.5) * 520) / list.length,
          y: bar.value ? 300 : 343,
          titleX: ((i + 0.5) * 520) / list.length,
          titleY: bar.value ? 273 : 311,
        }
      }
      if (props.change?.bfs) {
        // 将距离放在环形布局外侧，避开中间的连线。
        const left = n.cx < VB_W.value / 2 - 1
        return { ...l, x: n.cx + (left ? -31 : 31), y: n.cy + 6, anchor: left ? 'end' : 'start' }
      }
      if (readable.value)
        return { ...l, x: n.cx + (n.cx > 400 ? -76 : 26), y: n.cy + (n.cy < 60 ? 6 : -16) }
      return { ...l, x: n.cx + 30, y: n.cy - 24 }
    })
    .filter(Boolean)
})

const queue = computed(() => props.state?.queue || [])
const stack = computed(() => props.state?.stack || [])
const bar = computed(() => {
  if (queue.value.length) return { title: '队列 Q', list: queue.value, tone: 'cyan' }
  if (stack.value.length) return { title: '栈 S', list: stack.value, tone: 'gold' }
  return null
})
</script>

<template>
  <svg
    v-if="items.length"
    class="cv"
    :class="{ readable, mst, phone, custom }"
    :viewBox="`0 0 ${VB_W} ${VB_H}`"
    preserveAspectRatio="xMidYMid meet"
  >
    <defs>
      <marker
        id="gArrow"
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M0,0 L10,5 L0,10 z" fill="var(--cv-ink-75)" />
      </marker>
      <marker
        id="gArrowHot"
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M0,0 L10,5 L0,10 z" fill="var(--cv-amber)" />
      </marker>
    </defs>

    <text v-if="state?.note" :x="VB_W / 2" y="32" class="cv__note">
      {{
        custom && phone && state.note.length > 21 ? state.note.replaceAll(' → ', '→') : state.note
      }}
    </text>

    <g>
      <line
        v-for="(e, k) in edges"
        :key="'e' + k"
        :x1="e.x1"
        :y1="e.y1"
        :x2="e.x2"
        :y2="e.y2"
        class="cv__edge"
        :class="[
          `is-${e.cls || 'plain'}`,
          {
            'is-related': incident(e.u, e.v),
            'is-tree': change?.bfs && e.cls === 'hot' && e.inTree,
            'is-route': change?.bfs && e.onRoute,
            'is-extension': change?.bfs && e.cls === 'hot' && change.edge?.kind === 'discover',
          },
        ]"
        :marker-end="
          state?.directed === false
            ? undefined
            : e.cls === 'hot'
              ? 'url(#gArrowHot)'
              : 'url(#gArrow)'
        "
      />
      <g
        v-if="path && change.bfs"
        class="bfs-visit"
        :data-kind="change.edge.kind"
        :data-from="change.edge.from"
        :data-to="change.edge.to"
        :transform="`translate(${path.x} ${path.y}) rotate(${path.angle})`"
        pointer-events="none"
        aria-hidden="true"
      >
        <line
          class="bfs-stroke"
          :x2="path.length"
          :stroke-dasharray="change.edge.kind === 'skip' ? '6 7' : path.length"
        />
        <path
          v-if="change.edge.kind === 'skip'"
          :transform="`translate(${path.length - 6} 0)`"
          d="M0 -6 V6"
        />
        <path
          v-else
          class="bfs-tip"
          :transform="`translate(${path.length * 0.78} 0)`"
          d="M-7 -7 L0 0 L-7 7"
        />
      </g>
      <circle
        v-else-if="path"
        ref="trace"
        class="edge-visit"
        :cx="path.x"
        :cy="path.y"
        :data-from="change.edge.from"
        :data-to="change.edge.to"
        r="10"
        opacity="0"
        fill="var(--cv-cyan)"
        stroke="var(--am-bg)"
        stroke-width="3"
        pointer-events="none"
        aria-hidden="true"
      />
      <text
        v-for="(e, k) in edges"
        :key="'w' + k"
        :x="e.mx"
        :y="e.my"
        class="cv__w"
        :class="`is-${e.cls || 'plain'}`"
      >
        {{ e.w }}
      </text>
    </g>

    <g v-for="n in items" :key="n.id" :data-graph-node="n.id" v-bind="nodeProps(n, n.id)">
      <circle :cx="n.cx" :cy="n.cy" :r="R + 7" class="selection-ring" />
      <circle
        :cx="n.cx"
        :cy="n.cy"
        :r="R"
        class="cv__node node-body"
        :data-follow="change?.bfs && n.scan ? '' : undefined"
        :class="{ 'is-on': n.on, 'is-done': n.done, 'is-scan': n.scan, 'is-queued': n.queued }"
      />
      <text
        :x="n.cx"
        :y="n.cy + (phone || mst ? 9 : 6)"
        class="cv__val"
        :textLength="n.id.length > 2 ? R * 1.8 : undefined"
        lengthAdjust="spacingAndGlyphs"
        :class="{ 'is-long': compact && n.id.length > 4 }"
      >
        {{ n.id }}
      </text>
    </g>

    <g pointer-events="none" v-for="(l, k) in labels" :key="'l' + k">
      <text
        v-if="phone || custom"
        :x="l.titleX"
        :y="l.titleY"
        class="legend-id"
        :text-anchor="phone && state.layout === 'adjacency' ? 'start' : 'middle'"
      >
        {{ l.id }}
      </text>
      <rect
        v-if="change?.edge?.updated && change.edge.to === l.id"
        class="distance-update"
        :x="phone || custom ? l.x - 24 : l.x - 5"
        :y="l.y - 20"
        :width="phone || custom ? 48 : l.text.length * 12 + 12"
        height="27"
        rx="5"
        fill="var(--cv-fill-10)"
        stroke="var(--cv-cyan)"
        stroke-width="2"
      />
      <text
        :x="l.x"
        :y="l.y"
        class="cv__label"
        :data-distance-node="change?.bfs ? l.id : undefined"
        :textLength="
          custom && state.layout === 'adjacency' && l.text.length > 8
            ? phone
              ? 124
              : 148
            : custom && phone && labels.length === 6 && l.text.length > 5
              ? 74
              : undefined
        "
        lengthAdjust="spacingAndGlyphs"
        :text-anchor="
          l.anchor ??
          ((phone && state.layout !== 'adjacency') || (!phone && custom) ? 'middle' : 'start')
        "
        :class="`tone-${l.tone || 'gold'}`"
      >
        {{ l.text }}
      </text>
    </g>

    <!-- 队列 / 栈条 -->
    <g
      v-if="bar"
      :transform="
        phone ? 'translate(36 310) scale(1.4)' : `translate(${VB_W / 2 - 160}, ${VB_H - 62})`
      "
    >
      <rect x="0" y="0" width="320" height="34" rx="4" class="cv__barBox" />
      <text x="10" y="22" class="cv__barTitle">{{ bar.title }}</text>
      <g v-for="(v, k) in bar.list" :key="k">
        <rect
          :x="62 + k * 32"
          y="5"
          width="28"
          height="24"
          rx="3"
          class="cv__barItem"
          :class="[`tone-${bar.tone}`, { 'is-related': selected === v }]"
        />
        <text
          :x="76 + k * 32"
          :textLength="String(v).length > 2 ? 26 : undefined"
          lengthAdjust="spacingAndGlyphs"
          y="22"
          class="cv__barVal"
        >
          {{ v }}
        </text>
      </g>
      <text v-if="!bar.list.length" x="72" y="22" class="cv__barEmpty">空</text>
    </g>
  </svg>

  <div v-else class="cv__blank">
    <p>{{ empty ? '这个算法还没有接入演示' : '当前帧没有顶点' }}</p>
  </div>
</template>

<style scoped>
.cv {
  width: 100%;
  height: 100%;
  display: block;
}

.cv__note {
  fill: var(--cv-ink-82);
  font-size: 15px;
  text-anchor: middle;
}

.cv__edge {
  stroke: var(--cv-ink-45);
  stroke-width: 1.5;
  transition:
    stroke 0.22s ease,
    stroke-width 0.22s ease;
}

.cv__edge.is-tree {
  stroke: var(--cv-ink);
  stroke-width: 2.6;
}

.cv__edge.is-hot {
  stroke: var(--cv-amber);
  stroke-width: 3;
}

.cv__edge.is-drop {
  stroke: rgba(255, 120, 120, 0.55);
  stroke-dasharray: 5 4;
}

.cv__w {
  fill: var(--cv-ink-75);
  font-family: var(--font-mono);
  font-size: 12px;
  text-anchor: middle;
}

.cv__w.is-tree {
  fill: var(--cv-ink);
  font-weight: 700;
}

.cv__w.is-hot {
  fill: var(--cv-amber);
  font-weight: 700;
}

.cv__w.is-drop {
  fill: rgba(255, 160, 160, 0.9);
}

.cv__node {
  fill: var(--cv-fill-10);
  stroke: var(--cv-ink-72);
  stroke-width: 1.6;
  transition: fill 0.22s ease;
}

.cv__node.is-queued {
  stroke: var(--cv-cyan);
  stroke-dasharray: 4 2;
}
.cv__val.is-long {
  font-size: 12px;
}
.cv__node.is-done {
  fill: var(--cv-green-soft);
  stroke: var(--cv-ink);
}

.cv__node.is-scan {
  stroke: var(--cv-cyan);
  stroke-width: 2.6;
}

.cv__node.is-on {
  fill: var(--cv-emph);
  stroke: var(--cv-emph-stroke);
}

.cv__val {
  fill: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 15px;
  font-weight: 700;
  text-anchor: middle;
}

.cv__node.is-on + .cv__val {
  fill: var(--cv-emph-ink);
}

.cv__label {
  font-family: var(--font-mono);
  font-size: 12px;
}

.cv__label.tone-gold {
  fill: var(--cv-amber);
}

.cv__label.tone-cyan {
  fill: var(--cv-cyan);
}

.cv__barBox {
  fill: var(--cv-ghost-bg);
  stroke: var(--cv-ink-40);
}

.cv__barTitle {
  fill: var(--cv-ink-82);
  font-size: 12px;
}

.cv__barItem {
  stroke: var(--cv-ink-60);
}

.cv__barItem.tone-cyan {
  fill: rgba(110, 231, 255, 0.22);
}

.cv__barItem.tone-gold {
  fill: rgba(255, 217, 43, 0.22);
}

.cv__barVal {
  fill: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 12px;
  text-anchor: middle;
}

.cv__barEmpty {
  fill: var(--cv-ink-70);
  font-size: 12px;
}

.cv__blank {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  font-size: 14px;
  color: var(--cv-ink-60);
}
.readable .cv__val {
  font-size: 26px;
  transform: translateY(3px);
}
.readable .cv__label {
  font-size: 22px;
  paint-order: stroke;
  stroke: var(--am-bg);
  stroke-width: 4px;
}

.mst .cv__val {
  font-size: 27px;
}
.mst .cv__note,
.mst .cv__w {
  font-size: 24px;
}
.mst .cv__w {
  paint-order: stroke;
  stroke: var(--am-bg);
  stroke-width: 10;
  stroke-linejoin: round;
  fill: var(--cv-ink);
}
.mst .cv__w.is-hot {
  fill: var(--cv-amber);
}
.mst .cv__edge {
  stroke-width: 3;
}
.mst .cv__edge:is(.is-tree, .is-hot) {
  stroke-width: 5;
}
.phone {
  min-width: 260px;
  min-height: 180px;
  flex-shrink: 0;
}
.phone .cv__val {
  font-size: 26px;
}
.phone .cv__edge {
  stroke-width: 3;
}
.phone .cv__edge:is(.is-tree, .is-hot) {
  stroke-width: 5;
}
.phone :is(.cv__label, .cv__w, .cv__note, .legend-id) {
  font-size: 21px;
}
.phone .legend-id {
  fill: var(--cv-ink-82);
  font-weight: 700;
}
.phone .cv__w {
  paint-order: stroke;
  stroke: var(--am-bg);
  stroke-width: 8;
  stroke-linejoin: round;
}
.phone :is(.cv__barTitle, .cv__barVal) {
  font-size: 16px;
}
.custom:not(.phone) :is(.cv__w, .cv__label, .legend-id) {
  font-size: 16px;
  paint-order: stroke;
  stroke: var(--am-bg);
  stroke-width: 5px;
}
.custom .legend-id {
  fill: var(--cv-ink-82);
}
</style>
