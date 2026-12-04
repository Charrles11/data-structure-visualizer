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
import { computed } from 'vue'

const props = defineProps({
  state: { type: Object, default: null },
  empty: { type: Boolean, default: false },
})

const rows = computed(() => props.state?.rows || props.state?.cells?.length || 0)
const cols = computed(() => props.state?.cols || props.state?.cells?.[0]?.length || 0)

const rowLabels = computed(() => props.state?.rowLabels || [])
const colLabels = computed(() => props.state?.colLabels || [])

const VB_W = 1000
const VB_H = 540

const layout = computed(() => {
  const cw = Math.min(64, Math.floor((VB_W - 220) / Math.max(cols.value, 1)))
  const ch = Math.min(52, Math.floor((VB_H - 220) / Math.max(rows.value, 1)))
  const w = cw * cols.value
  const h = ch * rows.value
  return {
    cw,
    ch,
    x: Math.max(150, (VB_W - w) / 2),
    y: Math.max(90, (VB_H - h) / 2 - 20),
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
</script>

<template>
  <svg v-if="rows" class="cv" :viewBox="`0 0 ${VB_W} ${VB_H}`" preserveAspectRatio="xMidYMid meet">
    <text v-if="state?.note" :x="VB_W / 2" y="42" class="cv__note">{{ state.note }}</text>

    <!-- 列标 -->
    <text
      v-for="(l, c) in colLabels"
      :key="'cl' + c"
      :x="layout.x + c * layout.cw + layout.cw / 2"
      :y="layout.y - 10"
      class="cv__axisLabel"
    >
      {{ l }}
    </text>
    <!-- 行标 -->
    <text
      v-for="(l, r) in rowLabels"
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
      <text :x="c.x + layout.cw / 2" :y="c.y + layout.ch / 2 + 5" class="cv__val" :class="`is-${c.st || 'plain'}`">
        {{ c.v }}
      </text>
    </g>

    <!-- 一维压缩展示 -->
    <g v-if="linear.length" :transform="`translate(60, ${VB_H - 76})`">
      <text x="0" y="14" class="cv__linearTitle">压缩到一维：</text>
      <g v-for="(it, k) in linear" :key="'ln' + k">
        <rect :x="90 + k * 50" y="0" width="44" height="30" rx="3" class="cv__cell" :class="{ 'is-on': it.on }" />
        <text :x="112 + k * 50" y="20" class="cv__val" :class="{ 'is-on': it.on }">{{ it.v }}</text>
        <text :x="112 + k * 50" y="46" class="cv__axisLabel">{{ it.i }}</text>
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
  fill: rgba(255, 255, 255, 0.82);
  font-size: 15px;
  text-anchor: middle;
}

.cv__cell {
  fill: rgba(255, 255, 255, 0.08);
  stroke: rgba(255, 255, 255, 0.4);
  stroke-width: 1;
  transition: fill 0.22s ease;
}

.cv__cell.is-on {
  fill: #fff;
  stroke: #fff;
}

.cv__cell.is-hi {
  fill: rgba(255, 217, 43, 0.85);
  stroke: #ffd92b;
}

.cv__cell.is-dim {
  fill: rgba(255, 255, 255, 0.02);
  stroke: rgba(255, 255, 255, 0.15);
}

.cv__val {
  fill: #fff;
  font-family: var(--font-mono);
  font-size: 14px;
  text-anchor: middle;
}

.cv__val.is-on {
  fill: var(--primary);
  font-weight: 700;
}

.cv__val.is-hi {
  fill: #3a2b00;
  font-weight: 700;
}

.cv__val.is-dim {
  fill: rgba(255, 255, 255, 0.4);
}

.cv__axisLabel {
  fill: rgba(255, 255, 255, 0.6);
  font-family: var(--font-mono);
  font-size: 12px;
  text-anchor: middle;
}

.cv__linearTitle {
  fill: rgba(255, 255, 255, 0.7);
  font-size: 13px;
}

.cv__blank {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.6);
}
</style>
