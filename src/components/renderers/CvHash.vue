<script setup>
/**
 * 哈希表渲染器：拉链法 / 开放定址法
 *
 * state 约定
 *   mode     : 'chain' | 'open'
 *   m        : 表长
 *   buckets  : [{ idx, chain: [val] }]      拉链法
 *   slots    : [{ i, v, st }]               开放定址法
 *   hi       : 当前计算的桶下标
 *   probe    : [{ i, st }]                  探测路径
 *   hashOf   : { key: h }                   关键字到哈希值
 *   note     : 顶部提示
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

const svg = ref(null)
useTeachingMotion(props, ({ hash }, animate) => {
  if (!hash) return
  const active = svg.value?.querySelector('[data-follow]')
  animate(
    active,
    hash.inserted
      ? [
          { opacity: 0, transform: 'translateY(-18px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ]
      : [{ opacity: 0.3 }, { opacity: 1 }],
  )
})
const VB_W = computed(() =>
  Math.max(
    props.mobile ? (mode.value === 'chain' ? 580 : 620) : 1000,
    ...buckets.value.map((b) => 145 + b.chain.length * 74),
  ),
)
const VB_H = 540

const mode = computed(() => props.state?.mode || 'chain')
const buckets = computed(() => props.state?.buckets || [])
const slots = computed(() => props.state?.slots || [])
const hi = computed(() => props.state?.hi ?? -1)
const probe = computed(() => new Map((props.state?.probe || []).map((p) => [p.i, p.st])))

const ROW_H = computed(() => {
  const n = Math.max(buckets.value.length, slots.value.length, 1)
  return Math.min(48, Math.floor((VB_H - 140) / n))
})

const startY = computed(() => 92)

const rows = computed(() =>
  buckets.value.map((b, k) => ({
    ...b,
    y: startY.value + k * ROW_H.value,
    on: b.idx === hi.value,
  })),
)
</script>

<template>
  <svg
    ref="svg"
    :style="mobile && mode === 'chain' ? { minWidth: Math.ceil(VB_W * 0.46) + 'px' } : undefined"
    v-if="buckets.length || slots.length"
    class="cv"
    :class="{ small: mobile, chain: mode === 'chain' }"
    :viewBox="`${mobile ? 40 : 0} 0 ${VB_W} ${mobile ? (mode === 'chain' ? 450 : 322) : VB_H}`"
    preserveAspectRatio="xMidYMid meet"
  >
    <text v-if="state?.note" :x="VB_W / 2 + (mobile ? 40 : 0)" y="44" class="cv__note">
      {{ state.note }}
    </text>

    <!-- 拉链法 -->
    <template v-if="mode === 'chain'">
      <g v-for="b in rows" :key="'b' + b.idx">
        <g :data-follow="b.on && state.active < 0 ? '' : null">
          <rect
            x="60"
            :y="b.y + 3"
            width="58"
            :height="ROW_H - 6"
            rx="3"
            class="cv__bucket"
            :class="{ 'is-on': b.on }"
          />
          <text x="89" :y="b.y + ROW_H / 2 + 5" class="cv__bucketVal" :class="{ 'is-on': b.on }">
            {{ b.idx }}
          </text>
          <text x="132" :y="b.y + ROW_H / 2 + 5" class="cv__arrow">→</text>
        </g>
        <g v-for="(v, k) in b.chain" :key="v" :data-follow="b.on && state.active === k ? '' : null">
          <rect
            :x="160 + k * 74"
            :y="b.y + 4"
            width="58"
            :height="ROW_H - 8"
            rx="3"
            class="cv__node"
            :class="{ 'is-on': b.on && state.active === k }"
          />
          <text
            :x="189 + k * 74"
            :y="b.y + ROW_H / 2 + 5"
            class="cv__nodeVal"
            :textLength="mobile && String(v).length > 2 ? 49 : undefined"
            lengthAdjust="spacingAndGlyphs"
            :class="{ 'is-on': b.on && state.active === k }"
          >
            {{ v }}
          </text>
          <text
            v-if="k < b.chain.length - 1"
            :x="222 + k * 74"
            :y="b.y + ROW_H / 2 + 5"
            class="cv__arrow"
          >
            →
          </text>
        </g>
        <text v-if="!b.chain.length" x="166" :y="b.y + ROW_H / 2 + 5" class="cv__nil">NULL</text>
      </g>
    </template>

    <!-- 开放定址法 -->
    <template v-else>
      <g v-for="(s, k) in slots" :key="'s' + k" :data-follow="hi === k ? '' : null">
        <rect
          :x="60 + k * 74"
          y="160"
          width="64"
          height="64"
          rx="4"
          class="cv__slot"
          :class="`is-${hi === k ? 'hit' : probe.get(k) || s.st || 'plain'}`"
        />
        <text
          :x="92 + k * 74"
          y="200"
          class="cv__slotVal"
          :textLength="mobile && String(s.v).length > 2 ? 51 : undefined"
          lengthAdjust="spacingAndGlyphs"
        >
          {{ s.v === '' ? '—' : s.v }}
        </text>
        <text :x="92 + k * 74" y="246" class="cv__idx">{{ k }}</text>
      </g>
      <text :x="VB_W / 2 + (mobile ? 40 : 0)" y="300" class="cv__hint">
        线性探测：(H(key) + i) % m
      </text>
    </template>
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

.cv__bucket {
  fill: var(--cv-fill-10);
  stroke: var(--cv-ink-55);
}

.cv__bucket.is-on {
  fill: var(--cv-amber);
  stroke: var(--cv-amber);
}

.cv__bucketVal {
  fill: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 14px;
  text-anchor: middle;
}

.cv__bucketVal.is-on {
  fill: var(--cv-amber-ink);
  font-weight: 700;
}

.cv__arrow {
  fill: var(--cv-ink-60);
  font-size: 14px;
  text-anchor: middle;
}

.cv__node {
  fill: var(--cv-fill-09);
  stroke: var(--cv-ink-55);
}

.cv__node.is-on {
  fill: var(--cv-emph);
  stroke: var(--cv-emph-stroke);
}

.cv__nodeVal {
  fill: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 14px;
  text-anchor: middle;
}

.cv__nodeVal.is-on {
  fill: var(--cv-emph-ink);
  font-weight: 700;
}

.cv__nil {
  fill: var(--cv-ink-70);
  font-family: var(--font-mono);
  font-size: 12px;
}

.cv__slot {
  fill: var(--cv-fill-09);
  stroke: var(--cv-ink-40);
}

.cv__slot.is-hi,
.cv__slot.is-on {
  fill: var(--cv-amber);
  stroke: var(--cv-amber);
}

.cv__slot.is-probe {
  fill: rgba(110, 231, 255, 0.35);
  stroke: var(--cv-cyan);
}

.cv__slot.is-hit {
  fill: rgba(24, 160, 88, 0.75);
  stroke: var(--cv-ink);
}

.cv__slotVal {
  fill: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 16px;
  font-weight: 600;
  text-anchor: middle;
}

.cv__idx {
  fill: var(--cv-ink-70);
  font-family: var(--font-mono);
  font-size: 11px;
  text-anchor: middle;
}

.cv__hint {
  fill: var(--cv-ink-70);
  font-size: 13px;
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
.cv.small {
  flex-shrink: 0;
  min-width: 264px;
  min-height: 139px;
}
.cv.small.chain {
  min-height: 205px;
}
.cv.small text {
  font-size: 24px;
}
.cv.small :is(.cv__slotVal, .cv__nodeVal, .cv__bucketVal) {
  font-size: 28px;
  transform: translateY(3px);
}
.cv.small .cv__arrow {
  font-size: 23px;
}
.small :is(.cv__idx, .cv__nil) {
  fill: var(--cv-ink-75);
}
.small .cv__hint {
  fill: var(--cv-ink-70);
}
</style>
