<script setup>
import { computed } from 'vue'
const props = defineProps({ state: { type: Object, required: true } })
const frame = computed(() => props.state.expression)
const stacks = computed(() =>
  frame.value.brackets
    ? [{ label: '括号栈', values: frame.value.brackets }]
    : [
        { label: '操作数栈 OPND', values: frame.value.operands },
        { label: '运算符栈 OPTR', values: frame.value.operators },
      ],
)
</script>
<template>
  <svg
    class="cv expression"
    viewBox="0 0 340 220"
    role="img"
    :aria-label="
      stacks.map((s) => s.label + ' 自底向上 ' + (s.values.join(' ') || '空')).join('，') +
      '，' +
      frame.action
    "
  >
    <text x="170" y="21" class="action">{{ frame.action }}</text>
    <text x="34" y="52">i = {{ frame.pointer }}</text>
    <g
      v-for="(token, i) in frame.input"
      :key="i"
      :transform="'translate(' + (80 + 32 * i) + ' 46)'"
      :class="{ current: i === frame.pointer }"
    >
      <rect x="-14" y="-14" width="28" height="28" rx="6" />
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
      <text v-if="stack.values.length > 3" x="-98" y="199" class="tag">
        下方另有 {{ stack.values.length - 3 }} 项
      </text>
      <path d="M-37 101V207H37V101" stroke="currentColor" fill="none" stroke-width="2" />
      <text v-if="!stack.values.length" y="187">空</text>
      <g
        v-for="(v, j) in stack.values.slice(-3)"
        :key="j"
        :transform="'translate(0 ' + (188 - 35 * j) + ')'"
        :class="{ top: j === Math.min(3, stack.values.length) - 1 }"
      >
        <rect x="-32" y="-15" width="64" height="30" rx="5" />
        <text class="entry" y="6">{{ v }}</text>
        <text v-if="j === Math.min(3, stack.values.length) - 1" x="58" y="5" class="tag">栈顶</text>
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
</style>
