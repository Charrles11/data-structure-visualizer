<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { usePlayerStore } from '@/stores/player'
import { variableChanges, lastChange } from '@/workbench/inspection'
const props = defineProps({
  cursor: { type: Number, required: true },
  narrow: Boolean,
  reduced: Boolean,
  previewing: Boolean,
  steppingBack: Boolean,
})
const player = usePlayerStore()
// 只用正式单步的来源帧做反向对照。跳转、拖动和回看始终展示目标帧自身的变化。
const backward = ref(false)
const direction = computed(() => (backward.value ? 'backward' : 'forward'))
const animateDelta = ref(false)
const deltaDuration = computed(() => Math.max(160, 220 / Math.max(1, player.speed)) + 'ms')
const list = computed(() =>
  variableChanges(player.frames, props.cursor, props.cursor + (backward.value ? 1 : -1)),
)

watch(
  [() => player.cursor, () => props.previewing, () => player.frames],
  ([cursor, preview, frames], [prev, wasPreview, previousFrames]) => {
    const step = !preview && !wasPreview && frames === previousFrames
    backward.value = step && props.steppingBack && cursor === prev - 1
    const forward = step && cursor === prev + 1 && player.motionRequest?.replay === false
    animateDelta.value = !props.reduced && (backward.value || forward)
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
const undo = computed(
  () => backward.value && list.value.some((v) => v.k === key.value && v.changed),
)
const change = computed(() => {
  if (!key.value) return -1
  return undo.value ? props.cursor + 1 : lastChange(player.frames, props.cursor, key.value)
})
// 展开已有快照或退出减动时，避免补播上次写入。
watch([expanded, () => props.reduced, () => props.narrow], () => {
  animateDelta.value = false
})
watch(
  () => player.frames,
  () => {
    key.value = ''
    expanded.value = false
    hasMore.value = false
    atBottom.value = false
  },
)
async function inspect(name) {
  player.pause()
  key.value = key.value === name ? '' : name
  if (!key.value) return
  // 详情出现在最后一行。只在主动查看时露出整行，不干扰切帧后的手动滚动。
  await nextTick()
  const el = root.value
  if (!el || !key.value) return
  el.scrollTop = el.scrollHeight
  revealExpanded(el)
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
  // 系统减动偏好刚切换时，change 事件可能还未将新值传到工作台。
  if (
    props.reduced ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    Math.abs(to - from) < 1
  )
    return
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
  // 提示也占一格。先让它退出排版，避免它自己挤出新的一行，导致放宽后仍显示。
  const cue = el.querySelector('.values__more')
  const top = el.scrollTop
  if (cue) cue.style.position = 'absolute'
  const overflow = el.scrollHeight - el.clientHeight
  if (cue) {
    cue.style.position = ''
    // 临时减少行数可能让浏览器收紧滚动范围，恢复用户原来的阅读位置。
    if (top > 0 && overflow > 2) el.scrollTop = top
  }
  hasMore.value = overflow > 2
  atBottom.value = !hasMore.value || el.scrollHeight - el.clientHeight - el.scrollTop <= 2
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
  [list, expanded, key, () => props.narrow, () => props.cursor, () => props.reduced],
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
    // 短时间内旋转再转回时，最终尺寸与起点一致，ResizeObserver 可能收不到变化。
    window.addEventListener('resize', syncSpace)
    syncSpace()
    onCleanup(() => {
      window.removeEventListener('resize', syncSpace)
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
        :aria-label="
          v.changed ? v.k + ' 从 ' + v.before + (backward ? ' 恢复为 ' : ' 变为 ') + v.v : undefined
        "
        @click="inspect(v.k)"
      >
        {{ v.k }}
        <span
          v-if="v.changed"
          :key="props.cursor + direction"
          class="delta"
          :class="{
            'delta--reverse': backward,
            'delta--counter': /^-?\d+$/.test(v.before) && /^-?\d+$/.test(v.v),
          }"
          :data-direction="direction"
          ><template v-if="backward"
            ><strong class="delta__current">{{ v.v }}</strong> ← {{ v.before }}</template
          ><template v-else
            >{{ v.before }} → <strong class="delta__current">{{ v.v }}</strong></template
          ></span
        >
        <span v-else>{{ v.v }}</span>
      </button>
      <Transition name="var-detail" :css="!props.reduced">
        <div v-if="key" class="history">
          <button v-if="change > 0" type="button" @click="player.seek(undo ? change : change - 1)">
            {{ key }} 在第 {{ change + 1 }} 帧变化 · {{ undo ? '看变化后' : '看变化前' }}
          </button>
          <span v-else>{{ key }} 暂无连续的值变化记录</span>
        </div>
      </Transition>
    </template>
    <slot v-else name="preview"
      ><span class="caption preview" :title="preview">
        <template v-for="(v, i) in highlights" :key="v.k"
          >{{ i ? ' · ' : '' }}{{ v.k }}=<strong
            v-if="v.changed"
            :key="props.cursor + direction"
            class="delta delta__current"
            :data-direction="direction"
            :class="{ 'delta--reverse': backward }"
            >{{ v.v }}</strong
          ><template v-else>{{ v.v }}</template></template
        >
      </span></slot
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
.values button[aria-pressed='false'] {
  background: transparent;
  color: var(--text2);
}
@media (hover: hover) {
  .values button[aria-pressed='false']:hover {
    background: var(--primary-soft);
  }
}
.values button[aria-pressed='true'] {
  box-shadow: inset 0 0 0 1px var(--primary);
}
.values button > span {
  margin-left: 3px;
  font-family: 'JetBrains Mono', Menlo, Consolas, var(--font-sans);
  font-variant-numeric: tabular-nums;
}
.values button > .delta {
  color: var(--text2);
  border-radius: 4px;
}
/* 给两侧的个位数预留第二位，避免 9 → 10 时挤动同排变量。 */
.delta--counter {
  display: inline-block;
  min-width: 7ch;
  text-align: start;
}
.delta__current {
  color: var(--primary-deep);
  font-weight: 700;
}
.delta--reverse .delta__current,
.delta__current.delta--reverse {
  color: var(--studio-warm, #8c480b);
}
[data-theme='dark'] .delta--reverse .delta__current,
[data-theme='dark'] .delta__current.delta--reverse {
  color: var(--studio-warm, #ffc36f);
}
.values:not(.still) .delta {
  animation: accent var(--delta-duration) ease-out;
}
.values:not(.still) .delta.delta--reverse {
  animation-name: accent-reverse;
}
@keyframes accent {
  from {
    background-color: var(--primary-line);
  }
}
@keyframes accent-reverse {
  from {
    background-color: color-mix(in srgb, var(--warning) 20%, transparent);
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
  /* 表达式的栈值沿用标准内边距和等宽字体，保证读数及归约前后值可区分。 */
  .values--expression button > span {
    font-family: var(--font-mono);
  }
  .values:not(.values--expression) button[aria-pressed] {
    padding-inline: 6px;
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
