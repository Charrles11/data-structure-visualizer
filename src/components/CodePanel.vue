<script setup>
import { useStepTransition } from '@/composables/useStepTransition'
/**
 * 代码面板 —— 对齐图码：顶部语言 tab + 行号 + hljs 风格高亮
 * 实测样式：atom-one-light 配色（浅色）/ atom-one-dark（深色）
 * 当前行高亮用左侧色条 + 浅底，不整行反白，避免抢画布
 */
import { computed, ref, watch } from 'vue'
import { makeCodeListings } from '@/data/algo/code-listings'

const props = defineProps({
  lesson: { type: String, required: true },
  frames: { type: Array, default: () => [] },
  lines: { type: Array, default: () => [] },
  cursor: { type: Number, default: 0 },
  currentLine: { type: Number, default: -1 },
  visible: { type: Boolean, default: true },
})

const emit = defineEmits(['inspect', 'visit'])
const languageLabels = { c: 'C', cpp: 'C++' }
const selected = defineModel('language', { type: String, default: 'c' })
const body = ref(null)
const listings = computed(() => makeCodeListings(props.lesson, props.lines))
const languages = computed(() => Object.keys(listings.value))
const language = computed({
  get: () => (listings.value[selected.value] ? selected.value : languages.value[0]),
  set: (value) => {
    if (!listings.value[value]) return
    emit('inspect')
    selected.value = value
  },
})
const listing = computed(() => listings.value[language.value])

const KEYWORDS =
  /^(if|else|for|while|do|switch|case|default|break|continue|return|typedef|struct|void|int|char|float|double|long|short|bool|unsigned|const|static|sizeof|extern|using|namespace|nullptr|NULL|true|false|define|include)$/

const TYPES =
  /^(LinkList|LNode|SqList|SqStack|LiStack|SqQueue|LinkQueue|BiTree|BiTNode|BiThrTree|DNode|Graph|MGraph|ALGraph|ArcNode|VNode|AdjList|HuffmanTree|BTNode|RBTree|RBNode|Deque|Triple|TSMatrix|ElemType|MaxVertexNum|MAXSIZE|INF|EMPTY|RED|BLACK)$/

/** 极简分词：注释 > 字符串 > 数字 > 标识符，够用且不会误伤 */
function tokenize(line) {
  const out = []
  let i = 0
  const n = line.length

  while (i < n) {
    // 行注释
    if (line[i] === '/' && line[i + 1] === '/') {
      out.push({ t: line.slice(i), c: 'cm' })
      break
    }
    // 字符串
    if (line[i] === '"' || line[i] === "'") {
      const q = line[i]
      let j = i + 1
      while (j < n && line[j] !== q) {
        if (line[j] === '\\') j += 1
        j += 1
      }
      out.push({ t: line.slice(i, Math.min(j + 1, n)), c: 'st' })
      i = j + 1
      continue
    }
    // 数字
    if (/[0-9]/.test(line[i])) {
      let j = i
      while (j < n && /[0-9.]/.test(line[j])) j += 1
      out.push({ t: line.slice(i, j), c: 'nu' })
      i = j
      continue
    }
    // 标识符 / 关键字
    if (/[A-Za-z_]/.test(line[i])) {
      let j = i
      while (j < n && /[A-Za-z0-9_>]/.test(line[j])) j += 1
      const w = line.slice(i, j)
      const next = line[j]
      let c = ''
      if (KEYWORDS.test(w)) c = 'kw'
      else if (TYPES.test(w)) c = 'ty'
      else if (next === '(') c = 'fn'
      else if (/^[A-Z]/.test(w)) c = 'ty'
      out.push({ t: w, c })
      i = j
      continue
    }
    out.push({ t: line[i], c: '' })
    i += 1
  }
  return out
}

