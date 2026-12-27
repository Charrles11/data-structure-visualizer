<script setup>
/**
 * 数组类渲染器：顺序表 / 栈 / 队列 / 循环队列 / 排序柱状图
 *
 * state 约定
 *   arr        : 值数组
 *   bars       : true 时用柱状图（排序类）
 *   highlight  : [i]         当前关注
 *   compare    : [i, j]      正在比较的两个
 *   sorted     : [i]         已归位
 *   markers    : [{ i, label, tone }]   下标指针（low/high/i/j/top/front/rear）
 *   empty      : [i]         空位（已挖空待填）
 *   ghost      : [i]         幽灵值（枢轴暂存，不占位）
 *   note       : 画布顶部一句提示
 */
import { pointerLayout } from './pointerLayout.js'
import ArrayPointers from './ArrayPointers.vue'
import HeapTree from './HeapTree.vue'
import StackQueueMotion from './StackQueueMotion.vue'
import { useTeachingMotion } from '@/composables/useTeachingMotion'
import { computed, ref, watch } from 'vue'
import { arrayMagnitude } from '@/data/algo/_util.js'

const props = defineProps({
  studio: Boolean,
  pointerRows: { type: Number, default: 0 },
  mobile: Boolean,
  interactive: Boolean,
  prediction: Object,
  selection: { default: undefined },
  state: { type: Object, default: null },
  empty: { type: Boolean, default: false },
  change: { type: Object, default: null },
  motion: { type: Object, default: null },
})

const emit = defineEmits(['inspect', 'select'])
function pick(index, trigger) {
  if (props.state?.empty?.includes(index)) return
  emit('inspect')
  emit('select', index, trigger)
}

const adaptive = computed(() => props.studio || props.pointerRows > 0)
const emptyLeft = computed(
  () =>
    props.pointerRows &&
    Number.isInteger(props.state?.i) &&
    props.state.i < props.state.low &&
    props.state.pivotId != null,
)
const VB_H = 540
const heap = computed(() => props.state?.heapSize != null)
const readable = computed(
  () =>
    props.mobile &&
    props.state?.comparisons != null &&
    props.state?.elementIds &&
    !props.prediction,
)
const phoneBars = computed(
  () =>
    !adaptive.value &&
    props.mobile &&
    props.state?.bars &&
    !readable.value &&
    !heap.value &&
    !props.prediction,
)
const bounds = computed(() => {
  if (adaptive.value) return `0 0 ${layout.value.width} ${layout.value.height}`
  if (heap.value) return `0 -460 ${VB_W.value} 930`
  if (!readable.value) return '0 0 ' + VB_W.value + ' ' + VB_H
  const width = layout.value.slot * layout.value.n + 30
  const y = bars.value ? 130 : 96
  const height = bars.value ? 550 - y : 445 - y
  return `${(VB_W.value - width) / 2} ${y} ${width} ${height}`
})

const arr = computed(() => (props.state?.arr ? props.state.arr : []))
// 按整组数值的最大字符数留出槽宽，不让大整数相互覆盖。
const digits = computed(
  () =>
    props.state?.heapDigits ??
    Math.max(
      1,
      props.pointerRows ? String(props.state?.held?.value ?? '').length : 0,
      ...arr.value.map((value) => String(value ?? '').length),
    ),
)
const wide = computed(() => digits.value > 3 || arr.value.length > 6)
const VB_W = computed(() =>
  Math.max(
    1000,
    90 +
      (heap.value ? Math.max(4, arr.value.length) : arr.value.length) *
        Math.max(116, digits.value * 25 + 28),
  ),
)
const repeated = computed(() => {
  const seen = new Set(),
    duplicates = new Set()
  if (props.state?.held) seen.add(props.state.held.value)
  arr.value.forEach((v, i) => {
    if (props.state?.elementIds?.[i] == null) return
    if (seen.has(v)) duplicates.add(v)
    seen.add(v)
  })
  return duplicates
})
function origin(c) {
  if (!repeated.value.has(c.v) || c.id == null) return ''
  if (String(c.id).startsWith('new')) return '新' + c.id.slice(3)
  return '原' + String(c.id).replace(/^e/, '')
}
function originLabel(c) {
  const label = origin(c)
  if (!label) return ''
  return label.startsWith('新')
    ? '，第 ' + label.slice(1) + ' 次插入'
    : '，原下标 ' + label.slice(1)
}
const bars = computed(() => Boolean(props.state?.bars))

const hashSet = (k) => new Set(props.state?.[k] || [])

const hl = computed(() => hashSet('highlight'))
const cmp = computed(() => hashSet('compare'))
const srt = computed(() => hashSet('sorted'))
const emp = computed(() => hashSet('empty'))
const moved = computed(() => new Set(props.change?.moves?.map(({ id }) => id)))
const itemLayer = ref(null)

