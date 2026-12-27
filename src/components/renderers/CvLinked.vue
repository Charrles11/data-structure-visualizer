<script setup>
/**
 * 链表渲染器：单链表 / 双链表 / 循环链表 / 静态链表
 *
 * state 约定
 *   nodes     : [{ id, val, next, prior, head, empty }]
 *   pointers  : [{ id, label, tone }]      指针标签挂在节点下方
 *   active    : 当前操作节点 id
 *   newId     : 刚申请的新节点（虚线高亮）
 *   linkFrom / linkTo : 本帧正在改的那条边
 *   doubly    : 双链表（每节点三段）
 *   circular  : 循环链表（尾回指头画弧线）
 *   note      : 顶部提示
 */
import { computed, ref, useId, watch } from 'vue'

import { useNodeSelection } from '@/composables/useNodeSelection'

const emit = defineEmits(['inspect', 'select'])
const props = defineProps({
  mobile: Boolean,
  interactive: Boolean,
  prediction: Object,
  selection: { default: undefined },
  state: { type: Object, default: null },
  empty: { type: Boolean, default: false },
  change: { type: Object, default: null },
  motion: { type: Object, default: null },
  studio: Boolean,
})

const VB_W = 1000
const VB_H = 540

const doubly = computed(() => Boolean(props.state?.doubly))
const circular = computed(() => Boolean(props.state?.circular))

const nodes = computed(() => props.state?.nodes || [])
const { nodeProps, incident } = useNodeSelection(nodes, emit, props)
function nodeInteraction(node) {
  if (!props.interactive) return {}
  const option = props.prediction?.options?.find(({ id }) => id === node.id)
  if (props.prediction && !option) return {}
  const bindings = nodeProps(node, node.head ? '头结点' : node.val)
  if (option) bindings['aria-label'] = '预测 next 指向 ' + option.option
  return bindings
}

const teaching = computed(() => Number.isInteger(props.state?.slotCount))
const editor = computed(() => props.state?.editor)
const svg = ref(null)
const arrowId = useId()

const compact = computed(() => props.mobile && !editor.value && !teaching.value)
const BOX_H = 44
const denseDouble = computed(() => compact.value && doubly.value && !circular.value)
const dataWidth = computed(() =>
  Math.max(
    denseDouble.value ? 40 : 46,
    ...nodes.value.map(
      (n) =>
        String(n.val).length * (props.mobile && !editor.value ? 17 : 13) +
        (denseDouble.value ? 6 : 10),
    ),
  ),
)
const pointerWidth = computed(() => (denseDouble.value ? 16 : 22))

const boxW = computed(() =>
  doubly.value ? dataWidth.value + pointerWidth.value * 2 : dataWidth.value + pointerWidth.value,
)

const layout = computed(() => {
  const n = props.state?.slotCount ?? (nodes.value.length || 1)
  const gap = compact.value && !props.state.tailInsert ? (denseDouble.value ? 16 : 28) : 38
  const w = boxW.value
  const total = n * w + (n - 1) * gap
  const scale = 1
  const startX = Math.max(40, (VB_W - total * scale) / 2)
  const y = teaching.value && !editor.value ? 184 : 200
  return { n, gap, w, total, scale, startX, y }
})

// 密集链表保留节点宽度。尾部为 NULL 的完整标签预留位置。
const wide = computed(() => layout.value.n > 5 || dataWidth.value > 50)
const span = computed(() => Math.max(450, layout.value.total + 128))
const compactWidth = computed(() =>
  Math.max(390, layout.value.total + (circular.value ? 44 : props.state.tailInsert ? 164 : 92)),
)
const readable = computed(() => props.mobile && teaching.value)
const viewBox = computed(() => {
  if (compact.value)
    return [
      layout.value.startX +
        layout.value.total / 2 -
        compactWidth.value / 2 +
        (circular.value || props.state.tailInsert ? 0 : 32),
      60,
      compactWidth.value,
      circular.value ? 296 : 252,
    ].join(' ')
  if (editor.value) {
    const width = Math.max(320, layout.value.total + 56)
    return [layout.value.startX + layout.value.total / 2 - width / 2, 112, width, 182].join(' ')
  }
  if (readable.value) {
    const width = Math.max(340, layout.value.total + 52)
    return layout.value.startX + layout.value.total / 2 - width / 2 + ' 66 ' + width + ' 260'
  }
  if (wide.value) return `${layout.value.startX - 40} 66 ${span.value} 288`
  if (!teaching.value) return `0 0 ${VB_W} ${VB_H}`
  const { total, scale } = layout.value
  const width = Math.min(VB_W, Math.max(420, total * scale + 100))
  return `${(VB_W - width) / 2} 20 ${width} 340`
})

