<script setup>
import { computed, ref, watch } from 'vue'
import { usePlayerStore } from '@/stores/player'
import { variableChanges, lastChange } from '@/workbench/inspection'
const props = defineProps({
  cursor: { type: Number, required: true },
  narrow: Boolean,
  reduced: Boolean,
})
const player = usePlayerStore()
const list = computed(() => variableChanges(player.frames, props.cursor))
const key = ref('')
const expanded = ref(false)
// 归约与返回值只出现一帧，优先于常驻栈内容。
function priority({ k, changed }) {
  if (/^(计算|归约|结果)$/.test(k)) return 4
  const pointer = /^(队首|基准|指针|front|pivot|[ijk]\b|当前字符)/i.test(k)
  return Number(changed) * 2 + Number(pointer)
}
const highlights = computed(() =>
  [...list.value].sort((a, b) => priority(b) - priority(a)).slice(0, 3),
)
const preview = computed(() => highlights.value.map((v) => v.k + '=' + v.v).join(' · '))
const root = ref(null)
const extraRow = ref(false)
const hasMore = ref(false)
const atBottom = ref(false)
const change = computed(() => (key.value ? lastChange(player.frames, props.cursor, key.value) : -1))
watch(
  () => player.frames,
  () => {
    key.value = ''
    expanded.value = false
    extraRow.value = false
    hasMore.value = false
    atBottom.value = false
  },
)
function inspect(name) {
  player.pause()
  key.value = key.value === name ? '' : name
}
function onScroll() {
  const el = root.value
  if (!el || !hasMore.value) return
  atBottom.value = el.scrollHeight - el.clientHeight - el.scrollTop <= 2
}
function syncSpace() {
  const el = root.value
  if (!el || !props.narrow || !expanded.value) {
    extraRow.value = false
    hasMore.value = false
    atBottom.value = false
    return
  }
  const baseCap = Math.max(46, Math.round(window.innerHeight * 0.15))
  const needed = el.scrollHeight - baseCap
  const pane = el.closest('.wb__pane')
  const step = pane?.querySelector('.wb__step')
  let allowExtra = false
  if (needed > 2 && pane && step && window.innerHeight > 460) {
    const paneRect = pane.getBoundingClientRect()
    const stepRect = step.getBoundingClientRect()
    const currentExtra = extraRow.value ? Math.max(0, el.clientHeight - baseCap) : 0
    const stepRoom = paneRect.bottom - stepRect.bottom + currentExtra
    const wantAdd = Math.min(needed + 2, 40)
    allowExtra = stepRoom >= wantAdd + 4
  }
  if (extraRow.value !== allowExtra) {
    extraRow.value = allowExtra
    return
  }
  const overflow = el.scrollHeight - el.clientHeight
  hasMore.value = overflow > 2
  atBottom.value = overflow - el.scrollTop <= 2
}
function scrollMore() {
  const el = root.value
  if (!el) return
  const nextTop = Math.min(
    el.scrollHeight - el.clientHeight,
    el.scrollTop + Math.max(36, el.clientHeight - 12),
  )
  el.scrollTo({ top: nextTop, behavior: props.reduced ? 'auto' : 'smooth' })
  onScroll()
}
watch([list, expanded, key, () => props.narrow, () => props.cursor, extraRow], syncSpace, {
  flush: 'post',
})
watch(
  root,
  (el, _, onCleanup) => {
    if (!el) return
    const observer = new ResizeObserver(syncSpace)
    observer.observe(el)
    const pane = el.closest('.wb__pane')
    if (pane) observer.observe(pane)
    syncSpace()
    onCleanup(() => observer.disconnect())
  },
  { flush: 'post' },
)
</script>
<template>
  <section
    v-if="list.length"
    ref="root"
    class="values"
    :class="{ still: props.reduced, 'values--roomy': extraRow }"
    aria-label="变量变化"
    @scroll.passive="onScroll"
  >
    <button
      v-if="narrow || list.length > 3"
      type="button"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      {{ expanded ? '收起变量' : '查看变量' }} · {{ list.length }}
    </button>
    <span v-else class="caption">变量</span>
    <button
      v-if="narrow && expanded && hasMore"
      type="button"
      class="values__more"
      :class="{ 'is-hidden': atBottom }"
      :aria-hidden="atBottom ? 'true' : undefined"
      :tabindex="atBottom ? -1 : undefined"
      @click="scrollMore"
    >
      还有变量 ↓
    </button>
    <template v-if="!narrow || expanded">
      <button
        v-for="v in list"
        v-show="expanded || highlights.includes(v) || key === v.k"
        :key="v.k"
        type="button"
        :aria-pressed="key === v.k"
        @click="inspect(v.k)"
      >
        {{ v.k }}
        <span :key="props.cursor" :class="{ delta: v.changed }"
          ><template v-if="v.changed">{{ v.before }} → </template>{{ v.v }}</span
        >
      </button>
      <div v-if="key" class="history">
        <button v-if="change > 0" type="button" @click="player.seek(change - 1)">
          {{ key }} 在第 {{ change + 1 }} 帧变化 · 看变化前
        </button>
        <span v-else>{{ key }} 暂无连续的值变化记录</span>
      </div>
    </template>
    <span v-else class="caption preview" :title="preview">{{ preview }}</span>
  </section>
</template>
<style scoped>
.values {
  display: flex;
  flex-wrap: wrap;
  flex: none;
  gap: 5px;
  align-items: center;
  color: var(--text1);
  background: var(--bg2);
  padding: 5px 12px;
  max-height: 18dvh;
  overflow: auto;
  border-bottom: 1px solid var(--border);
  font-size: 13px;
}
.preview {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.caption {
  color: var(--text2);
}
.values button {
  padding: 5px 9px;
  border-radius: 8px;
  background: var(--primary-soft);
  font: inherit;
  color: inherit;
  overflow-wrap: anywhere;
}
.values button[aria-pressed='true'] {
  box-shadow: inset 0 0 0 1px var(--primary);
}
.values button span {
  margin-left: 3px;
  font-family: var(--font-mono);
}
.delta {
  font-weight: bold;
}
.values:not(.still) .delta {
  animation: accent 0.48s ease-out;
}
@keyframes accent {
  from {
    background: var(--primary-line);
  }
}
.history {
  flex-basis: 100%;
}
@media (max-width: 900px) {
  .values {
    padding: 4px 10px;
    gap: 4px;
    font-size: 12px;
    max-height: max(46px, 15dvh);
  }
  .values.values--roomy {
    max-height: max(84px, calc(15dvh + 40px));
  }
  .values button {
    min-height: 32px;
    padding: 3px 8px;
  }
  .values .values__more {
    border: 1px solid var(--primary-line);
    background: var(--bg1);
    color: var(--primary-deep);
    font-weight: 600;
  }
  .values .values__more.is-hidden {
    visibility: hidden;
    pointer-events: none;
  }
}
@media (max-width: 900px) and (max-height: 460px) {
  .values {
    padding: 3px 10px;
    max-height: 42px;
  }
  .values button {
    min-height: 28px;
    padding: 2px 7px;
  }
}
</style>
