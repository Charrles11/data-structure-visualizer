<script setup>
/**
 * 代码面板 —— 对齐图码：顶部语言 tab + 行号 + hljs 风格高亮
 * 实测样式：atom-one-light 配色（浅色）/ atom-one-dark（深色）
 * 当前行高亮用左侧色条 + 浅底，不整行反白，避免抢画布
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { mountBit } from '@/composables/useBits'
import { bit } from '@/lib/bits'

const props = defineProps({
  lines: { type: Array, default: () => [] },
  currentLine: { type: Number, default: -1 },
})

const langs = [
  { id: 'c', label: 'C/C++' },
  { id: 'java', label: 'Java' },
  { id: 'python', label: 'Python' },
]
const lang = ref('c')

/* 语言切换用炸药库 glide-select（下拉有滑动过渡），比三个平铺 tab 更有质感。
 * 组件只认具体色值、不读 CSS 变量，深色下必须换一套，否则就是一块白板。 */
let langInst = null
let themeObs = null

const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark'

function langOptions() {
  const dark = isDark()
  return {
    options: langs.map((l) => ({ value: l.id, label: l.label })),
    placeholder: 'C/C++',
    showTags: false,
    value: 'c',
    size: 'sm',
    radius: 8,
    menuWidth: 132,
    accentColor: dark ? '#8b7dff' : '#5b4df0',
    surfaceColor: dark ? '#232432' : '#ffffff',
    highlightColor: dark ? 'rgba(139, 125, 255, 0.14)' : '#eef0ff',
    textColor: dark ? '#f0f0f7' : '#1b1d2e',
    popDuration: 160,
    glideDuration: 200,
    rememberPosition: true,
    ariaLabel: '选择代码语言',
    onChange: (v) => { lang.value = v },
  }
}

async function mountLang() {
  const el = document.querySelector('.cp__lang')
  if (!el) return
  try { langInst?.destroy?.() } catch (e) { /* noop */ }
  langInst = null
  el.innerHTML = ''
  langInst = await mountBit(el, bit('glide-select'), langOptions())
}

onMounted(async () => {
  await mountLang()
  themeObs = new MutationObserver(() => mountLang())
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
})

onBeforeUnmount(() => {
  try { themeObs?.disconnect?.() } catch (e) { /* noop */ }
  themeObs = null
  try { langInst?.destroy?.() } catch (e) { /* noop */ }
})

const KEYWORDS =
  /^(if|else|for|while|do|switch|case|default|break|continue|return|typedef|struct|void|int|char|float|double|long|short|bool|unsigned|const|static|sizeof|extern|NULL|true|false|define|include)$/

const TYPES = /^(LinkList|LNode|SqList|SqStack|LiStack|SqQueue|LinkQueue|BiTree|BiTNode|BiThrTree|DNode|Graph|MGraph|ALGraph|ArcNode|VNode|AdjList|HuffmanTree|BTNode|RBTree|RBNode|Deque|Triple|TSMatrix|ElemType|MaxVertexNum|MAXSIZE|INF|EMPTY|RED|BLACK)$/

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

const rows = computed(() =>
  props.lines.map((text, i) => ({
    i,
    on: i === props.currentLine,
    tokens: tokenize(text),
  }))
)

const isPlaceholder = computed(() => lang.value !== 'c')
</script>

<template>
  <div class="cp">
    <div class="cp__tabs">
      <span class="cp__lang" />
    </div>

    <div v-if="isPlaceholder" class="cp__placeholder">
      <p>本演示提供 C/C++ 版本完整代码。</p>
      <p>{{ langs.find((l) => l.id === lang)?.label }} 版本由数据组补齐，切换回 C/C++ 可看当前演示对应的行。</p>
    </div>

    <div v-else class="cp__body">
      <div class="cp__gutter">
        <span v-for="r in rows" :key="r.i" class="cp__num" :class="{ 'is-on': r.on }">{{ r.i + 1 }}</span>
      </div>
      <pre class="cp__code"><code><span
        v-for="(r, k) in rows"
        :key="r.i"
        class="cp__line"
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

.cp__lang {
  display: inline-flex;
  align-items: center;
  min-width: 104px;
  height: 28px;
  border-radius: 8px;
}

/* glide-select 的 DOM 是运行时插进来的，没有 scoped 的 data 属性，必须 :deep */
.cp__lang :deep(.glide-select__trigger) {
  border-color: var(--border);
  color: var(--text1);
  font-family: var(--font-sans);
  font-weight: 500;
}

.cp__lang :deep(.glide-select__trigger:hover) {
  border-color: var(--primary-line);
  color: var(--primary);
}

.cp__tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 42px;
  padding: 0 10px;
  font-size: 13px;
  color: var(--text1);
  opacity: 0.6;
  border-bottom: 2px solid transparent;
  transition: all 0.2s ease;
}

.cp__tab:hover {
  opacity: 1;
}

.cp__tab.is-on {
  opacity: 1;
  font-weight: 600;
  color: var(--primary);
  border-bottom-color: var(--primary);
}

.cp__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.55;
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

.cp__placeholder p {
  margin: 0;
}
</style>

@media (max-width: 900px) {
  .cp__code {
    font-size: 11.5px;
    line-height: 1.72;
  }

  .cp__head {
    padding: 6px 10px;
  }
}