// 新节点未接入主链时停在预留槽下方。边、标签和节点共享同一坐标。
const lift = ref(0)
const stagingGap = 46
function nodeOffset(id) {
  if (!teaching.value || editor.value) return 0
  if (props.state.newId === id) return stagingGap
  return props.motion?.stagedId === id ? lift.value : 0
}

const items = computed(() =>
  nodes.value.map((n, i) => {
    const L = layout.value
    const slot = teaching.value ? n.slot : i
    return {
      ...n,
      i: slot,
      x: L.startX + slot * (L.w + L.gap) * L.scale,
      w: L.w * L.scale,
      y: L.y + nodeOffset(n.id),
      on: n.id === props.state?.active,
      fresh: n.id === props.state?.newId || props.state?.added?.includes(n.id),
    }
  }),
)

const byId = computed(() => {
  const m = new Map()
  items.value.forEach((n) => m.set(n.id, n))
  return m
})

function changed(id, field) {
  return props.change?.links?.some((item) => item.id === id && item.field === field)
}

/* 连线：next 用上方弧线，prior 用下方弧线 */
const links = computed(() => {
  const out = []
  items.value.forEach((n) => {
    if (n.next !== null && n.next !== undefined) {
      const to = byId.value.get(n.next)
      if (to) {
        out.push({
          source: n.id,
          target: to.id,
          key: `n-${n.id}-${to.id}`,
          d: nextPath(n, to),
          related: incident(n.id, to.id),
          hot: props.state?.linkFrom === n.id && props.state?.linkTo === to.id,
          changed: changed(n.id, 'next'),
          kind: 'next',
        })
      }
    }
    if (doubly.value && n.prior !== null && n.prior !== undefined) {
      const to = byId.value.get(n.prior)
      if (to) {
        out.push({
          key: `p-${n.id}-${to.id}`,
          d: priorPath(n, to),
          related: incident(n.id, to.id),
          hot: props.state?.linkFrom === n.id && props.state?.linkTo === to.id,
          changed: changed(n.id, 'prior'),
          kind: 'prior',
        })
      }
    }
  })
  return out
})

// Draw removed links only when both endpoints still exist in this layout.
const oldLinks = computed(() =>
  (props.change?.links ?? []).flatMap(({ id, field, from }) => {
    const source = byId.value.get(id)
    const target = byId.value.get(from)
    if (!source || !target) return []
    const d = field === 'next' ? nextPath(source, target) : priorPath(source, target)
    return [{ key: id + '-' + field, d }]
  }),
)

function priorPath(from, to) {
  if (circular.value && to.i >= from.i) {
    const start = from.x + from.w * 0.25
    const end = to.x + to.w * 0.75
    const y = from.y + BOX_H
    return `M${start},${y} C${start - 25},${y + 126} ${end + 16},${y + 126} ${end},${y}`
  }
  const bend = circular.value && from.i - to.i > 1 ? 82 : 30
  return arc(from.x, from.y + BOX_H / 2, to.x + to.w, to.y + BOX_H / 2, bend)
}

