<script setup>
/**
 * 矩阵渲染器：二维数组 / 压缩存储 / 邻接矩阵 / 关键路径工序表
 *
 * state 约定
 *   rows / cols : 行列数
 *   cells       : [[{ v, state }]]  state: '' | 'on' | 'hi' | 'dim'
 *   rowLabels   : [String]
 *   colLabels   : [String]
 *   note        : 顶部提示
 *   linear      : 底部一维压缩展示 [{ i, v, on }]
 */
import { computed, ref } from 'vue'
import { useStepTransition } from '@/composables/useStepTransition'
import { useTeachingMotion } from '@/composables/useTeachingMotion'

const props = defineProps({
  mobile: Boolean,
  motion: Object,
  change: Object,
  state: { type: Object, default: null },
  empty: { type: Boolean, default: false },
})

const scene = ref(null)
const graphMatrix = computed(() => props.state?.graphMatrix)
useStepTransition(
  () => props.state,
  (next, prev, move, animate) => {
    if ((!graphMatrix.value && !next?.live) || !scene.value) return
    for (const rect of scene.value.querySelectorAll('.cv__cell.is-on'))
      animate(rect, [{ opacity: 0.25 }, { opacity: 1 }])
  },
)
const rows = computed(() => props.state?.rows || props.state?.cells?.length || 0)
const cols = computed(() => props.state?.cols || props.state?.cells?.[0]?.length || 0)

const rowLabels = computed(() => props.state?.rowLabels || [])
const colLabels = computed(() => props.state?.colLabels || [])

const VB_W = 1000
const VB_H = 540

// 静态链表按最长整数预留槽宽，沿用工作台横向滚动。
const slotWidth = computed(() =>
  props.state?.live
    ? Math.max(60, ...props.state.cells[0].map((c) => String(c.v).length * 12 + 14))
    : 0,
)
const tableWidth = computed(() => slotWidth.value * cols.value + 108)
const layout = computed(() => {
  if (slotWidth.value) return { cw: slotWidth.value, ch: 54, x: 84, y: 108 }

  if (props.state?.sparse)
    return {
      cw: 78,
      ch: props.mobile ? 34 : 46,
      x: 500 - cols.value * 39,
      y: props.mobile ? 60 : 74,
    }
  if (graphMatrix.value && props.mobile) return { cw: 80, ch: 52, x: 500 - cols.value * 40, y: 100 }
  const cw = Math.min(64, Math.floor((VB_W - 220) / Math.max(cols.value, 1)))
  const ch = Math.min(52, Math.floor((VB_H - 220) / Math.max(rows.value, 1)))
  const w = cw * cols.value
  const h = ch * rows.value
  return {
    cw,
    ch,
    x: Math.max(150, (VB_W - w) / 2),
    y: compact.value ? Math.max(82, (430 - h) / 2) : Math.max(90, (VB_H - h) / 2 - 20),
  }
})

const cells = computed(() => {
  const L = layout.value
  const src = props.state?.cells || []
  const out = []
  for (let r = 0; r < rows.value; r += 1) {
    for (let c = 0; c < cols.value; c += 1) {
      const cell = src[r]?.[c]
      const obj = cell && typeof cell === 'object' ? cell : { v: cell }
      out.push({
        r,
        c,
        v: obj?.v ?? '',
        st: obj?.state || '',
        x: L.x + c * L.cw,
        y: L.y + r * L.ch,
      })
    }
  }
  return out
})

const linear = computed(() => props.state?.linear || [])
const compact = computed(() => props.mobile && !props.state.sparse && linear.value.length > 0)
const flightLayer = ref(null)
const tripleX = (k) => 236 + (k % 5) * 132
const tripleY = (k) => (props.mobile ? 255 + Math.floor(k / 5) * 40 : 350 + Math.floor(k / 5) * 48)
const slotX = (k) => 112 + k * 50
const linearY = computed(() => (compact.value ? 401 : VB_H - 76))
useTeachingMotion(props, ({ transfers }, animate) => {
  const { x, y, cw, ch } = layout.value
  transfers.forEach(({ r, c, slot, reverse }, i) => {
    const cell = 'translate(' + (x + (c + 0.5) * cw) + 'px,' + (y + (r + 0.5) * ch) + 'px)'
    const target = props.state.sparse
      ? 'translate(' + tripleX(slot) + 'px,' + tripleY(slot) + 'px)'
      : 'translate(' + (60 + slotX(slot)) + 'px,' + (linearY.value + 15) + 'px)'
    animate(flightLayer.value?.children[i], {
      transform: reverse ? [target, cell] : [cell, target],
      opacity: [0, 1, 1, 1, 1, 0],
    })
  })
})
</script>

