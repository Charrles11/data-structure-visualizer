<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { usePlayerStore } from '@/stores/player'
import { variableChanges, lastChange } from '@/workbench/inspection'
const props = defineProps({
  cursor: { type: Number, required: true },
  narrow: Boolean,
  reduced: Boolean,
})
const player = usePlayerStore()
// 只有正式的「上一步」显示反向变化；离开正式帧后由下方监听清除。
const committedDirection = ref('forward')
const direction = computed(() =>
  props.cursor === player.cursor ? committedDirection.value : 'forward',
)
const revertedFrom = ref(null)
const animateDelta = ref(false)
const deltaDuration = computed(() => `${Math.min(480, Math.round(480 / (player.speed || 1)))}ms`)

const list = computed(() => {
  if (direction.value === 'backward' && revertedFrom.value) {
    const left = new Map(revertedFrom.value.map((v) => [v.k, v.v]))
    return (player.frames[props.cursor]?.vars ?? []).map(({ k, v }) => ({
      k,
      v,
      before: left.get(k),
      changed: left.has(k) && !Object.is(v, left.get(k)),
    }))
  }
  return variableChanges(player.frames, props.cursor)
})

watch(
  () => player.cursor,
  (next, prev) => {
    if (next === prev || prev == null) return
    if (next < prev && prev - next === 1) {
      committedDirection.value = 'backward'
      revertedFrom.value = player.frames[prev]?.vars ?? null
    } else {
      committedDirection.value = 'forward'
      revertedFrom.value = null
    }
  },
)

// 拖动时已展示目标值，松手提交同一帧无需再次播放动画；
// 临时回放或拖动预览离开正式帧后，清除反向回退标记，避免被误认作正式回退。
watch(
  () => props.cursor,
  (cursor) => {
    if (cursor !== player.cursor) {
      committedDirection.value = 'forward'
      revertedFrom.value = null
    }
    animateDelta.value = !props.reduced
  },
)