function nextPath(from, to) {
  if (((circular.value || editor.value) && to.i <= from.i) || (teaching.value && from.id === to.id))
    return loop(from, to)
  if ((teaching.value || circular.value || compact.value) && Math.abs(from.i - to.i) > 1) {
    const startX = from.x + from.w
    const endX = to.x
    const y = from.y + BOX_H / 2
    return `M${startX},${y} C${startX + 18},${y - 105} ${endX - 18},${y - 105} ${endX},${y}`
  }
  return arc(from.x + from.w, from.y + BOX_H / 2, to.x, to.y + BOX_H / 2, -30)
}

function loop(from, to) {
  const start = from.x + from.w * 0.8
  const end = to.x + to.w * 0.35
  const y = from.y
  return `M${start},${y} C${start + 25},${y - 108} ${end - 16},${y - 108} ${end},${y}`
}

function arc(x1, y1, x2, y2, bulge) {
  const mx = (x1 + x2) / 2
  return `M${x1},${y1} Q${mx},${(y1 + y2) / 2 + bulge} ${x2},${y2}`
}

const proposed = computed(() => {
  const source = byId.value.get(props.prediction?.source)
  const target = byId.value.get(props.prediction?.target)
  if (!source || !props.prediction?.choice) return null
  if (target) return nextPath(source, target)
  return 'M' + (source.x + source.w) + ',' + source.y + ' l18,-42'
})

const pointers = computed(() => {
  const list = props.state?.pointers || []
  const stack = {}
  return list
    .map((p) => {
      const n = byId.value.get(p.id)
      if (!n) return null
      stack[n.id] = (stack[n.id] || 0) + 1
      return {
        ...p,
        changed: p.changed || props.change?.pointers?.some(({ label }) => label === p.label),
        x: n.x + n.w / 2,
        y:
          n.y + BOX_H + (readable.value ? 24 : 30) + (stack[n.id] - 1) * (readable.value ? 28 : 22),
      }
    })
    .filter(Boolean)
})

watch(
  () => props.motion,
  (motion, _previous, onCleanup) => {
    lift.value = 0
    if (!motion || !svg.value) return
    // 只在相邻帧接入或重看本步时归位。中断、拖动和减少动画直接使用目标快照。
    let ticket
    if (motion.stagedId != null && props.state.newId == null && byId.value.has(motion.stagedId)) {
      const start = performance.now()
      lift.value = stagingGap
      const tick = (now) => {
        const t = Math.min(1, Math.max(0, (now - start) / motion.duration))
        lift.value = stagingGap * (1 - t) ** 3
        if (t < 1) ticket = requestAnimationFrame(tick)
      }
      ticket = requestAnimationFrame(tick)
    }
    const animations = [...svg.value.querySelectorAll('.is-changed')].flatMap((element) => {
      if (!element.animate) return []
      const frames = element.classList.contains('cv__pointer')
        ? [
            { transform: 'translateY(8px)', opacity: 0 },
            { transform: 'translateY(0)', opacity: 1 },
          ]
        : element.classList.contains('cv__link')
          ? [
              { strokeDasharray: '1 1', strokeDashoffset: '1', opacity: 0.35 },
              { strokeDasharray: '1 1', strokeDashoffset: '0', opacity: 1 },
            ]
          : [{ opacity: 0.35 }, { opacity: 1 }]
      const delay = element.classList.contains('cv__pointer')
        ? Math.min(110, motion.duration * 0.25)
        : 0
      return [
        element.animate(frames, {
          duration: motion.duration,
          delay,
          fill: 'both',
          easing: 'ease-out',
        }),
      ]
    })
    onCleanup(() => {
      if (ticket !== undefined) cancelAnimationFrame(ticket)
      animations.forEach((animation) => animation.cancel())
    })
  },
  { flush: 'post' },
)
</script>