const executed = computed(() => {
  const hits = new Map()
  for (const { line } of props.frames) hits.set(line, (hits.get(line) ?? 0) + 1)
  return hits
})
function visit(row) {
  if (row.runnable) emit('visit', row.source)
}
defineExpose({
  lineOffset: computed(() => listing.value?.lineOffset ?? 0),
  focusLine() {
    revealCurrentLine()
    body.value?.querySelector('.cp__line.is-on')?.focus({ preventScroll: true })
  },
})
const rows = computed(() => {
  if (!listing.value) return []
  const { lines, lineOffset } = listing.value
  const highlighted = props.currentLine >= 0 ? props.currentLine + lineOffset : -1
  return lines.map((text, i) => ({
    i,
    source: i - lineOffset,
    runnable: executed.value.has(i - lineOffset) && i >= lineOffset,
    on: i === highlighted,
    tokens: tokenize(text),
  }))
})

let savedScrollTop = 0

function onBodyScroll() {
  if (props.visible && body.value) savedScrollTop = body.value.scrollTop
}

function revealCurrentLine() {
  if (!props.visible || !body.value) return
  const line = body.value.querySelector('.cp__line.is-on')
  if (!line) return
  const viewport = body.value.getBoundingClientRect()
  const active = line.getBoundingClientRect()
  if (active.top < viewport.top || active.bottom > viewport.top + body.value.clientHeight) {
    body.value.scrollTop += active.top - viewport.top - body.value.clientHeight / 3
  }
  savedScrollTop = body.value.scrollTop
}

watch(
  () => props.visible,
  (visible) => {
    if (visible && body.value && savedScrollTop > 0) {
      body.value.scrollTop = savedScrollTop
    }
  },
  { flush: 'post' },
)

watch(
  [() => props.cursor, () => props.currentLine, () => props.visible, listing],
  revealCurrentLine,
  { flush: 'post' },
)
// 手机从画布切到代码时，面板可能在更新后才获得实际高度。
watch(
  body,
  (element, _, onCleanup) => {
    if (!element) return
    const observer = new ResizeObserver(revealCurrentLine)
    observer.observe(element)
    onCleanup(() => observer.disconnect())
  },
  { flush: 'post' },
)
useStepTransition(
  () => [props.currentLine, props.visible, listing.value],
  ([line, visible, list], [from, shown, oldList], move) => {
    if (!visible || !shown || oldList !== list || from < 0 || from === line) return
    const indicator = body.value?.querySelector('.cp__indicator')
    if (!indicator) return
    const rowHeight = parseFloat(getComputedStyle(indicator.parentElement).lineHeight)
    const distance = (from - line) * rowHeight
    if (Math.abs(distance) <= body.value.clientHeight) move(indicator, 0, distance)
  },
)
</script>

<template>
  <div class="cp">
    <div class="cp__tabs">
      <select
        v-if="languages.length"
        @pointerdown="emit('inspect')"
        @keydown.enter="emit('inspect')"
        @keydown.space="emit('inspect')"
        v-model="language"
        class="cp__lang"
        aria-label="选择代码语言"
      >
        <option v-for="id in languages" :key="id" :value="id">{{ languageLabels[id] }}</option>
      </select>
      <small v-if="listing" class="cp__tip">教学片段</small>
      <slot />
      <span v-if="listing && currentLine >= 0" class="cp__location"
        >第 {{ currentLine + listing.lineOffset + 1 }} 行</span
      >
    </div>

    <div v-if="!listing" class="cp__placeholder" role="status">本课暂无教学片段。</div>
    <div v-else ref="body" class="cp__body" @scroll.passive="onBodyScroll">
      <div class="cp__gutter">
        <span
          v-for="r in rows"
          :key="r.i"
          class="cp__num"
          :class="{ 'is-on': r.on, 'has-step': r.runnable }"
          >{{ r.i + 1 }}</span
        >
      </div>
      <pre class="cp__code"><code><span
        v-for="(r, k) in rows"
        :key="r.i"
        :role="r.runnable ? 'button' : undefined" :tabindex="r.runnable ? 0 : undefined"
        :title="r.runnable ? '点击定位 · 共 '+executed.get(r.source)+' 帧' : undefined"
        @click="visit(r)" @keydown.enter.prevent="visit(r)" @keydown.space.stop.prevent="visit(r)"
        class="cp__line" :aria-current="r.on ? 'step' : undefined"
        :class="{ 'is-on': r.on }"
      ><span v-if="r.on" aria-hidden="true" class="cp__indicator"></span><span v-for="(tk, j) in r.tokens" :key="j" :class="tk.c ? `tk-${tk.c}` : ''">{{ tk.t }}</span>{{ k < rows.length - 1 ? '\n' : '' }}</span></code></pre>
    </div>
  </div>