<template>
  <svg
    v-if="rows"
    ref="scene"
    class="cv"
    :style="slotWidth ? { minWidth: tableWidth * (mobile ? 0.64 : 0.74) + 'px' } : undefined"
    :class="{ slots: slotWidth, compact, sparse: state.sparse, network: graphMatrix && mobile }"
    :viewBox="
      slotWidth
        ? '0 0 ' + tableWidth + ' 260'
        : graphMatrix && mobile
          ? '200 0 600 435'
          : state.sparse
            ? mobile
              ? '160 0 680 402'
              : '160 0 680 530'
            : compact
              ? '120 0 760 478'
              : `0 0 ${VB_W} ${VB_H}`
    "
    preserveAspectRatio="xMidYMid meet"
  >
    <text v-if="state?.note" :x="slotWidth ? tableWidth / 2 : VB_W / 2" y="42" class="cv__note">
      {{ state.note }}
    </text>

    <!-- 列标 -->
    <text
      v-for="(l, c) in state.sparse ? cols : colLabels"
      :key="'cl' + c"
      :x="layout.x + c * layout.cw + layout.cw / 2"
      :y="layout.y - 10"
      class="cv__axisLabel"
    >
      {{ l }}
    </text>
    <!-- 行标 -->
    <text
      v-for="(l, r) in state.sparse ? rows : rowLabels"
      :key="'rl' + r"
      :x="layout.x - 12"
      :y="layout.y + r * layout.ch + layout.ch / 2 + 4"
      class="cv__axisLabel"
      text-anchor="end"
    >
      {{ l }}
    </text>

    <g v-for="(c, k) in cells" :key="k">
      <rect
        :x="c.x + 1.5"
        :y="c.y + 1.5"
        :width="layout.cw - 3"
        :height="layout.ch - 3"
        rx="3"
        class="cv__cell"
        :class="`is-${c.st || 'plain'}`"
      />
      <text
        :x="c.x + layout.cw / 2"
        :y="c.y + layout.ch / 2 + 5"
        :class="[
          'cv__val',
          { 'short-number': String(c.v).length <= 2 && layout.cw >= 48 && layout.ch >= 32 },
          `is-${c.st || 'plain'}`,
        ]"
      >
        {{ c.v }}
      </text>
    </g>

    <g v-if="state.sparse">
      <text v-if="!linear.length" x="500" y="365" class="cv__note">三元组表为空</text>
      <g
        v-for="(it, k) in linear"
        :key="k"
        :transform="'translate(' + tripleX(k) + ' ' + tripleY(k) + ')'"
        :data-triple="it.v"
        :data-follow="it.on ? '' : null"
      >
        <rect
          x="-63"
          y="-19"
          width="126"
          height="38"
          rx="5"
          class="cv__cell"
          :class="{ 'is-on': it.on }"
        />
        <text y="7" class="cv__val" :class="{ 'is-on': it.on }">{{ it.v }}</text>
      </g>
    </g>
    <!-- 一维压缩展示 -->
    <g
      v-else-if="linear.length"
      :class="{ compressed: linear.every((item) => String(item.v).length <= 2) }"
      :transform="`translate(60, ${linearY})`"
    >
      <text :x="compact ? 440 : 0" :y="compact ? -30 : 14" class="cv__linearTitle">
        {{ state.linearTitle || '压缩到一维' }}：
      </text>
      <g v-for="(it, k) in linear" :key="'ln' + k">
        <rect
          :x="slotX(k) - 22"
          y="0"
          width="44"
          height="30"
          rx="3"
          class="cv__cell"
          :class="{ 'is-on': it.on }"
        />
        <text
          :x="slotX(k)"
          y="20"
          :textLength="compact && String(it.v).length > 2 ? 41 : undefined"
          lengthAdjust="spacingAndGlyphs"
          class="cv__val"
          :class="{ 'is-on': it.on }"
        >
          {{ it.v }}
        </text>
        <text :x="slotX(k)" y="46" class="cv__axisLabel">{{ it.i }}</text>
      </g>
    </g>
    <g ref="flightLayer" pointer-events="none" aria-hidden="true">
      <g
        v-for="t in motion ? change?.transfers : []"
        :key="t.r + '-' + t.c"
        class="matrix-flight"
        opacity="0"
        :data-index="t.index"
        :data-source="state.linearTitle ? [t.r, t.c].join(',') : [t.r + 1, t.c + 1].join(',')"
      >
        <rect
          :x="state.sparse ? -37 : -23"
          y="-16"
          :width="state.sparse ? 74 : 46"
          height="32"
          rx="5"
          fill="var(--cv-amber)"
        />
        <text
          y="7"
          text-anchor="middle"
          :font-size="state.sparse ? 23 : 21"
          font-weight="700"
          fill="var(--cv-amber-ink)"
        >
          {{ t.value }}
        </text>
      </g>
    </g>
  </svg>

  <div v-else class="cv__blank">
    <p>{{ empty ? '这个算法还没有接入演示' : '当前帧没有矩阵' }}</p>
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

