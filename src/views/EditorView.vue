<script setup>
/**
 * 自定义代码 → 动画
 * ------------------------------------------------------------
 * 左边写 JS，右边出动画：解释器（MIT，vivix 内核 + 本仓的「函数步入」补丁）
 * 逐语句吐出快照，这里翻译成画布认识的帧，复用工作台那套播放器。
 *
 * 只用浏览器本地执行，代码不外传；步数封顶 900 步，死循环会自己停。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Play,
  RotateCcw,
  ChevronDown,
  Terminal,
  Braces,
  CircleAlert,
  CheckCircle2,
  Keyboard,
  Eraser,
} from 'lucide-vue-next'
import VisualCanvas from '@/components/VisualCanvas.vue'
import PlayerControls from '@/components/PlayerControls.vue'
import { runCode, MAX_STEPS } from '@/lib/jstrace/adapt'
import { mountBit } from '@/composables/useBits'
import { bit } from '@/lib/bits'
import { samples, defaultSample } from '@/data/editorSamples'
import { usePlayerStore } from '@/stores/player'

const player = usePlayerStore()

const code = ref(defaultSample.code)
const sampleId = ref(defaultSample.id)
const errorText = ref('')
const errorHint = ref('')
const truncated = ref(false)
const dirty = ref(false)
const frameCount = ref(0)
const elapsed = ref(0)

const taEl = ref(null)
const preEl = ref(null)
const gutterEl = ref(null)

/* 窄屏关掉「高亮层 + 行号槽」这套：它是按「一行代码 = 一个 22px 行块」对齐的，
 * 手机必须软换行，一换行行号就跟内容错位。窄屏退回普通文本域，能读能改。 */
const narrow = ref(false)
let mq = null
const onMq = () => { narrow.value = Boolean(mq?.matches) }

const lines = computed(() => code.value.split('\n'))
const lineCount = computed(() => lines.value.length)
const curLine = computed(() => (player.frames.length ? player.currentLine : -1))
const logs = computed(() => player.frame?.output || [])
const hasArray = computed(() => Boolean(player.frame?.hasArray))
const stats = computed(() => {
  const v = player.frame?.vars || []
  return v
})

/* ---------------- 语法高亮（够用的极简分词，不引第三方） ---------------- */
const KW = new Set(
  'let const var function return if else for while do break continue new typeof instanceof in of class extends this null undefined true false try catch throw switch case default delete void'.split(
    ' '
  )
)
const BUILTIN = new Set(
  'Math console Array Object String Number Boolean JSON Map Set Promise parseInt parseFloat isNaN push pop shift unshift splice slice concat join reverse sort map filter reduce forEach indexOf includes length charCodeAt split'.split(
    ' '
  )
)

function tokenize(line) {
  const out = []
  const n = line.length
  let i = 0

  while (i < n) {
    const ch = line[i]

    if (ch === '/' && line[i + 1] === '/') {
      out.push({ t: line.slice(i), c: 'cm' })
      break
    }

    if (ch === '"' || ch === "'" || ch === '`') {
      const q = ch
      let j = i + 1
      while (j < n && line[j] !== q) {
        if (line[j] === '\\') j += 1
        j += 1
      }
      out.push({ t: line.slice(i, Math.min(j + 1, n)), c: 'st' })
      i = j + 1
      continue
    }

    if (/[0-9]/.test(ch)) {
      let j = i
      while (j < n && /[0-9._]/.test(line[j])) j += 1
      out.push({ t: line.slice(i, j), c: 'nu' })
      i = j
      continue
    }

    if (/[A-Za-z_$]/.test(ch)) {
      let j = i
      while (j < n && /[A-Za-z0-9_$]/.test(line[j])) j += 1
      const w = line.slice(i, j)
      let c = ''
      if (KW.has(w)) c = 'kw'
      else if (line[j] === '(') c = 'fn'
      else if (BUILTIN.has(w)) c = 'bi'
      out.push({ t: w, c })
      i = j
      continue
    }

    if (/[{}()[\];,.]/.test(ch)) {
      out.push({ t: ch, c: 'pu' })
      i += 1
      continue
    }

    out.push({ t: ch, c: '' })
    i += 1
  }
  return out
}

const rows = computed(() =>
  lines.value.map((text, i) => ({ i, text, tokens: tokenize(text), on: i === curLine.value }))
)