// 冒泡图与指针课程按可视区域排版，保留字号。观察外层视口，手动放大 SVG 时不改变槽位。
const chart = ref(null)
const viewport = ref({ width: 320, height: 180 })
const captionRatio = ref(0.5)
watch(
  [adaptive, chart],
  ([enabled, svg], _, onCleanup) => {
    if (!enabled || !svg) return
    const host = svg.parentElement
    // 将当前可视区中心换算成 SVG 坐标，长数组左右滚动时保留区间与枢轴提示。
    const centerCaption = () => {
      if (!props.pointerRows || !svg.clientWidth) return
      captionRatio.value = (host.scrollLeft + host.clientWidth / 2) / svg.clientWidth
    }
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = host
      if (width && height && (width !== viewport.value.width || height !== viewport.value.height))
        viewport.value = { width, height }
      centerCaption()
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(host)
    if (props.pointerRows) {
      observer.observe(svg)
      host.addEventListener('scroll', centerCaption, { passive: true })
    }
    onCleanup(() => {
      observer.disconnect()
      host.removeEventListener('scroll', centerCaption)
    })
  },
  { flush: 'post' },
)

function studioLayout(n) {
  const pad = Math.min(24, viewport.value.width * 0.03)
  const minSlot = Math.max(30, digits.value * 10 + 10)
  const width = Math.max(viewport.value.width, n * minSlot + 2 * pad)
  const height = Math.max(132, viewport.value.height)
  const slot = Math.min(136, (width - 2 * pad) / n)
  const boxW = slot * 0.7
  const startX = (width - n * slot) / 2
  const font = Math.max(
    14,
    Math.min(21, Math.round(slot * 0.33), Math.floor((slot - 5) / (digits.value * 0.65))),
  )
  const small = height < 220
  const baseY = height - (small ? 40 : 50)
  // 柱高只由数值决定。每一帧都为原下标、方向箭头和 j 指针留出相同位置。
  const limit = baseY - font - (small ? 35 : 44)
  return { n, width, height, slot, boxW, startX, baseY, font, small, limit }
}

/* 槽位布局：小数据量放大格子（6 个元素铺到 84% 宽），20 格以上自动收窄 */
const layout = computed(() => {
  const n = arr.value.length || 1
  if (props.studio) return studioLayout(n)
  if (props.pointerRows)
    return pointerLayout(viewport.value, {
      n,
      digits: digits.value,
      bars: bars.value,
      rows: props.pointerRows,
      lomuto: props.state?.pivotId !== undefined,
      duplicates: repeated.value.size > 0,
    })
  const slot = Math.min(Math.max(140, digits.value * 25 + 28), Math.floor((VB_W.value - 90) / n))
  const gap = n > 14 ? 10 : 20
  const boxW = Math.max(26, slot - gap)
  const boxH = Math.min(96, Math.max(52, Math.round(slot * 0.68)))
  const total = n * slot
  const startX = Math.max(45, (VB_W.value - total) / 2)
  const baseY = bars.value ? 400 : 250
  return { n, slot, boxW, boxH, startX, baseY }
})

const captionCenter = computed(() => (layout.value.width ?? VB_W.value) * captionRatio.value)
// 折半插入首帧的区间说明里已经含有 temp，避免在下一行重复相同的暂存值。
const caption = computed(() => {
  const { note, ghostText } = props.state ?? {}
  return props.pointerRows && ghostText && note?.startsWith(ghostText + '，')
    ? note.slice(ghostText.length + 1)
    : note
})
const slotHit = computed(() => {
  const { baseY, header, boxH, indexY, height } = layout.value
  if (props.pointerRows)
    return bars.value
      ? { y: header, height: indexY - header + 3 }
      : { y: baseY - boxH / 2 - 4, height: boxH + 19 }
  if (props.studio) return { y: 2, height: height - 4 }
  if (heap.value) return { y: 135, height: 315 }
  if (!bars.value) return { y: baseY - boxH / 2 - 8, height: boxH + 40 }
  return readable.value ? { y: 205, height: 232 } : { y: 94, height: 332 }
})
const interval = ref(null)
const search = computed(
  () =>
    Array.isArray(props.state?.excluded) &&
    Number.isInteger(props.state.low) &&
    Number.isInteger(props.state.high),
)
const rangeWidth = (low, high) => Math.max(0, high - low + 1) * layout.value.slot
useTeachingMotion(props, ({ range }, animate) => {
  if (!range || !interval.value) return
  const { low, high } = props.state
  const width = rangeWidth(low, high)
  if (!width) return
  const delta = (range.low - low) * layout.value.slot
  animate(interval.value, [
    { transform: `translateX(${delta}px) scaleX(${rangeWidth(range.low, range.high) / width})` },
    { transform: 'translateX(0) scaleX(1)' },
  ])
})