watch(
  () => props.reduced,
  (reduced) => {
    if (reduced) animateDelta.value = false
  },
)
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
const hasMore = ref(false)
const atBottom = ref(false)
const change = computed(() => (key.value ? lastChange(player.frames, props.cursor, key.value) : -1))
watch(
  () => player.frames,
  () => {
    key.value = ''
    expanded.value = false
    hasMore.value = false
    atBottom.value = false
    committedDirection.value = 'forward'
    revertedFrom.value = null
    animateDelta.value = false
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
let resizing = null
function revealExpanded(el) {
  if (!props.narrow || !expanded.value) return
  const pane = el.closest('.wb__pane')
  if (!pane?.clientHeight || !el.clientHeight) return
  const box = el.getBoundingClientRect()
  // 播放栏在画布滚动容器之外。按容器的实际内容边界校正，不改变变量列表的内部滚动。
  const top = pane.getBoundingClientRect().top + pane.clientTop
  const bottom = top + pane.clientHeight
  if (box.top < top || box.height > pane.clientHeight) {
    // 极矮视口放不下整块时，优先露出顶部操作行。
    pane.scrollTop += Math.round(box.top - top)
  } else if (box.bottom > bottom) {
    pane.scrollTop += Math.ceil(box.bottom - bottom)
  }
}
// 两端高度都由内容决定，CSS 无法直接过渡，量出实际高度后再播放。
async function toggleList() {
  const el = root.value
  const from = el.getBoundingClientRect().height
  resizing?.cancel()
  resizing = null
  // 工作台样式会让高度上限缓慢变化，量目标高度时先停掉，否则会量小。
  el.style.transition = 'none'
  expanded.value = !expanded.value
  await nextTick()
  const to = el.getBoundingClientRect().height
  el.style.transition = ''
  if (!el.isConnected) return
  revealExpanded(el)
  if (props.reduced || Math.abs(to - from) < 1) return
  const size = (px) => ({ height: px + 'px', maxHeight: px + 'px', overflow: 'hidden' })
  const motion = el.animate([size(from), size(to)], {
    duration: 140,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  })
  resizing = motion
  motion.onfinish = () => {
    if (resizing !== motion) return
    resizing = null
    syncSpace()
  }
}
function syncSpace() {
  // 过渡途中的高度不代表真实溢出。
  if (resizing) return
  const el = root.value
  if (!el || !props.narrow || !expanded.value) {
    hasMore.value = false
    atBottom.value = false
    return
  }
  // 代码页会隐藏画布，不能按隐藏后的零尺寸折叠变量区。
  if (!el.clientHeight) return
  const overflow = el.scrollHeight - el.clientHeight
  hasMore.value = overflow > 2
  atBottom.value = overflow - el.scrollTop <= 2
  // 切帧时父组件会把画布滚回顶部。等它复位并渲染溢出提示后再校正，
  // 视口变化也走同一路径。手动滚动和临时预览不触发跟随。
  // 内部是否溢出、是否已读到底，与外层面板是否被裁切无关。
  if (player.algoKey === 'stack-expression') {
    nextTick(() => {
      if (root.value === el && props.cursor === player.cursor && !resizing) revealExpanded(el)
    })
  }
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
watch(
  [list, expanded, key, () => props.narrow, () => props.cursor],
  () => {
    // 内容一变，正在过渡的目标高度就过期了，直接到位再判断溢出。
    resizing?.cancel()
    resizing = null
    syncSpace()
  },
  { flush: 'post' },
)
watch(
  root,
  (el, _, onCleanup) => {
    if (!el) return
    const observer = new ResizeObserver(syncSpace)
    observer.observe(el)
    const pane = el.closest('.wb__pane')
    if (pane) observer.observe(pane)
    syncSpace()
    onCleanup(() => {
      observer.disconnect()
      resizing?.cancel()
      resizing = null
    })
  },
  { flush: 'post' },
)
</script>
<template>
  <section
    v-if="list.length"
    ref="root"
    class="values"
    :class="{
      still: props.reduced || !animateDelta,
      'is-reduced': props.reduced,
      'values--roomy': expanded,
      'values--expression': player.algoKey === 'stack-expression',
    }"
    :style="{ '--delta-duration': deltaDuration }"
    aria-label="变量变化"
    @scroll.passive="onScroll"
  >
    <button
      v-if="narrow || list.length > 3"
      type="button"
      :aria-expanded="expanded"
      @click="toggleList"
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
        <span
          :key="v.changed ? `${props.cursor}:${direction}` : 'steady'"
          :class="{ delta: v.changed, 'delta--reverse': v.changed && direction === 'backward' }"
          :data-direction="v.changed ? direction : undefined"
          ><template v-if="v.changed && direction === 'forward'"
            >{{ v.before }} → {{ v.v }}</template
          ><template v-else-if="v.changed">{{ v.v }} ← {{ v.before }}</template
          ><template v-else>{{ v.v }}</template></span
        >
      </button>
      <Transition name="var-detail" :css="!props.reduced">
        <div v-if="key" class="history">
          <button v-if="change > 0" type="button" @click="player.seek(change - 1)">
            {{ key }} 在第 {{ change + 1 }} 帧变化 · 看变化前
          </button>
          <span v-else>{{ key }} 暂无连续的值变化记录</span>
        </div>
      </Transition>
    </template>
    <slot v-else name="preview"
      ><span class="caption preview" :title="preview">{{ preview }}</span></slot
    >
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
.delta--reverse {
  color: var(--cv-amber, var(--primary-deep));
}
.values:not(.still) .delta {
  animation: accent var(--delta-duration, 480ms) ease-out;
}
.values:not(.still) .delta.delta--reverse {
  animation: accent-reverse var(--delta-duration, 480ms) ease-out;
}
@keyframes accent {
  from {
    background: var(--primary-line);
  }
}
@keyframes accent-reverse {
  from {
    background: color-mix(in srgb, var(--cv-amber, #f59e0b) 35%, transparent);
  }
}
.history {
  flex-basis: 100%;
  transform-origin: top left;
  transition:
    opacity 180ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
.values.is-reduced .history {
  transition: none;
}
.var-detail-enter-active,
.var-detail-leave-active {
  transition:
    opacity 180ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
.var-detail-enter-from,
.var-detail-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
@media (max-width: 900px) {
  .values {
    padding: 4px 10px;
    gap: 4px;
    font-size: 12px;
    max-height: max(46px, 15dvh);
  }

  /* 旋转和缩放时立即使用最终高度，避免「还有变量」按过渡中的高度计算翻页。
     主动展开和收起仍由 toggleList 的高度动画负责。 */
  .values.values--expression {
    transition: none;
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
/* 展开高度只取决于视口，避免溢出提示、换行和高度相互触发重排。 */
@media (max-width: 900px) and (min-height: 620px) {
  .values.values--roomy {
    max-height: calc(15dvh + 40px);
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