/* ---------------- 运行 ---------------- */
function run() {
  const t0 = performance.now()
  const res = runCode(code.value, { maxSteps: MAX_STEPS })
  elapsed.value = Math.round(performance.now() - t0)

  if (res.error) {
    errorText.value = res.friendly?.friendly || res.error
    errorHint.value = res.friendly?.hint || ''
    truncated.value = false
    player.loadFrames([], res.codeLines)
    frameCount.value = 0
    return
  }

  errorText.value = ''
  errorHint.value = ''
  truncated.value = Boolean(res.truncated)
  frameCount.value = res.frames.length
  dirty.value = false
  player.loadFrames(res.frames, res.codeLines)
  // 帧太多就别自动放：900 帧按 1× 要走十几分钟
  if (!res.truncated && res.frames.length <= 160) player.play()
}

function reset() {
  const s = samples.find((x) => x.id === sampleId.value) || defaultSample
  code.value = s.code
  nextTick(run)
}

function pickSample(e) {
  sampleId.value = e.target.value
  reset()
}

function clearCode() {
  code.value = ''
  errorText.value = ''
  player.loadFrames([], [''])
  frameCount.value = 0
}

/* Tab 补两个空格；⌘/Ctrl + Enter 直接跑 */
function onKey(e) {
  if (e.key === 'Tab') {
    e.preventDefault()
    const el = e.target
    const { selectionStart: s, selectionEnd: en } = el
    code.value = `${code.value.slice(0, s)}  ${code.value.slice(en)}`
    nextTick(() => {
      el.selectionStart = el.selectionEnd = s + 2
    })
    return
  }
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault()
    run()
  }
}

/* 全局快捷键：不在输入框里时接管方向键与空格 */
function onGlobalKey(e) {
  const tag = (e.target?.tagName || '').toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return
  if (e.key === 'ArrowRight') {
    player.stepForward()
    e.preventDefault()
  } else if (e.key === 'ArrowLeft') {
    player.stepBack()
    e.preventDefault()
  } else if (e.code === 'Space') {
    player.toggle()
    e.preventDefault()
  }
}

function syncScroll() {
  if (!taEl.value) return
  const { scrollTop, scrollLeft } = taEl.value
  if (preEl.value) {
    preEl.value.scrollTop = scrollTop
    preEl.value.scrollLeft = scrollLeft
  }
  if (gutterEl.value) gutterEl.value.style.transform = `translateY(${-scrollTop}px)`
}

watch(code, () => {
  if (player.frames.length) dirty.value = true
  nextTick(syncScroll)
})

let sparkInst = null