const cells = computed(() =>
  arr.value.map((v, i) => {
    const { slot, boxW, boxH, startX, baseY } = layout.value
    return {
      i,
      id: props.state?.elementIds?.[i],
      v,
      x: startX + i * slot + (slot - boxW) / 2,
      cx: startX + i * slot + slot / 2,
      baseY,
      boxW,
      boxH,
      on: hl.value.has(i),
      hot: cmp.value.has(i),
      done: srt.value.has(i),
      blank: emp.value.has(i),
      moving: moved.value.has(props.state?.elementIds?.[i]),
    }
  }),
)

const maxVal = computed(() => props.state?.barMax ?? arrayMagnitude(arr.value))

// 堆排序有重复值时，为原下标和数组标题留出间距，整组柱子共用同一比例。
const barLimit = computed(() => {
  if (adaptive.value) return layout.value.limit
  if (heap.value) return props.mobile && repeated.value.size ? 140 : 165
  if (readable.value) return repeated.value.size ? 110 : 146
  return phoneBars.value ? 190 : 260
})

function barHeight(cell) {
  return Math.max(2, (Math.abs(Number(cell.v) || 0) / maxVal.value) * barLimit.value)
}

function swapArrow(c) {
  const direction = c.i === props.state.highlight[0] ? -1 : 1
  const top = c.baseY - barHeight(c) - layout.value.font
  const y = top - (origin(c) ? 27 : 12)
  return `translate(${c.cx} ${y}) scale(${direction} 1)`
}

function studioStatus(c) {
  if (!props.studio) return ''
  if (c.done) return '，已归位'
  if (c.hot) return '，正在比较'
  if (c.on) return c.i === props.state.highlight[0] ? '，向左交换' : '，向右交换'
  return ''
}

// 先分开再横移。回退时按同一身份走原路，两个柱子采用相同比例，避免大小关系颠倒。
function planMoves(elements, moves, reverse) {
  const top = props.pointerRows
    ? layout.value.header
    : props.studio
      ? 2
      : heap.value
        ? 135
        : readable.value
          ? bars.value
            ? 134
            : 100
          : 78
  const bottom = bars.value
    ? layout.value.baseY - 4
    : props.pointerRows
      ? layout.value.indexY - 12
      : 370
  const lane = (bottom - top) / 2
  let scale = 1
  const plans = []
  for (const move of moves) {
    const node = elements.get(String(move.id))
    if (!node?.animate) continue
    const dx = (move.from - move.to) * layout.value.slot
    const upper = reverse ? dx > 0 : dx < 0
    const box = node.getBBox()
    const bar = node.querySelector('.cv__bar')
    const height = bar?.getBBox().height ?? 0
    if (height) {
      const labels = box.height - height
      scale = Math.min(scale, Math.max(2, lane - labels - (props.studio ? 4 : 10)) / height)
    }
    plans.push({ node, bar, box, height, dx, center: top + lane * (upper ? 0.5 : 1.5) })
  }
  return { plans, scale }
}

function animateMove({ node, bar, box, height, dx, center }, scale, motion, animations) {
  // 冒泡先在原位标出两个值，再错层交换。所有片段共用同一进度，能随单步一起取消。
  const options = { duration: motion.duration, easing: props.studio ? 'linear' : 'ease-in-out' }
  const departure = props.studio ? 0.3 : 0.22
  const arrival = 1 - departure
  if (bar && scale < 1) {
    const compact = `scaleY(${scale})`
    animations.push(
      bar.animate(
        [
          { transform: 'scaleY(1)' },
          ...(props.studio ? [{ transform: 'scaleY(1)', offset: 0.16 }] : []),
          { transform: compact, offset: departure },
          { transform: compact, offset: arrival },
          ...(props.studio ? [{ transform: 'scaleY(1)', offset: 0.91 }] : []),
          { transform: 'scaleY(1)' },
        ],
        options,
      ),
    )
  }
  const dy = center - (box.y + (box.height - height * (1 - scale)) / 2)
  const animation = node.animate(
    [
      { transform: `translate(${dx}px, 0px)` },
      ...(props.studio ? [{ transform: `translate(${dx}px, 0px)`, offset: 0.16 }] : []),
      {
        transform: `translate(${dx}px, ${dy}px)`,
        offset: departure,
        easing: props.studio ? 'ease-in-out' : 'linear',
      },
      { transform: `translate(0px, ${dy}px)`, offset: arrival },
      ...(props.studio ? [{ transform: 'translate(0px, 0px)', offset: 0.91 }] : []),
      { transform: 'translate(0px, 0px)' },
    ],
    options,
  )
  animations.push(animation)
  node.setAttribute('data-travelling', '')
  animation.onfinish = () => node.removeAttribute('data-travelling')
}

