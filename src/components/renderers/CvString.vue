<script setup>
/**
 * 字符串匹配渲染器：朴素匹配 / KMP
 *
 * state 约定
 *   text       : 'ABABABC'   主串
 *   pattern    : 'ABABC'     模式串
 *   ti / pi    : 主串 / 模式串当前对齐位置（模式串起点 = ti - pi）
 *   matched    : [i]         模式串中已匹配的前缀长度索引
 *   fail       : 本帧失配位置 { ti, pi }
 *   next       : []          next 数组（KMP）
 *   nextOn     : 当前高亮的 next 下标
 *   note       : 顶部提示
 */
import { computed, ref } from 'vue'
import { useTeachingMotion } from '@/composables/useTeachingMotion'

const props = defineProps({
  mobile: Boolean,
  motion: Object,
  change: Object,
  state: { type: Object, default: null },
  empty: { type: Boolean, default: false },
})

const naive = computed(() => props.mobile && !nextArr.value.length)
const VB_W = 1000
const VB_H = 540
const CW = 46

const text = computed(() => (props.state?.text || '').split(''))
const pattern = computed(() => (props.state?.pattern || '').split(''))
const ti = computed(() => props.state?.ti ?? 0)
const pi = computed(() => props.state?.pi ?? 0)
const offset = computed(() => ti.value - pi.value)

const width = computed(() =>
  Math.max(
    naive.value ? 610 : props.mobile ? 700 : VB_W,
    110 + (props.state.columns ?? text.value.length) * CW,
  ),
)
const offsetX = () => 86 + (width.value - 110 - (props.state.columns ?? text.value.length) * CW) / 2

const matched = computed(() => new Set(props.state?.matched || []))
const fail = computed(() => props.state?.fail || null)

const textCells = computed(() => {
  const x0 = offsetX()
  return text.value.map((ch, i) => ({
    i,
    ch,
    x: x0 + i * CW,
    on: i === ti.value && pi.value >= 0 && pi.value < pattern.value.length,
    inRange: i >= offset.value && i < offset.value + pattern.value.length,
  }))
})

const patCells = computed(() => {
  const start = offset.value
  const x0 = offsetX()
  return pattern.value.map((ch, i) => ({
    i,
    ch,
    x: x0 + (start + i) * CW,
    on: i === pi.value && ti.value < text.value.length,
    ok: matched.value.has(i),
    bad: fail.value?.pi === i && fail.value.ti === start + i,
  }))
})

const nextArr = computed(() => props.state?.next || [])
const patternLayer = ref(null)
useTeachingMotion(props, ({ shift }, animate) => {
  if (shift)
    animate(patternLayer.value, [
      { transform: 'translateX(' + -shift * CW + 'px)' },
      { transform: 'translateX(0)' },
    ])
})
</script>