onMounted(async () => {
  window.addEventListener('keydown', onGlobalKey)
  mq = window.matchMedia('(max-width: 900px)')
  onMq()
  mq.addEventListener?.('change', onMq)
  nextTick(run)
  // 点击火花：跟首页同一套反馈，落点有回应
  sparkInst = await mountBit(document.body, bit('click-spark'), {
    sparkColor: '#5b4df0', sparkSize: 8, sparkRadius: 20, sparkCount: 6,
    sparkWidth: 1.5, duration: 400, shape: 'line', layer: 'front',
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKey)
  mq?.removeEventListener?.('change', onMq)
  mq = null
  try {
    sparkInst?.destroy?.()
  } catch (e) {
    /* 已卸载 */
  }
  sparkInst = null
  player.pause()
})
</script>

<template>
  <div class="ed">
    <!-- 顶部工具条 -->
    <header class="ed__bar">
      <div class="ed__title">
        <div>
          <h1>自定义代码转动画</h1>
          <p>写一段 JS，逐帧看数组怎么动 · 纯本地执行，代码不出浏览器</p>
        </div>
      </div>

      <div class="ed__actions">
        <div class="ed__picker">
          <select :value="sampleId" aria-label="选择示例" @change="pickSample">
            <option v-for="s in samples" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
          <ChevronDown :size="14" class="ed__picker-ico" />
        </div>

        <button class="ed__btn ed__btn--ghost" title="清空" @click="clearCode">
          <Eraser :size="15" />
          <span>清空</span>
        </button>

        <button class="ed__btn ed__btn--run" @click="run">
          <Play :size="15" fill="currentColor" />
          <span>运行</span>
          <em>{{ frameCount }} 帧</em>
        </button>
      </div>
    </header>

    <div class="ed__main">
      <!-- 左：编辑器 -->
      <section class="ed__pane ed__pane--code">
        <div class="ed__file">
          <span class="ed__dot" />
          <strong>main.js</strong>
          <span class="ed__file-meta">{{ lineCount }} 行 · {{ elapsed }} ms</span>
          <span v-if="dirty" class="ed__dirty">代码已改，重新运行</span>
        </div>

        <div class="ed__editor">
          <div v-if="!narrow" class="ed__gutter">
            <div ref="gutterEl" class="ed__gutter-inner">
              <span v-for="r in rows" :key="r.i" :class="{ 'is-on': r.on }">{{ r.i + 1 }}</span>
            </div>
          </div>

          <div class="ed__code">
            <pre v-if="!narrow" ref="preEl" class="ed__pre" aria-hidden="true"><code><span
              v-for="r in rows"
              :key="r.i"
              class="ed__row"
              :class="{ 'is-on': r.on }"
            ><span v-for="(tk, j) in r.tokens" :key="j" :class="tk.c ? `t-${tk.c}` : ''">{{ tk.t }}</span></span></code></pre>

            <textarea
              ref="taEl"
              v-model="code"
              class="ed__ta"
              :class="{ 'is-plain': narrow }"
              spellcheck="false"
              :wrap="narrow ? 'soft' : 'off'"
              aria-label="代码编辑器"
              @scroll="syncScroll"
              @keydown="onKey"
            />
          </div>
        </div>

        <div class="ed__foot" :class="{ 'is-error': errorText }">
          <template v-if="errorText">
            <CircleAlert :size="14" />
            <span class="ed__foot-msg">{{ errorText }}</span>
          </template>
          <template v-else-if="truncated">
            <CircleAlert :size="14" />
            <span class="ed__foot-msg">代码跑到 {{ MAX_STEPS }} 步上限，后面的就没画了</span>
          </template>
          <template v-else>
            <CheckCircle2 :size="14" />
            <span class="ed__foot-msg">
              支持 let/const、if/else、for/while、函数与递归 · 数组进画布，标量进变量条
            </span>
          </template>
          <span class="ed__foot-keys"><Keyboard :size="13" /> Ctrl / ⌘ + Enter</span>
        </div>
      </section>

      <!-- 右：动画（视图卡 + 信息卡，两块，不是四个薄片） -->
      <section class="ed__pane ed__pane--viz">
        <div class="ed__view">
        <div class="ed__canvas">
          <VisualCanvas :kind="'array'" :state="player.canvasState" :empty="!player.frames.length" />

          <p v-if="player.description" class="ed__desc">
            <span class="ed__desc-idx">{{ player.cursor + 1 }}</span>{{ player.description }}
          </p>

          <div v-if="!player.frames.length" class="ed__blank">
            <p>{{ errorText ? '代码没跑通，左边看报错' : '点「运行」生成动画' }}</p>
          </div>
          <div v-else-if="!hasArray" class="ed__noarr">
            这一帧里没有数组变量，下方「变量」条看标量变化
          </div>

          <!-- 播放条：组件是深色画布专用配色（白字/暗底），必须留在画布内 -->
          <PlayerControls v-if="player.frames.length" class="ed__player" />
        </div>
        </div>

        <div class="ed__info">
        <!-- 变量条：原来压在画布右上角，跟帧说明抢地方；改成横向一条 -->
        <aside v-if="stats.length" class="ed__vars">
          <span class="ed__vars-title">变量</span>
          <div class="ed__vars-list">
            <span v-for="v in stats" :key="v.k" class="ed__var">
              <b>{{ v.k }}</b>
              <em>{{ v.v }}</em>
            </span>
          </div>
        </aside>

        <div class="ed__console">
          <header>
            <Terminal :size="14" />
            <span>console 输出</span>
            <em>{{ logs.length }}</em>
          </header>
          <div class="ed__log">
            <div v-if="!logs.length" class="ed__log-empty">
              <span class="ed__log-kicker">console 还没有输出</span>
              <p>程序里加一行 <code>console.log(arr)</code>，每一帧的值会打印到这里。</p>
              <p class="ed__log-tip">当前共 {{ player.frames.length }} 帧 · {{ player.code.length }} 行代码</p>
            </div>
            <p v-for="(l, i) in logs" :key="i" class="ed__log-line">
              <span class="ed__log-i">{{ i + 1 }}</span>{{ l }}
            </p>
          </div>
        </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.ed {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg1);
  min-height: 0;
}