</template>

<style scoped>
.cp {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--code-bg);
  border-left: 1px solid var(--border);
}

.cp__tabs {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 42px;
  padding: 0 10px;
  flex: none;
  border-bottom: 1px solid var(--border);
  background: var(--bg1);
}

@media (max-width: 380px) {
  .cp__tabs:has(button) .cp__tip {
    font-size: 10px;
    margin-inline: 1px;
  }
}
.cp__location {
  margin-inline-start: auto;
  color: var(--text2);
  font-size: 13px;
}
.cp__lang {
  min-width: 88px;
  min-height: 32px;
  padding-inline: 8px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg2);
  color: var(--text1);
  font: 500 13px var(--font-sans);
  cursor: pointer;
}

:global([data-theme='dark']) .cp__lang {
  color-scheme: dark;
}

.cp__lang:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

.cp__body {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.cp__gutter {
  display: flex;
  flex-direction: column;
  flex: none;
  padding: 10px 8px 10px 12px;
  text-align: right;
  user-select: none;
}

.cp__num {
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 21px;
  color: var(--text3);
  opacity: 0.55;
}

.cp__num.has-step {
  box-shadow: inset 3px 0 var(--primary);
}
.cp__num.is-on {
  color: var(--primary);
  opacity: 1;
  font-weight: 700;
}

.cp__code {
  flex: 1;
  margin: 0;
  padding: 10px 14px 10px 4px;
  overflow: visible;
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 21px;
  color: var(--code-text);
  tab-size: 4;
}

/* 避免浏览器为 code 另选字体，导致行框逐行偏离左侧行号。 */
.cp__code > code {
  font: inherit;
}

.cp__line {
  display: inline;
  position: relative;
  border-radius: 2px;
}

.cp__tip {
  color: var(--text2);
  margin-inline: 6px;
  font-size: 12px;
}
.cp__line[role='button'] {
  cursor: pointer;
}
.cp__line[role='button']:hover {
  background: var(--primary-soft);
  text-decoration: underline;
}
.cp__line.is-on {
  isolation: isolate;
  background: var(--code-selected-bg);
}
.cp__indicator {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: -1;
  border-radius: inherit;
  box-shadow: -3px 0 0 var(--code-selected-border);
}

.tk-cm {
  color: #a0a1a7;
  font-style: italic;
}

.tk-kw {
  color: #a626a4;
  font-weight: 600;
}

.tk-st {
  color: #50a14f;
}

.tk-nu {
  color: #986801;
}

.tk-fn {
  color: #4078f2;
}

.tk-ty {
  color: #c18401;
}

[data-theme='dark'] .tk-cm {
  color: #5c6370;
}

[data-theme='dark'] .tk-kw {
  color: #c678dd;
}

[data-theme='dark'] .tk-st {
  color: #98c379;
}

[data-theme='dark'] .tk-nu {
  color: #d19a66;
}

[data-theme='dark'] .tk-fn {
  color: #61afef;
}

[data-theme='dark'] .tk-ty {
  color: #e5c07b;
}

.cp__placeholder {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  padding: 30px 24px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text3);
}

@media (max-width: 380px) {
  .cp__lang {
    min-width: 68px;
  }
  .cp__tip {
    font-size: 11px;
    margin-inline: 4px;
  }
  .cp__location {
    font-size: 12px;
  }
}
</style>
