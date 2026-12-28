<script setup>
import { computed, ref } from 'vue'
import { useStepTransition } from '@/composables/useStepTransition'
const props = defineProps({ state: { type: Object, required: true } })
const frame = computed(() => props.state.expression)
const spacing = computed(() => Math.min(32, 246 / Math.max(1, frame.value.input.length - 1)))
const short = (v) =>
  typeof v === 'number' && String(v).length > 6 ? '≈' + Number(v.toPrecision(3)) : v
const action = computed(() => frame.value.action.replace(/-?\d+\.\d{5,}/g, (n) => short(Number(n))))
const stacks = computed(() =>
  frame.value.brackets
    ? [{ label: '括号栈', values: frame.value.brackets }]
    : [
        { label: '操作数栈 OPND', values: frame.value.operands, wide: true },
        { label: '运算符栈 OPTR', values: frame.value.operators },
      ],
)
const canvas = ref(null)
useStepTransition(
  () => frame.value,
  (next, prev, move) => {
    if (!prev || !next || !canvas.value) return
    for (const [i, key] of ['operands', 'operators'].entries()) {
      const delta = next[key]?.length - prev[key]?.length
      if (!delta) continue
      const top = canvas.value.querySelectorAll('.stack')[i]?.querySelector('.top .stack-entry')
      move(top, 0, delta > 0 ? -26 : 12)
    }
  },
)
</script>
<template>
  <svg
    class="cv expression"
    ref="canvas"
    viewBox="0 0 340 220"
    role="img"
    :aria-label="
      stacks.map((s) => s.label + ' 自底向上 ' + (s.values.join(' ') || '空')).join('，') +
      '，' +
      frame.action
    "
  >
    <text x="170" y="21" class="action">{{ action }}</text>
    <text x="34" y="52">i = {{ frame.pointer }}</text>
    <g
      v-for="(token, i) in frame.input"
      :key="i"
      :transform="'translate(' + (78 + spacing * i) + ' 46)'"
      :class="{ current: i === frame.pointer }"
    >
      <rect :x="2 - spacing / 2" y="-14" :width="spacing - 4" height="28" rx="6" />
      <text y="6">{{ token }}</text>
      <path v-if="i === frame.pointer" d="M-5 24 L0 17 L5 24Z" fill="var(--cv-amber)" />
    </g>
    <g
      v-for="(stack, k) in stacks"
      :key="stack.label"
      class="stack"
      :transform="'translate(' + (stacks.length === 1 ? 170 : 85 + 170 * k) + ' 0)'"
    >
      <text y="91">{{ stack.label }}</text>
      <text v-if="stack.values.length > 3" :x="stack.wide ? 81 : 57" y="199" class="tag">
        +{{ stack.values.length - 3 }}
      </text>
      <path
        :d="stack.wide ? 'M-60 101V207H60V101' : 'M-37 101V207H37V101'"
        stroke="currentColor"
        fill="none"
        stroke-width="2"
      />
      <text v-if="!stack.values.length" y="187">空</text>
      <g
        v-for="(v, j) in stack.values.slice(-3)"
        :key="j"
        :transform="'translate(0 ' + (188 - 35 * j) + ')'"
        :class="{ top: j === Math.min(3, stack.values.length) - 1 }"
      >
        <g class="stack-entry">
          <rect
            :x="stack.wide ? -55 : -32"
            y="-15"
            :width="stack.wide ? 110 : 64"
            height="30"
            rx="5"
          />
          <text
            class="entry"
            :aria-label="String(v)"
            y="6"
            :textLength="String(short(v)).length > 9 ? 104 : undefined"
            lengthAdjust="spacingAndGlyphs"
          >
            {{ short(v) }}
          </text>
        </g>
        <text
          v-if="j === Math.min(3, stack.values.length) - 1"
          :x="stack.wide ? 81 : 58"
          y="5"
          class="tag"
        >
          栈顶
        </text>
      </g>
    </g>
  </svg>
</template>
<style scoped>
.expression {
  width: 100%;
  height: 100%;
  color: var(--cv-ink-90);
  font: 600 17px var(--font-sans);
  text-anchor: middle;
}
text {
  fill: currentColor;
}
rect {
  fill: currentColor;
  fill-opacity: 0.08;
}
.current,
.action {
  color: var(--cv-amber);
}
.top {
  color: var(--cv-cyan);
}
.current rect,
.top rect {
  stroke: currentColor;
  fill-opacity: 0.14;
}
.tag {
  font-size: 14px;
}
/* 双栏短横屏按实际缩放后的可读字号设置栈顶和读数。 */
@media (min-width: 511px) and (max-width: 720px) and (max-height: 390px) {
  .expression,
  .tag {
    font-size: 18px;
  }
}
</style>