/* ---------------- 顶部工具条 ---------------- */
/* 页头是一条独立分带：顶栏 / 页头 / 主体，三段各有边界，
 * 不再让页面标题裸贴在品牌行下面（两层大标题垂直叠，压扁内容区） */
.ed__bar {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 10px 26px;
  border-bottom: 1px solid var(--border-soft);
  background: var(--bg1);
}

.ed__title {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.ed__title > div {
  display: flex;
  align-items: baseline;
  gap: 12px;
  min-width: 0;
}

.ed__badge {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 11px;
  color: var(--primary);
  background: var(--primary-soft);
}

.ed__title h1 {
  margin: 0;
  font-size: 16.5px;
  font-weight: 680;
  letter-spacing: 0.1px;
  color: var(--text1);
  white-space: nowrap;
}

.ed__title p {
  margin: 0;
  font-size: 12.5px;
  color: var(--text3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ed__actions {
  display: flex;
  align-items: center;
  gap: 9px;
  flex: none;
}

.ed__picker {
  position: relative;
  display: flex;
  align-items: center;
}

.ed__picker select {
  appearance: none;
  height: 34px;
  padding: 0 30px 0 13px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg2);
  color: var(--text1);
  font-size: 13px;
  font-family: inherit;
  cursor: pointer;
}

.ed__picker select:hover {
  border-color: var(--primary-line);
}

.ed__picker-ico {
  position: absolute;
  right: 10px;
  color: var(--text3);
  pointer-events: none;
}

.ed__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 500;
  transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.12s ease;
}

.ed__btn:active {
  transform: translateY(1px);
}

.ed__btn--ghost {
  border: 1px solid var(--border);
  background: var(--bg2);
  color: var(--text2);
}

.ed__btn--ghost:hover {
  border-color: var(--primary-line);
  color: var(--primary);
}

.ed__btn--run {
  background: var(--primary);
  color: #fff;
  box-shadow: 0 6px 16px rgba(var(--primary-rgb), 0.24);
}

.ed__btn--run:hover {
  background: var(--primary-deep);
}

.ed__btn--run em {
  font-style: normal;
  font-size: 11.5px;
  padding-left: 7px;
  margin-left: 2px;
  border-left: 1px solid rgba(255, 255, 255, 0.28);
  opacity: 0.82;
}

/* ---------------- 主体两栏 ---------------- */
.ed__main {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(320px, 0.84fr) minmax(420px, 1.16fr);
  gap: 14px;
  padding: 14px 26px 16px;
}

.ed__pane {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg2);
  border: 1px solid var(--border);
  border-radius: 18px;
  overflow: hidden;
}

/* ---------------- 编辑器 ---------------- */
.ed__file {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 14px;
  border-bottom: 1px solid var(--border-soft);
  font-size: 12.5px;
  color: var(--text2);
}

.ed__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--primary);
  box-shadow: 0 0 0 3px var(--primary-soft);
}

.ed__file strong {
  font-family: var(--font-mono);
  font-weight: 600;
  color: var(--text1);
}

.ed__file-meta {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--text3);
}

.ed__dirty {
  font-size: 11.5px;
  color: var(--warning);
}

.ed__editor {
  flex: 1;
  min-height: 0;
  display: flex;
  background: var(--code-bg);
}

.ed__gutter {
  flex: none;
  width: 44px;
  padding: 12px 0;
  overflow: hidden;
  border-right: 1px solid var(--border-soft);
  background: var(--code-bg);
}

.ed__gutter-inner {
  display: flex;
  flex-direction: column;
  transition: transform 0.05s linear;
}

.ed__gutter-inner span {
  height: 22px;
  line-height: 22px;
  padding-right: 10px;
  text-align: right;
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text3);
  opacity: 0.65;
}

.ed__gutter-inner span.is-on {
  color: var(--primary);
  opacity: 1;
  font-weight: 600;
}

.ed__code {
  position: relative;
  flex: 1;
  min-width: 0;
}

.ed__pre,
.ed__ta {
  position: absolute;
  inset: 0;
  margin: 0;
  padding: 12px 16px;
  border: 0;
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: 22px;
  tab-size: 2;
  white-space: pre;
}