<template>
  <svg
    v-if="items.length || teaching || compact || state?.emptyLabel"
    ref="svg"
    class="cv"
    :viewBox="viewBox"
    :class="{
      compact,
      readable,
      'cv--wide': wide,
      'cv--editor': editor,
      'cv--linked-studio': studio,
    }"
    :style="
      compact
        ? { minWidth: compactWidth * 0.51 + 'px', minHeight: circular ? '163px' : '139px' }
        : editor
          ? { minWidth: (layout.total + 56) * 0.74 + 'px' }
          : readable
            ? { minWidth: (layout.total + 52) * 0.4 + 'px' }
            : wide
              ? { minWidth: span * 0.65 + 'px', minHeight: '188px' }
              : null
    "
    preserveAspectRatio="xMidYMid meet"
  >
    <defs>
      <marker
        :id="arrowId"
        viewBox="0 0 8 8"
        refX="7"
        refY="4"
        markerWidth="5"
        markerHeight="5"
        orient="auto"
      >
        <path d="M0,0 L8,4 L0,8 Z" fill="context-stroke" />
      </marker>
    </defs>
    <text
      v-if="state?.note"
      :x="wide ? layout.startX + layout.total / 2 : VB_W / 2"
      :y="compact || readable ? 94 : wide ? 94 : 52"
      class="cv__note"
    >
      {{ state.note }}
    </text>

    <text
      v-if="(compact || state?.emptyLabel) && !items.length"
      :class="{ 'is-changed': state.emptyLabel && change?.pointers?.length }"
      x="500"
      y="220"
      class="cv__note"
    >
      {{ state.emptyLabel || (state.tailInsert ? 'L = NULL' : 'NULL') }}
    </text>
    <!-- 连线 -->
    <g>
      <path
        v-for="l in oldLinks"
        :key="l.key"
        :d="l.d"
        class="cv__old-link"
        :marker-end="`url(#${arrowId})`"
      >
        <title>修改前的连接</title>
      </path>
      <path
        v-for="l in links"
        :key="l.key"
        :d="l.d"
        pathLength="1"
        :marker-end="`url(#${arrowId})`"
        class="cv__link"
        :data-source="l.source"
        :data-target="l.target"
        :class="{
          'is-hot': l.hot,
          'is-prior': l.kind === 'prior',
          'is-changed': l.changed,
          'is-related': l.related && !l.changed,
        }"
      />
    </g>

    <path v-if="proposed" :d="proposed" class="proposal" :marker-end="`url(#${arrowId})`" />
    <!-- 节点 -->
    <g
      v-for="n in items"
      :key="n.id"
      :data-node-id="n.id"
      :class="{
        'is-removed': n.removed,
        'is-changed':
          ((editor || state.emptyLabel) && n.fresh) || (teaching && n.fresh && !motion?.stagedId),
      }"
      :aria-label="
        editor
          ? '节点 ' +
            n.id +
            '，值 ' +
            n.val +
            (n.removed
              ? '，已移出'
              : n.end
                ? '，后继未显示'
                : n.next == null
                  ? '，指向空'
                  : '，指向节点 ' + n.next)
          : undefined
      "
      :role="editor ? 'img' : undefined"
      :data-follow="n.on || n.fresh ? '' : null"
      v-bind="nodeInteraction(n)"
    >
      <text v-if="editor || state.showIds" :x="n.x + n.w / 2" :y="n.y - 10" class="cv__identity">
        #{{ n.id }}
      </text>
      <text v-if="n.removed" :x="n.x + n.w / 2" :y="n.y + 72" class="cv__identity">已移出</text>
      <rect :x="n.x - 6" :y="n.y - 6" :width="n.w + 12" height="56" rx="7" class="selection-ring" />
      <rect
        :x="n.x"
        :y="n.y"
        :width="n.w"
        height="44"
        rx="3"
        class="cv__box"
        :class="{ 'is-on': n.on, 'is-fresh': n.fresh, 'is-detached': n.detached }"
      />

      <!-- 双链表：prior 区 -->
      <template v-if="doubly">
        <line
          :x1="n.x + pointerWidth * layout.scale"
          :y1="n.y"
          :x2="n.x + pointerWidth * layout.scale"
          :y2="n.y + 44"
          class="cv__div"
        />
        <line
          :x1="n.x + (pointerWidth + dataWidth) * layout.scale"
          :y1="n.y"
          :x2="n.x + (pointerWidth + dataWidth) * layout.scale"
          :y2="n.y + 44"
          class="cv__div"
        />
        <circle
          :cx="n.x + pointerWidth * layout.scale * 0.5"
          :cy="n.y + 22"
          r="3"
          class="cv__dot"
          :class="{ 'is-changed': changed(n.id, 'prior') }"
        />
        <circle
          :cx="n.x + (pointerWidth + dataWidth + pointerWidth * 0.5) * layout.scale"
          :cy="n.y + 22"
          r="3"
          class="cv__dot"
          :class="{ 'is-changed': changed(n.id, 'next') }"
        />
        <text
          :x="n.x + (pointerWidth + dataWidth / 2) * layout.scale"
          :y="n.y + 28"
          class="cv__val"
        >
          {{ n.val }}
        </text>
      </template>

      <!-- 单链表：右侧指针区一点 -->
      <template v-else>
        <line
          :x1="n.x + dataWidth * layout.scale"
          :y1="n.y"
          :x2="n.x + dataWidth * layout.scale"
          :y2="n.y + 44"
          class="cv__div"
        />
        <text
          v-if="teaching && n.next === null"
          :x="n.x + (dataWidth + pointerWidth * 0.5) * layout.scale"
          :y="n.y + 26"
          class="cv__nil"
          :class="{ 'is-changed': changed(n.id, 'next') }"
        >
          {{ n.removed ? '' : (n.end ?? '∅') }}
        </text>
        <circle
          v-else
          :cx="n.x + (dataWidth + pointerWidth * 0.5) * layout.scale"
          :cy="n.y + 22"
          r="3"
          class="cv__dot"
          :class="{ 'is-changed': changed(n.id, 'next') }"
        />
        <text
          :x="n.x + (dataWidth / 2) * layout.scale"
          :y="n.y + 28"
          class="cv__val"
          :style="{ fontSize: teaching ? Math.max(9, 16 * layout.scale) + 'px' : undefined }"
        >
          {{ n.val }}
        </text>
        <text v-if="n.detached" :x="n.x + n.w / 2" :y="n.y + BOX_H + 18" class="cv__detached">
          不可达
        </text>
      </template>
    </g>

    <!-- 末尾 NULL -->
    <text
      v-if="!teaching && !circular && items.length"
      :x="items[items.length - 1].x + items[items.length - 1].w + (compact ? 42 : 34)"
      :y="layout.y + 28"
      text-anchor="middle"
      class="cv__null"
    >
      NULL
    </text>

    <!-- 指针 -->
    <g
      v-for="p in pointers"
      :key="p.label"
      class="cv__pointer"
      :aria-label="editor ? p.label : undefined"
      :class="{ 'is-changed': p.changed }"
    >
      <path
        :d="`M${p.x - 5},${p.y - 8} L${p.x + 5},${p.y - 8} L${p.x},${p.y - 1} Z`"
        class="cv__ptrArrow"
        :class="`tone-${p.tone || 'pri'}`"
      />
      <text :x="p.x" :y="p.y + 14" class="cv__ptr" :class="`tone-${p.tone || 'pri'}`">
        {{ editor && p.label.length > 10 ? p.label.slice(0, 9) + '…' : p.label }}
      </text>
    </g>
  </svg>

  <div v-else class="cv__blank">
    <p>{{ empty ? '这个算法还没有接入演示' : state?.note || '当前帧没有节点' }}</p>
  </div>