<template>
  <svg
    v-if="text.length"
    class="cv"
    :class="{ kmp: nextArr.length, naive }"
    :viewBox="naive ? `0 132 ${width} 296` : mobile ? `0 26 ${width} 470` : `0 0 ${width} ${VB_H}`"
    :style="mobile ? { minWidth: Math.ceil(width * 0.42) + 'px' } : undefined"
    preserveAspectRatio="xMidYMid meet"
  >
    <text v-if="state?.note && !naive" :x="width / 2" y="60" class="cv__note">
      {{ state.note }}
    </text>

    <!-- 主串 -->
    <text :x="12" y="196" class="cv__side">主串</text>
    <g v-for="c in textCells" :key="'t' + c.i">
      <rect
        :x="c.x + 1.5"
        :y="170"
        :width="CW - 3"
        height="44"
        rx="3"
        class="cv__cell"
        :class="{ 'is-on': c.on, 'is-range': c.inRange }"
      />
      <text :x="c.x + CW / 2" :y="199" class="cv__val" :class="{ 'is-on': c.on }">{{ c.ch }}</text>
      <text :x="c.x + CW / 2" :y="naive ? 240 : 232" class="cv__idx">{{ c.i }}</text>
    </g>

    <!-- 模式串 -->
    <text :x="12" y="306" class="cv__side">模式</text>
    <g ref="patternLayer" class="pattern-window">
      <g v-for="c in patCells" :key="'p' + c.i">
        <rect
          :x="c.x + 1.5"
          :y="280"
          :width="CW - 3"
          height="44"
          rx="3"
          class="cv__cell"
          :class="{ 'is-on': c.on, 'is-ok': c.ok && !c.on, 'is-bad': c.bad }"
        />
        <text
          :x="c.x + CW / 2"
          :y="309"
          class="cv__val"
          :class="{ 'is-on': c.on, 'is-bad': c.bad }"
        >
          {{ c.ch }}
        </text>
      </g>

      <!-- 当前对齐框 -->
      <rect
        v-if="pattern.length"
        :x="offsetX() + offset * CW + 0.5"
        y="278"
        :width="pattern.length * CW - 1"
        height="48"
        rx="4"
        class="cv__frame"
      />
    </g>
    <!-- next 数组 -->
    <g v-if="nextArr.length" :transform="`translate(0, 380)`">
      <text x="24" y="20" class="cv__side">next</text>
      <g v-for="(v, k) in nextArr" :key="'n' + k">
        <rect
          :x="offsetX() + k * CW + 1.5"
          y="0"
          :width="CW - 3"
          height="38"
          rx="3"
          class="cv__cell"
          :class="{ 'is-on': state?.nextOn === k }"
        />
        <text
          :x="offsetX() + k * CW + CW / 2"
          y="25"
          class="cv__val"
          :class="{ 'is-on': state?.nextOn === k }"
        >
          {{ v }}
        </text>
      </g>
    </g>

    <!-- 失配说明 -->
    <g v-if="fail">
      <text :x="width / 2" :y="naive ? 398 : 472" class="cv__fail">
        失配：S[{{ fail.ti }}] = '{{ text[fail.ti] }}' ≠ T[{{ fail.pi }}] = '{{ pattern[fail.pi] }}'
      </text>
    </g>
  </svg>

  <div v-else class="cv__blank">
    <p>{{ empty ? '这个算法还没有接入演示' : '当前帧没有数据' }}</p>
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

.cv__side {
  fill: var(--cv-ink-60);
  font-size: 13px;
}

.cv__cell {
  fill: var(--cv-fill-09);
  stroke: var(--cv-ink-40);
  stroke-width: 1;
  transition: fill 0.2s ease;
}

.cv__cell.is-range {
  fill: var(--cv-fill-10);
}

.cv__cell.is-on {
  fill: var(--cv-emph);
  stroke: var(--cv-emph-stroke);
}

.cv__cell.is-ok {
  fill: var(--cv-green-soft);
  stroke: var(--cv-ink-70);
}

.cv__cell.is-bad {
  fill: var(--cv-red-soft);
  stroke: var(--cv-red);
}

.cv__val {
  fill: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 17px;
  font-weight: 600;
  text-anchor: middle;
}

.cv__val.is-on {
  fill: var(--cv-emph-ink);
}

.cv__val.is-bad {
  fill: var(--cv-ink);
}

.cv__idx {
  fill: var(--cv-ink-45);
  font-family: var(--font-mono);
  font-size: 11px;
  text-anchor: middle;
}

.cv__frame {
  fill: none;
  stroke: var(--cv-amber);
  stroke-width: 1.6;
  stroke-dasharray: 6 4;
}

.cv__fail {
  fill: var(--cv-amber);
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
@media (max-width: 900px) {
  .kmp {
    min-height: 198px;
    flex-shrink: 0;
  }
  .kmp .cv__val {
    font-size: 28px;
    transform: translateY(3px);
  }
  .kmp .cv__idx {
    font-size: 24px;
    transform: translateY(5px);
  }
  .kmp :is(.cv__side, .cv__fail, .cv__note) {
    font-size: 24px;
  }
}
.naive {
  min-width: 260px;
  min-height: 127px;
  flex-shrink: 0;
}
.naive .cv__val {
  font-size: 30px;
  transform: translateY(3px);
}
.naive :is(.cv__idx, .cv__side, .cv__fail) {
  font-size: 24px;
}
</style>