.ed__pre {
  overflow: hidden;
  pointer-events: none;
  color: var(--code-text);
}

.ed__row {
  display: block;
  height: 22px;
  min-width: 100%;
}

.ed__row.is-on {
  background: rgba(var(--primary-rgb), 0.07);
  box-shadow: inset 2px 0 0 var(--primary);
}

.ed__ta {
  overflow: auto;
  background: transparent;
  color: transparent;
  caret-color: var(--primary);
  resize: none;
  outline: none;
  -webkit-text-fill-color: transparent;
}

.ed__ta::selection {
  background: rgba(var(--primary-rgb), 0.22);
}

/* 代码配色 */
.t-kw {
  color: var(--tok-kw);
}
.t-st {
  color: var(--tok-st);
}
.t-nu {
  color: var(--tok-nu);
}
.t-cm {
  color: var(--tok-cm);
  font-style: italic;
}
.t-fn {
  color: var(--tok-fn);
}
.t-bi {
  color: var(--tok-bi);
}
.t-pu {
  color: var(--tok-pu);
}

.ed__foot {
  flex: none;
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 34px;
  padding: 6px 14px;
  border-top: 1px solid var(--border-soft);
  background: var(--card-2);
  font-size: 11.5px;
  color: var(--text3);
}

.ed__foot.is-error {
  color: var(--error);
  background: rgba(var(--error-rgb), 0.06);
}

.ed__foot-msg {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ed__foot-keys {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  opacity: 0.8;
}

/* ---------------- 动画区 ---------------- */
/* 右栏不再是一整张卡切四刀：视图卡（画布+播放条）+ 信息卡（变量+输出） */
.ed__pane--viz {
  background: transparent;
  border: 0;
  border-radius: 0;
  gap: 12px;
  overflow: visible;
}

.ed__view {
  flex: none;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--bg2);
  overflow: hidden;
}

.ed__info {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--bg2);
  overflow: hidden;
}

/* 画布按 1000×540 定比例，不再铺满整栏高度。
 * 之前 flex:1 会把它拉到 700+ 高，6 个格子挤在中间，上下各空 200px */
.ed__canvas {
  position: relative;
  flex: none;
  aspect-ratio: 1000 / 540;
  max-height: 46vh;
  border-radius: 0;
  border-radius: 14px;
  overflow: hidden;
  background-color: var(--am-bg);
  background-image:
    radial-gradient(120% 90% at 50% 0%, rgba(91, 77, 240, 0.28), transparent 70%),
    linear-gradient(var(--am-grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--am-grid) 1px, transparent 1px);
  background-size: 100% 100%, 21px 21px, 21px 21px;
}

:root[data-theme='light'] .ed__canvas {
  background-image:
    radial-gradient(110% 80% at 50% 0%, rgba(91, 77, 240, 0.08), transparent 68%),
    linear-gradient(var(--am-grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--am-grid) 1px, transparent 1px);
  background-size: 100% 100%, 21px 21px, 21px 21px;
}

/* 变量条：画布下方一条横带，跟 console 同一种卡片语言 */
.ed__vars {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--border-soft);
  background: var(--card-2);
  overflow: hidden;
}

.ed__vars-title {
  flex: none;
  font-size: 11px;
  letter-spacing: 0.4px;
  color: var(--text3);
}

.ed__vars-list {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.ed__vars-list::-webkit-scrollbar {
  display: none;
}

.ed__var {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  flex: none;
  padding: 3px 9px;
  border-radius: var(--radius-pill);
  background: var(--tag1);
  font-family: var(--font-mono);
  font-size: 11.5px;
  line-height: 1;
}

.ed__var b {
  font-weight: 600;
  color: var(--text2);
}

.ed__var em {
  font-style: normal;
  color: var(--primary);
}

.ed__desc {
  position: absolute;
  left: 10px;
  right: 10px;
  top: 10px;
  z-index: 3;
  margin: 0;
  padding: 6px 10px;
  border-radius: 9px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--cv-ink);
  background: var(--cv-pl-bg);
  backdrop-filter: blur(6px);
}

.ed__desc-idx {
  display: inline-block;
  min-width: 15px;
  margin-right: 6px;
  padding: 0 4px;
  border-radius: 4px;
  background: var(--cv-fill-10);
  color: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 10.5px;
  text-align: center;
}