watch(
  [() => props.motion, () => props.state],
  ([motion], [previous], onCleanup) => {
    const moves = motion?.moves ?? props.change?.moves
    const layer = itemLayer.value
    if (!motion || motion === previous || !layer || !moves?.length) return
    const elements = new Map(
      [...layer.querySelectorAll('[data-sort-item]')].map((el) => [el.dataset.sortItem, el]),
    )
    const { plans, scale } = planMoves(elements, moves, motion.reverse)
    const animations = []
    for (const plan of plans) animateMove(plan, scale, motion, animations)
    onCleanup(() => {
      for (const animation of animations) {
        animation.onfinish = null
        animation.effect.target.removeAttribute('data-travelling')
        animation.cancel()
      }
    })
  },
  { flush: 'post' },
)

/* 栈 / 队列的边界框 */
const frame = computed(() => {
  const s = props.state
  if (!s) return null
  const stackTop = Number.isInteger(s.stackTop) ? s.stackTop : null
  const front = Number.isInteger(s.queueFront) ? s.queueFront : null
  const rear = Number.isInteger(s.queueRear) ? s.queueRear : null
  if (stackTop === null && front === null && rear === null) return null
  return { stackTop, front, rear }
})
</script>

<template>
  <svg
    v-if="arr.length"
    ref="chart"
    class="cv"
    :class="{
      'cv--studio': studio,
      'cv--pointers': pointerRows > 0,
      'cv--compact': studio && layout.small,
      phoneBars,
      'cv--adjacent': phoneBars && state.markers?.some((m) => m?.label === 'j+1'),
      readable,
      search,
      'cv--heap': heap,
      'cv--wide': wide,
      'cv--long-value': digits > 3,
    }"
    :style="
      adaptive
        ? {
            minWidth: (layout.minWidth ?? layout.width) + 'px',
            minHeight: studio ? layout.height + 'px' : undefined,
            '--value-size': layout.font + 'px',
            '--pointer-size': pointerRows ? layout.detail + 'px' : undefined,
          }
        : heap
          ? {
              minWidth: VB_W * (mobile ? 0.25 : 0.34) + 'px',
              minHeight: mobile ? '226px' : '304px',
            }
          : readable
            ? { minWidth: (layout.n * layout.slot + 30) * 0.3 + 'px' }
            : wide && !(search && mobile)
              ? { minWidth: VB_W * 0.34 + 'px', minHeight: '184px' }
              : null
    "
    :viewBox="bounds"
    preserveAspectRatio="xMidYMid meet"
  >
    <!-- 提示 -->
    <text
      v-if="caption && !heap && !studio"
      :x="captionCenter"
      :y="layout.noteY ?? 46"
      class="cv__note"
    >
      {{ caption }}
    </text>

    <text v-if="emptyLeft" class="cv__boundary" :x="captionCenter" :y="layout.noteY">
      i = {{ state.i }} &lt; low = {{ state.low }} · 左区为空
    </text>
    <g v-if="search" pointer-events="none">
      <rect
        v-if="state.low <= state.high"
        ref="interval"
        class="search-range"
        :x="layout.startX + state.low * layout.slot"
        :y="layout.baseY - layout.boxH / 2 - (pointerRows ? 4 : 10)"
        :width="rangeWidth(state.low, state.high)"
        :height="layout.boxH + (pointerRows ? 8 : 20)"
        rx="9"
        fill="var(--cv-cyan)"
        fill-opacity=".12"
        stroke="var(--cv-cyan)"
        :stroke-width="pointerRows ? 1.5 : 3"
        style="transform-box: fill-box; transform-origin: left center"
      />
      <text
        v-if="
          Number.isInteger(state.mid) &&
          state.mid >= state.low &&
          state.mid <= state.high &&
          !state.markers?.some((m) => m.label === 'mid')
        "
        :x="cells[state.mid].cx"
        :y="layout.baseY - layout.boxH / 2 - (pointerRows ? 12 : 32)"
        text-anchor="middle"
        :font-size="layout.detail ?? (mobile ? 34 : 26)"
        fill="var(--cv-cyan)"
      >
        mid
      </text>
    </g>
    <!-- 柱状图模式 -->
    <g v-if="bars" ref="itemLayer">
      <g
        v-for="c in cells"
        :key="c.id ?? `slot-${c.i}`"
        :data-slot-index="c.i"
        :data-sort-item="c.id"
        :data-follow="c.on || c.hot ? '' : null"
        :class="{ 'is-excluded': state?.excluded?.includes(c.i) }"
      >
        <text
          v-if="origin(c)"
          :x="c.cx"
          :y="
            c.baseY -
            barHeight(c) -
            (pointerRows
              ? layout.font + 9
              : studio
                ? layout.font + 7
                : heap && mobile
                  ? 69
                  : readable || heap || wide || prediction || mobile
                    ? 54
                    : 32)
          "
          class="cv__origin"
        >
          {{ origin(c) }}
        </text>
        <rect
          v-if="!c.blank"
          :x="c.x"
          :y="c.baseY - barHeight(c)"
          :width="c.boxW"
          :height="barHeight(c)"
          :rx="studio ? 0 : 3"
          class="cv__bar"
          :class="{ 'is-on': c.on, 'is-hot': c.hot, 'is-done': c.done, 'is-moved': c.moving }"
        />
        <text
          v-if="!c.blank"
          :x="c.cx"
          :y="c.baseY - barHeight(c) - (adaptive ? 6 : 10)"
          class="cv__barnum"
          :class="{ 'is-on': c.on || c.hot || c.moving, 'is-done': studio && c.done }"
        >
          {{ c.v }}
        </text>
        <rect
          v-else
          :x="c.x"
          :y="c.baseY - 20"
          :width="c.boxW"
          height="20"
          rx="3"
          class="cv__bar-slot"
        />
      </g>
      <text
        v-for="c in cells"
        :key="'bx' + c.i"
        :x="c.cx"
        :y="layout.indexY ?? c.baseY + (studio && layout.small ? 16 : 20)"
        class="cv__idx"
        :class="{ 'is-hot': c.hot || (studio && c.on), 'is-done': studio && c.done }"
      >
        {{ c.i }}
      </text>
      <line
        :x1="adaptive ? layout.startX : 60"
        :x2="adaptive ? layout.width - layout.startX : VB_W - 60"
        :y1="layout.baseY"
        :y2="layout.baseY"
        class="cv__axis"
      />
      <g v-if="studio" class="studio-marks" aria-hidden="true">
        <template v-for="c in cells" :key="c.i">
          <path
            v-if="c.on"
            class="swap-arrow"
            :transform="swapArrow(c)"
            d="M-6 6V0H6M2 -4L6 0L2 4"
          />
          <path
            v-if="c.done"
            class="done-mark"
            :transform="`translate(${c.cx} ${c.baseY + (layout.small ? 29 : 35)})`"
            d="M-4 0L-1 3L5 -3"
          />
        </template>
      </g>
    </g>

    <g v-if="state.buffer" class="merge-buffer">
      <text :x="layout.startX - 14" y="476" class="cv__val">B</text>
      <g v-for="cell in cells" :key="cell.i">
        <rect
          :x="cell.x"
          y="442"
          :width="cell.boxW"
          height="78"
          rx="8"
          class="cv__cell"
          :class="{ 'is-on': state.bufferSlot === cell.i }"
        />
        <template v-if="state.buffer[cell.i]">
          <text :x="cell.cx" y="474" class="cv__val">{{ state.buffer[cell.i].value }}</text>
          <text :x="cell.cx" y="501" class="cv__idx">原 {{ state.buffer[cell.i].origin }}</text>
        </template>
      </g>
    </g>

    <!-- 方格模式 -->
    <g v-if="!bars" ref="itemLayer">
      <g
        v-for="c in cells"
        :key="c.id ?? `slot-${c.i}`"
        :data-slot-index="c.i"
        :data-sort-item="c.id"
        :data-follow="c.on || c.hot ? '' : null"
        :class="{ 'is-excluded': state?.excluded?.includes(c.i) }"
      >
        <rect
          :x="c.x"
          :y="c.baseY - c.boxH / 2"
          :width="c.boxW"
          :height="c.boxH"
          :rx="c.boxH > 70 ? 6 : 3"
          class="cv__cell"
          :class="{
            'is-on': c.on,
            'is-hot': c.hot,
            'is-done': c.done,
            'is-blank': c.blank,
            'is-moved': c.moving,
          }"
        />
        <text v-if="origin(c)" :x="c.cx" :y="c.baseY - c.boxH / 2 - 12" class="cv__origin">
          {{ origin(c) }}
        </text>
        <text
          v-if="!c.blank"
          :x="c.cx"
          :y="c.baseY + (pointerRows ? layout.font * 0.35 : 8)"
          class="cv__val"
        >
          {{ c.v }}
        </text>
      </g>
      <text
        v-for="c in cells"
        :key="'cx' + c.i"
        :x="c.cx"
        :y="layout.indexY ?? c.baseY + c.boxH / 2 + 26"
        class="cv__idx"
      >
        {{ c.i }}
      </text>
    </g>

    <!-- 指针标记（独立组件，按名称身份平移） -->
    <ArrayPointers
      :state="state"
      :cells="cells"
      :layout="layout"
      :bars="bars"
      :readable="readable"
      :wide="wide && !studio"
      :change="change"
      :motion="motion"
    />

    <!-- 栈 / 队列外壳与进出/回绕动效 -->
    <StackQueueMotion
      :frame="frame"
      :state="state"
      :cells="cells"
      :layout="layout"
      :vb-w="VB_W"
      :wide="wide"
      :item-layer="itemLayer"
      :change="change"
      :motion="motion"
    />

    <!-- 幽灵值（枢轴暂存等） -->
    <text
      v-if="pointerRows && state?.ghostText"
      class="cv__ghostText"
      :x="captionCenter"
      :y="layout.header - 3"
    >
      {{ state.ghostText }}
      <tspan v-if="state.held && repeated.has(state.held.value)" class="cv__origin">
        · 原{{ state.held.id }}
      </tspan>
    </text>
    <g
      v-else-if="state?.ghostText && !heap"
      :transform="phoneBars ? 'translate(-50 -95) scale(2)' : undefined"
    >
      <rect
        x="60"
        y="80"
        width="150"
        height="34"
        rx="4"
        class="cv__ghostBox"
        :class="{ 'held-selected': state.held && selection === -1 }"
      />
      <text v-if="state.held && repeated.has(state.held.value)" x="251" y="103" class="cv__origin">
        原{{ state.held.id }}
      </text>
      <text x="135" y="102" class="cv__ghostText">{{ state.ghostText }}</text>
    </g>
    <HeapTree
      v-if="heap"
      :state="state"
      :cells="cells"
      :width="VB_W"
      :motion="motion"
      :selection="selection"
      @pick="pick"
    />
    <g v-if="interactive" class="slots">
      <g
        v-for="c in cells"
        :key="c.i"
        :data-array-index="c.i"
        :aria-disabled="c.blank || undefined"
        role="button"
        tabindex="0"
        :aria-label="
          c.blank
            ? '数组下标 ' + c.i + '，空位'
            : (prediction ? '预测基准归位到下标 ' : '查看数组下标 ') +
              c.i +
              '，值 ' +
              c.v +
              originLabel(c) +
              studioStatus(c)
        "
        :aria-pressed="selection === c.i"
        @click="pick(c.i)"
        @keydown.enter.prevent="pick(c.i)"
        @keydown.space.stop.prevent="pick(c.i)"
      >
        <rect
          :x="adaptive ? c.cx - layout.slot / 2 + 1 : c.x - 4"
          v-bind="slotHit"
          :width="adaptive ? layout.slot - 2 : c.boxW + 8"
          rx="10"
          class="slot-hit"
        />
      </g>
    </g>
  </svg>

  <div v-else class="cv__blank">
    <p>{{ empty ? '这个算法还没有接入演示' : '当前帧没有数据' }}</p>
  </div>