.cv__cell {
  fill: var(--cv-fill-09);
  stroke: var(--cv-ink-40);
  stroke-width: 1;
  transition: fill 0.22s ease;
}

.cv__cell.is-on {
  fill: var(--cv-emph);
  stroke: var(--cv-emph-stroke);
}

.cv__cell.is-hi {
  fill: rgba(255, 217, 43, 0.85);
  stroke: var(--cv-amber);
}

.cv__cell.is-dim {
  fill: var(--cv-fill-02);
  stroke: var(--cv-fill-10);
}

.cv__val {
  fill: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 14px;
  text-anchor: middle;
}

.cv__val.is-on {
  fill: var(--cv-emph-ink);
  font-weight: 700;
}

.cv__val.is-hi {
  fill: var(--cv-amber-ink);
  font-weight: 700;
}

.cv__val.is-dim {
  fill: var(--cv-ink-70);
}

.cv__axisLabel {
  fill: var(--cv-ink-70);
  font-family: var(--font-mono);
  font-size: 12px;
  text-anchor: middle;
}

.cv__linearTitle {
  fill: var(--cv-ink-70);
  font-size: 13px;
}

.cv__blank {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  font-size: 14px;
  color: var(--cv-ink-60);
}
@media (max-width: 900px) {
  .compressed .cv__val {
    font-size: 24px;
    transform: translateY(3px);
  }
  .compressed .cv__axisLabel {
    font-size: 21px;
    transform: translateY(4px);
  }
  .cv__val.short-number {
    font-size: 29px;
    transform: translateY(5px);
  }
  .cv__axisLabel {
    font-size: 17px;
  }
}
.cv.compact {
  min-width: 280px;
  min-height: 177px;
}
.cv.compact .cv__val {
  transform: translateY(3px);
}
.cv.compact text {
  font-size: 28px;
}
.cv.compact .cv__linearTitle {
  text-anchor: middle;
}
.cv.compact g[transform] .cv__axisLabel {
  transform: translateY(12px);
}
.cv.sparse :is(.cv__axisLabel, .cv__note, .cv__val) {
  font: 23px var(--font-mono);
}
.cv.sparse .cv__val.short-number {
  transform: translateY(1px);
}
.cv.sparse .cv__note {
  transform: translateY(-18px);
}
@media (max-width: 900px) {
  .cv.sparse {
    min-width: 304px;
    min-height: 181px;
    flex: none;
  }
}
.cv.network {
  min-height: 185px;
  min-width: 256px;
  flex: none;
}
.cv.network :is(.cv__val, .cv__note, .cv__axisLabel) {
  font-size: 24px;
  transform: none;
}
.cv.network .cv__axisLabel {
  text-anchor: middle;
}
.cv.network [text-anchor='end'] {
  text-anchor: end;
}
.cv.slots :is(.cv__axisLabel, .cv__val, .cv__note) {
  font: 19px var(--font-mono);
  transform: none;
}
.cv.slots [text-anchor='end'] {
  text-anchor: end;
}
</style>
