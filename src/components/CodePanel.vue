<script setup>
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
const languages = [
  { id: 'c', label: 'C' },
  { id: 'cpp', label: 'C++' },
  { id: 'java', label: 'Java' },
  { id: 'python', label: 'Python' },
]
const selected = ref('c')
const lastCodeLanguage = ref('c')
const selector = ref(null)
const body = ref(null)
const listings = computed(() => makeCodeListings(props.lesson, props.lines))
const language = computed({
  get: () =>
    selected.value === 'c' && !listings.value.c && listings.value.cpp ? 'cpp' : selected.value,
  set: (value) => {
    emit('inspect')
    selected.value = value
    if (listings.value[value]) lastCodeLanguage.value = value
  },
})
const listing = computed(() => listings.value[language.value])
const languageLabel = computed(() => languages.find(({ id }) => id === language.value).label)
const returnLanguage = computed(() =>
  listings.value[lastCodeLanguage.value] ? lastCodeLanguage.value : 'cpp',
)

function returnToCode() {
  language.value = returnLanguage.value
  selector.value?.focus()
}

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

const executed = computed(() => new Set(props.frames.map((frame) => frame.line)))
function visit(row) {
  if (row.runnable) emit('visit', row.source)
}
defineExpose({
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

function revealCurrentLine() {
  if (!props.visible || !body.value) return
  const line = body.value.querySelector('.cp__line.is-on')
  if (!line) return
  const viewport = body.value.getBoundingClientRect()
  const active = line.getBoundingClientRect()
  if (active.top < viewport.top || active.bottom > viewport.top + body.value.clientHeight) {
    body.value.scrollTop += active.top - viewport.top - body.value.clientHeight / 3
  }
}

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
</script>

<template>
  <div class="cp">
    <div class="cp__tabs">
      <select
        ref="selector"
        @pointerdown="emit('inspect')"
        @keydown.enter="emit('inspect')"
        @keydown.space="emit('inspect')"
        v-model="language"
        class="cp__lang"
        aria-label="选择代码语言"
      >
        <option
          v-for="item in languages"
          :key="item.id"
          :value="item.id"
          :disabled="item.id === 'c' && !listings.c"
        >
          {{ item.id === 'c' && !listings.c ? 'C（暂无）' : item.label }}
        </option>
      </select>
      <small v-if="listing" class="cp__tip">点行跳至下次执行</small>
      <span v-if="listing && currentLine >= 0" class="cp__location"
        >第 {{ currentLine + listing.lineOffset + 1 }} 行</span
      >
    </div>

    <div v-if="!listing" class="cp__placeholder">
      <p role="status">当前演示暂无 {{ languageLabel }} 代码。</p>
      <button
        v-if="listings[returnLanguage]"
        type="button"
        class="btn btn--ghost"
        @click="returnToCode"
      >
        返回 {{ returnLanguage === 'c' ? 'C' : 'C++' }} 代码
      </button>
    </div>

    <div v-else ref="body" class="cp__body">
      <div class="cp__gutter">
        <span v-for="r in rows" :key="r.i" class="cp__num" :class="{ 'is-on': r.on }">{{
          r.i + 1
        }}</span>
      </div>
      <pre class="cp__code"><code><span
        v-for="(r, k) in rows"
        :key="r.i"
        :role="r.runnable ? 'button' : undefined" :tabindex="r.runnable ? 0 : undefined"
        :title="r.runnable ? '跳至该行下次执行，末次后回到首次' : undefined"
        @click="visit(r)" @keydown.enter.prevent="visit(r)" @keydown.space.stop.prevent="visit(r)"
        class="cp__line" :aria-current="r.on ? 'step' : undefined"
        :class="{ 'is-on': r.on }"
      ><span v-for="(tk, j) in r.tokens" :key="j" :class="tk.c ? `tk-${tk.c}` : ''">{{ tk.t }}</span>{{ k < rows.length - 1 ? '\n' : '' }}</span></code></pre>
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
  background: var(--code-selected-bg);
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

.cp__placeholder .btn {
  align-self: flex-start;
}

.cp__placeholder p {
  margin: 0;
}
</style>

@media (max-width: 900px) { .cp__code { font-size: 11.5px; line-height: 1.72; } .cp__head { padding:
6px 10px; } }