/* PlayerControls 自己是 absolute + height:50（工作台里贴画布底部用的），
 * 这里要它当普通横条，必须提高特异性压过去 */
.ed__pane--viz .ed__player {
  left: 6px;
  right: 6px;
  bottom: 6px;
  height: 46px;
  border-radius: 10px;
}

.ed__blank,
.ed__noarr {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 2;
  padding: 9px 16px;
  border-radius: 10px;
  font-size: 12.5px;
  color: var(--cv-ink-70);
  background: var(--cv-pl-bg);
  text-align: center;
}

.ed__noarr {
  top: auto;
  bottom: 72px;
  transform: translateX(-50%);
  font-size: 11.5px;
  color: var(--cv-ink-55);
  background: transparent;
}

/* 控制台 */
.ed__console {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.ed__console header {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  border-bottom: 1px solid var(--border-soft);
  font-size: 11.5px;
  color: var(--text3);
}

.ed__console header em {
  margin-left: auto;
  font-style: normal;
  font-size: 11px;
  padding: 0 6px;
  border-radius: 6px;
  background: var(--primary-soft);
  color: var(--primary);
}

.ed__log {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 7px 11px;
  font-family: var(--font-mono);
  font-size: 11.5px;
  line-height: 1.75;
  color: var(--code-text);
}

.ed__log-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 100%;
  padding: 4px 10px;
  text-align: center;
}

.ed__log-kicker {
  font-size: 11.5px;
  color: var(--text3);
  letter-spacing: 0.3px;
}

.ed__log-empty p {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--text3);
}

.ed__log-empty code {
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--tag1);
  color: var(--primary);
  font-family: var(--font-mono);
  font-size: 11px;
}

.ed__log-tip {
  font-family: var(--font-mono);
  opacity: 0.72;
  color: var(--text3);
  font-family: inherit;
}

.ed__log-line {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-all;
}

.ed__log-i {
  display: inline-block;
  min-width: 18px;
  margin-right: 6px;
  color: var(--text3);
  opacity: 0.7;
}

/* ---------------- 窄屏 ---------------- */
@media (max-width: 1080px) {
  .ed__main {
    grid-template-columns: minmax(300px, 46%) 1fr;
  }
}

@media (max-width: 900px) {
  .ed {
    height: auto;
    min-height: 0;
  }

  .ed__bar {
    flex-wrap: wrap;
    gap: 8px;
    padding: 9px 12px;
  }

  .ed__title h1 {
    font-size: 15px;
  }

  .ed__title p {
    display: none;
  }

  /* 工具条在手机上占满一行：示例下拉吃掉剩余宽度，两个按钮并排 */
  .ed__actions {
    width: 100%;
    gap: 7px;
  }

  .ed__picker {
    flex: 1;
    min-width: 0;
  }

  .ed__picker select {
    width: 100%;
    height: 36px;
  }

  .ed__btn {
    height: 36px;
    padding: 0 12px;
  }

  .ed__btn--run {
    flex: none;
  }

  .ed__main {
    grid-template-columns: 1fr;
    gap: 10px;
    padding: 10px 12px 16px;
  }

  .ed__pane--code {
    height: 330px;
    border-radius: 16px;
  }

  .ed__pane--viz {
    height: 470px;
    border-radius: 16px;
  }

  /* 390 宽下 13px 等宽字体一行只放 26 个字，冒泡示例会横着被切一半 */
  .ed__pre,
  .ed__ta {
    padding: 10px 12px;
    font-size: 12px;
    line-height: 21px;
  }

  .ed__ta.is-plain {
    color: var(--code-text);
    -webkit-text-fill-color: currentColor;
    white-space: pre-wrap;
    word-break: break-word;
    padding: 12px 14px;
  }

  .ed__gutter {
    width: 34px;
    padding: 10px 0;
  }

  .ed__gutter-inner span {
    height: 21px;
    line-height: 21px;
    padding-right: 7px;
    font-size: 10.5px;
  }

  .ed__row {
    height: 21px;
  }

  .ed__file {
    height: 36px;
    padding: 0 12px;
  }

  .ed__vars {
    display: none;
  }

  .ed__pane--viz .ed__player {
    left: 4px;
    right: 4px;
    bottom: 4px;
    height: 44px;
  }
}
</style>