</template>

<style scoped>
.cv--editor .cv__identity {
  fill: var(--cv-ink-82);
  text-anchor: middle;
  font: 600 16px var(--font-mono);
  paint-order: stroke;
  stroke: var(--am-bg);
  stroke-width: 4px;
}
.cv--editor .cv__ptr {
  font-size: 15px !important;
}
.cv--editor .cv__val {
  font-size: 20px !important;
  transform: translateY(1px);
}
.cv--editor .cv__nil {
  font-size: 17px;
}
.cv--editor .cv__box {
  transition: none;
}
.cv--editor .is-removed {
  opacity: 0.6;
}
.cv--editor .is-removed .cv__box {
  stroke-dasharray: 5 3;
}
.proposal {
  fill: none;
  stroke: var(--cv-cyan);
  stroke-width: 2;
  stroke-dasharray: 4 3;
  vector-effect: non-scaling-stroke;
}
.cv__box.is-detached {
  stroke: var(--error);
  stroke-dasharray: 5 3;
}
.cv__nil,
.cv__detached {
  text-anchor: middle;
  font-size: 12px;
}
.cv__nil {
  fill: var(--cv-ink-70);
}
.cv__nil.is-changed,
.cv__detached {
  fill: var(--error);
}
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

.cv__box {
  fill: var(--cv-fill-09);
  stroke: var(--cv-ink-70);
  stroke-width: 1.4;
  transition:
    fill 0.22s ease,
    stroke 0.22s ease;
}