</template>

<style scoped>
.slot-hit {
  fill: transparent;
  stroke: transparent;
  cursor: pointer;
  vector-effect: non-scaling-stroke;
}
.slots g:hover rect,
.slots g:focus-visible rect {
  stroke: var(--cv-ink-75);
  stroke-dasharray: 4 3;
}
.slots g[aria-pressed='true'] rect {
  fill: var(--cv-fill-09);
  stroke: var(--cv-cyan);
  stroke-width: 2.5;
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

.is-excluded {
  opacity: 0.45;
}

/* 远距离交叉时透出后方移动的元素，静止项仍留在各自槽位。 */
g:has(> [data-travelling]) > [data-sort-item]:not([data-travelling]) {
  opacity: 0.32;
}

.cv__cell {
  fill: var(--cv-fill-09);
  stroke: var(--cv-ink-55);
  stroke-width: 1.2;
  transition:
    fill 0.22s ease,
    stroke 0.22s ease;
}

.cv__cell.is-on {
  fill: var(--cv-emph);
  stroke: var(--cv-emph-stroke);
}

.cv__cell.is-hot {
  fill: var(--cv-amber);
  stroke: var(--cv-amber);
}

.cv__cell.is-moved {
  stroke: var(--cv-emph-stroke);
  stroke-width: 2;
}

.cv__cell.is-done {
  fill: var(--cv-green-soft);
  stroke: var(--cv-ink-70);
}

.cv__cell.is-blank {
  fill: var(--cv-fill-02);
  stroke: var(--cv-ink-40);
  stroke-dasharray: 4 3;
}

.cv__val {
  fill: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 26px;
  font-weight: 600;
  text-anchor: middle;
}

.cv__cell.is-on + .cv__val {
  fill: var(--cv-emph-ink);
}

.cv__cell.is-hot + .cv__val {
  fill: var(--cv-amber-ink);
}

.cv__idx.is-hot {
  fill: var(--cv-amber);
  font-weight: 700;
}

.cv__idx {
  fill: var(--cv-ink-55);
  font-family: var(--font-mono);
  font-size: 15px;
  text-anchor: middle;
}

.cv__bar {
  transform-box: fill-box;
  transform-origin: center top;
  fill: var(--cv-bar);
  transition: fill 0.22s ease;
}

.cv__bar.is-on {
  fill: var(--cv-emph);
}

.cv__bar.is-hot {
  fill: var(--cv-amber);
}

.cv__bar.is-done {
  fill: var(--cv-green);
}

.cv__bar.is-moved {
  stroke: var(--cv-emph-stroke);
  stroke-width: 2;
}

.cv__bar-slot {
  fill: none;
  stroke: var(--cv-ink-55);
  stroke-dasharray: 4 3;
}

.cv__origin {
  fill: var(--cv-ink-82);
  font-size: 17px;
  text-anchor: middle;
}
@media (max-width: 900px) {
  .cv__origin {
    font-size: 25px;
  }
}
.cv__barnum {
  fill: var(--cv-ink-90);
  font-family: var(--font-mono);
  font-size: 13px;
  text-anchor: middle;
}

.cv__barnum.is-on {
  fill: var(--cv-ink);
  font-weight: 700;
}

.cv__axis {
  stroke: var(--cv-axis);
  stroke-width: 1;
}

:deep(.cv__ptr) {
  font-family: var(--font-mono);
  font-size: 13px;
  text-anchor: middle;
  fill: var(--cv-ink);
}

:deep(.cv__ptr.tone-gold) {
  fill: var(--cv-amber);
}

:deep(.cv__ptr.tone-cyan) {
  fill: var(--cv-cyan);
}

:deep(.cv__ptr.tone-pink) {
  fill: var(--cv-pink);
}

:deep(.cv__ptrArrow) {
  fill: var(--cv-ink);
}

:deep(.cv__ptrArrow.tone-gold) {
  fill: var(--cv-amber);
}

:deep(.cv__ptrArrow.tone-cyan) {
  fill: var(--cv-cyan);
}

:deep(.cv__ptrArrow.tone-pink) {
  fill: var(--cv-pink);
}

:deep(.cv__badge) {
  fill: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 700;
  text-anchor: middle;
}

:deep(.cv__badge.tone-gold) {
  fill: var(--cv-amber);
}

:deep(.cv__badge.tone-cyan) {
  fill: var(--cv-cyan);
}

.cv__ghostBox {
  fill: var(--cv-ghost-bg);
  stroke: var(--cv-ink-40);
  stroke-dasharray: 4 3;
}

.cv__ghostBox.held-selected {
  stroke: var(--primary);
  stroke-width: 3;
  stroke-dasharray: none;
}

.cv__ghostText {
  fill: var(--cv-ink-90);
  font-family: var(--font-mono);
  font-size: 14px;
  text-anchor: middle;
}

.cv__blank {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  font-size: 14px;
  color: var(--cv-ink-60);
}
.cv--long-value .cv__barnum,
.cv--long-value .cv__val {
  font-size: 36px;
}
.cv--long-value .cv__idx {
  font-size: 31px;
  transform: translateY(9px);
}
@media (max-width: 900px) {
  .cv:has([data-sort-item]) .cv__barnum,
  .cv--wide .cv__barnum,
  .cv--wide .cv__val {
    font-size: 36px;
  }
  .cv--wide .cv__idx {
    font-size: 31px;
    transform: translateY(9px);
  }
  .cv--wide :deep(.cv__ptr) {
    font-size: 28px;
  }
  .cv--wide.search .cv__val {
    font-size: 42px;
  }
  .cv--wide :deep(.cv__badge) {
    font-size: 26px;
  }
}
.cv.readable :is(.cv__val, .cv__barnum) {
  font-size: 42px;
  font-weight: 700;
}
.cv.readable .cv__idx {
  font-size: 35px;
  fill: var(--cv-ink-90);
  transform: translateY(17px);
}
.cv.readable :deep(.cv__ptr) {
  font-size: 33px;
  transform: translateY(8px);
}
.cv.readable :deep(.cv__ptrArrow) {
  display: none;
}
.cv.cv--heap .cv__barnum {
  font-size: 36px;
  font-weight: 650;
}
.cv.cv--heap .cv__idx {
  font-size: 30px;
  transform: translateY(17px);
  fill: var(--cv-ink-82);
}
.cv.cv--heap .cv__origin {
  font-size: 24px;
}
.cv.cv--heap .cv__bar-slot {
  stroke: var(--cv-amber);
  stroke-width: 3;
}
.cv.cv--heap .cv__bar.is-on:not(.is-done) {
  fill: var(--cv-amber);
}
@media (max-width: 900px) {
  .cv.cv--heap .cv__idx {
    font-size: 42px;
    transform: translateY(25px);
  }
  .cv.cv--heap .cv__origin {
    font-size: 44px;
  }
  .cv.cv--heap:not(.cv--long-value) .cv__barnum {
    font-size: 42px;
  }
}
/* 冒泡精讲的下标与 j、j+1 分行，整组移动保留箭头与文字的相对位置。 */
.cv.cv--adjacent .cv__idx {
  font-size: 34px;
  transform: translateY(12px);
}
.cv.cv--adjacent :deep(.array-pointers) {
  transform: translateY(36px);
}
.cv.cv--adjacent :deep(.cv__ptr) {
  font-size: 34px;
  transform: translateY(12px);
}
.cv.phoneBars .cv__ghostText {
  font-size: 17px;
}
.cv.phoneBars .cv__note {
  font-size: 34px;
  font-weight: 600;
}
.cv.phoneBars {
  min-height: 184px;
  min-width: 320px;
}
/* 同一槽内的数字、下标和指针分开排版，避免沿用固定 viewBox 下的补偿偏移。 */
.cv--pointers .cv__cell.is-on:not(.is-done, .is-blank, .is-hot) {
  fill: color-mix(in srgb, var(--cv-cyan) 22%, transparent);
  stroke: var(--cv-cyan);
  stroke-width: 2;
}
.cv--pointers .cv__cell.is-on ~ .cv__val {
  fill: var(--cv-ink);
}
.cv--pointers .cv__cell.is-hot:not(.is-done) ~ .cv__val {
  fill: var(--cv-amber-ink);
}
.cv.cv--pointers :is(.cv__val, .cv__barnum) {
  font-size: var(--value-size);
  font-weight: 650;
}
.cv.cv--pointers :is(.cv__idx, .cv__note, .cv__origin, .cv__ghostText),
.cv.cv--pointers :deep(.array-pointer .cv__ptr),
.cv--pointers .cv__boundary {
  transform: none;
  font-size: var(--pointer-size);
}
.cv--pointers .cv__boundary {
  fill: var(--cv-ink-82);
  text-anchor: middle;
}
.cv.cv--pointers .cv__idx:not(.is-hot) {
  fill: var(--cv-ink-75);
}
.cv--pointers :deep(.array-pointer .cv__ptr) {
  font-weight: 650;
}
.cv.cv--pointers :deep(.array-pointer .cv__ptrArrow) {
  display: inline;
}
.cv--pointers .cv__bar {
  clip-path: inset(0 round 4px 4px 0 0) fill-box;
}
.cv--pointers .cv__bar:not(.is-hot, .is-on, .is-done) {
  fill: color-mix(in srgb, var(--cv-ink) 42%, var(--cv-cyan) 8%);
}
.cv--pointers .cv__bar.is-done {
  fill: color-mix(in srgb, var(--cv-green) 70%, var(--cv-cyan));
}
.cv--pointers .cv__bar.is-hot {
  fill: color-mix(in srgb, var(--cv-amber) 80%, var(--cv-ink));
}
.cv--pointers :deep(.tone-gold),
.cv--pointers .cv__idx.is-hot {
  fill: color-mix(in srgb, var(--cv-amber) 70%, var(--cv-ink));
}
.cv--studio {
  --detail-size: 13px;
}
.cv--studio.cv--compact {
  --detail-size: 11px;
}
.cv--studio .cv__bar {
  fill: var(--studio-bar);
  stroke: none;
  clip-path: inset(0 round 5px 5px 0 0) fill-box;
}
.cv--studio .cv__bar:is(.is-on, .is-hot) {
  fill: var(--studio-highlight);
}
.cv--studio .cv__bar.is-done {
  fill: color-mix(in srgb, var(--studio-done) 76%, var(--studio-done-soft));
}
.cv--studio .cv__axis {
  stroke: var(--studio-axis);
}
.cv.cv--studio .cv__barnum,
.cv.cv--studio .cv__idx,
.cv--studio .cv__origin {
  font-family: var(--font-sans);
  font-variant-numeric: tabular-nums;
  font-weight: 500;
  font-size: var(--detail-size);
  fill: var(--text2);
  transform: none;
}
.cv.cv--studio .cv__barnum {
  font-size: var(--value-size);
  font-weight: 650;
  fill: var(--text1);
}
.cv.cv--studio :is(.cv__barnum.is-on, .cv__idx.is-hot) {
  fill: var(--studio-warm);
  font-weight: 750;
}
.cv.cv--studio :is(.cv__barnum, .cv__idx).is-done {
  fill: var(--studio-done);
}
.cv--studio :deep(.array-pointers) {
  transform: translateY(-15px);
}
.cv--studio.cv--compact :deep(.array-pointers) {
  transform: translateY(-24px);
}
.cv.cv--studio :deep(.cv__ptr) {
  font-size: var(--detail-size);
  font-weight: 650;
  fill: var(--studio-warm);
}
.cv--studio :deep(.cv__ptrArrow) {
  display: none;
}
.studio-marks {
  pointer-events: none;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.8;
}
.swap-arrow {
  stroke: var(--studio-warm);
}
.done-mark {
  stroke: var(--studio-done);
}
.cv--studio g:has(> [data-travelling]) .swap-arrow {
  visibility: hidden;
}
.cv--studio g:has(> [data-travelling]) > [data-sort-item]:not([data-travelling]) {
  opacity: 0.72;
}
.cv--studio .slots g:is(:hover, :focus-visible) rect {
  stroke: var(--text2);
}
.cv--studio .slots g[aria-pressed='true'] rect {
  stroke: var(--studio-warm);
  fill: var(--studio-warm-soft);
}
</style>