.cv__box.is-on {
  fill: var(--cv-emph);
  stroke: var(--cv-emph-stroke);
}

.cv__box.is-fresh {
  stroke: var(--cv-amber);
  stroke-dasharray: 5 3;
  stroke-width: 1.6;
}

.cv__div {
  stroke: var(--cv-ink-55);
  stroke-width: 1;
}

.cv__dot {
  fill: var(--cv-ink-75);
}

.cv__val {
  fill: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 16px;
  font-weight: 600;
  text-anchor: middle;
}

.cv__box.is-on + .cv__div + .cv__dot ~ .cv__val,
.cv__box.is-on ~ .cv__val {
  fill: var(--cv-emph-ink);
}

.cv__old-link {
  fill: none;
  stroke: var(--cv-ink-60);
  stroke-width: 2;
  stroke-dasharray: 6 4;
}
.cv__link {
  fill: none;
  stroke: var(--cv-ink-72);
  stroke-width: 1.6;
}

.cv__link.is-prior {
  stroke: var(--cv-ink-40);
  stroke-dasharray: 4 3;
}

.cv__link.is-hot,
.cv__link.is-changed {
  stroke: var(--cv-amber);
  stroke-width: 2.4;
}

.cv__link.is-changed {
  stroke-dasharray: none;
}

.cv__dot.is-changed,
.cv__pointer.is-changed :is(.cv__ptr, .cv__ptrArrow) {
  fill: var(--cv-amber);
  font-weight: 700;
}

.cv__null {
  fill: var(--cv-ink-90);
  font-family: var(--font-mono);
  font-size: 15px;
  font-weight: 700;
}

.cv__ptr {
  font-family: var(--font-mono);
  font-size: 13px;
  text-anchor: middle;
  fill: var(--cv-ink);
}

.cv__ptr.tone-gold {
  fill: var(--cv-amber);
}

.cv__ptr.tone-cyan {
  fill: var(--cv-cyan);
}

.cv__ptr.tone-pink {
  fill: var(--cv-pink);
}

.cv__ptrArrow {
  fill: var(--cv-ink);
}

.cv__ptrArrow.tone-gold {
  fill: var(--cv-amber);
}

.cv__ptrArrow.tone-cyan {
  fill: var(--cv-cyan);
}

.cv__ptrArrow.tone-pink {
  fill: var(--cv-pink);
}

.cv__blank {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  font-size: 14px;
  color: var(--cv-ink-60);
}
.cv--wide .cv__val,
.cv--wide .cv__ptr,
.cv--wide .cv__null,
.cv--wide .cv__note {
  font-size: 20px !important;
}
.cv.readable .cv__val {
  font-size: 27px !important;
  transform: translateY(3px);
}
.cv.readable .cv__ptr,
.cv.readable .cv__note {
  font-size: 24px !important;
}
.cv.readable .cv__nil,
.cv.readable .cv__detached {
  font-size: 19px;
}
.cv.compact .cv__ptr {
  paint-order: stroke;
  stroke: var(--am-bg);
  stroke-width: 5px;
  stroke-linejoin: round;
}
.cv.compact .cv__val {
  font-size: 24px !important;
}
.cv.compact :is(.cv__note, .cv__ptr, .cv__null) {
  font-size: 20px !important;
}
</style>
