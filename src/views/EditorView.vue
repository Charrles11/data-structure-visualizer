<script setup>
/**
 * 自定义代码 → 动画
 * ------------------------------------------------------------
 * 左边写 JS，右边出动画：解释器（MIT，vivix 内核 + 本仓的「函数步入」补丁）
 * 逐语句吐出快照，这里翻译成画布认识的帧，复用工作台那套播放器。
 *
 * 只用浏览器本地执行，代码不外传；步数封顶 900 步，死循环会自己停。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import {
  Play,
  ChevronDown,
  Terminal,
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
import { DRAFT_KEY, LAST_SUCCESS_KEY, MAX_SOURCE_LENGTH, isSampleSource, loadEditorSource, saveEditorSource } from '@/editor/editorDraft'

const player = usePlayerStore()

const loadedDraft = loadEditorSource(DRAFT_KEY)
const loadedSuccess = loadEditorSource(LAST_SUCCESS_KEY)
const code = ref(loadedDraft.record?.code ?? defaultSample.code)
const sampleId = ref(loadedDraft.record?.sampleId ?? defaultSample.id)
const lastSuccess = ref(loadedSuccess.record ?? null)
const draftStatus = ref(loadedDraft.status)
const successStatus = ref(loadedSuccess.status === 'ok' ? 'saved' : loadedSuccess.status)
const lastRunCode = ref(null)
const result = shallowRef(null)
const dirty = computed(() => code.value !== (lastRunCode.value ?? ''))
const issue = computed(() => dirty.value ? null : result.value?.diagnostic)
const truncated = computed(() => !dirty.value && Boolean(result.value?.truncated))
const canRestore = computed(() => lastSuccess.value && code.value !== lastSuccess.value.code)
const frameCount = computed(() => player.total)
const elapsed = ref(0)
const pickerValue = computed(() =>
  samples.some((sample) => sample.id === sampleId.value && sample.code === code.value) ? sampleId.value : ''
)

const taEl = ref(null)
const preEl = ref(null)
const gutterEl = ref(null)
const confirmEl = ref(null)
const replacement = ref(null)
let resizeObserver = null
let draftTimer = null

const narrow = ref(false)
const pane = ref('code')
let mq = null
const onMq = () => { narrow.value = Boolean(mq?.matches) }

const lines = computed(() => code.value.split('\n'))
const lineCount = computed(() => lines.value.length)
const curLine = computed(() => (!dirty.value && frameCount.value ? player.currentLine : -1))
const logs = computed(() => player.frame?.output || [])
const hasArray = computed(() => Boolean(player.frame?.hasArray))
const stats = computed(() => player.frame?.vars || [])
const storageMessage = computed(() => {
  if (code.value.length > MAX_SOURCE_LENGTH) {
    return '草稿超过 32,768 字符，当前内容未保存。请复制备份后再离开。'
  }
  if (draftStatus.value === 'unavailable' || successStatus.value === 'unavailable') {
    return '浏览器存储不可用或已满。请复制需要保留的代码。'
  }
  if (successStatus.value === 'too-large') {
    return '上次成功运行的代码超过保存上限，关闭页面后可能无法恢复。'
  }
  return draftStatus.value === 'invalid' ? '本地草稿无法读取，已打开默认示例。' : ''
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

const tokenLines = computed(() => narrow.value ? [] : lines.value.map(tokenize))

function flushDraft() {
  if (draftTimer === null) return
  clearTimeout(draftTimer)
  draftTimer = null
  draftStatus.value = saveEditorSource(DRAFT_KEY, { code: code.value, sampleId: sampleId.value })
}

function setPane(next) {
  if (pane.value === 'viz' && next === 'code') player.pause()
  pane.value = next
}

function rememberSuccess(source) {
  if (lastSuccess.value?.code !== source.code ||
      lastSuccess.value?.sampleId !== source.sampleId || successStatus.value !== 'saved') {
    lastSuccess.value = source
    successStatus.value = saveEditorSource(LAST_SUCCESS_KEY, source)
  }
}

/* ---------------- 运行 ---------------- */
function run({ openPreview = true, autoPlay = true, remember = true } = {}) {
  // 解析、生成轨迹之前就取消上一轮播放，成功、失败、超限都从同一入口走。
  player.pause()
  const source = { code: code.value, sampleId: sampleId.value }
  const start = performance.now()
  const next = runCode(source.code)
  elapsed.value = Math.round(performance.now() - start)
  lastRunCode.value = source.code
  result.value = next
  player.loadFrames(next.frames, next.codeLines)

  if (next.error || next.truncated) {
    if (next.diagnostic?.kind === 'runtime' && next.frames.length) player.seek(next.frames.length - 1)
    if (narrow.value) setPane('code')
    nextTick(revealErrorLine)
    return
  }
  if (remember) rememberSuccess(source)
  if (narrow.value && openPreview) setPane('viz')
  if (autoPlay && next.frames.length > 1 && next.frames.length <= 160) player.play()
}

function replaceCode(action) {
  if (action.sample) {
    sampleId.value = action.sample.id
    code.value = action.sample.code
    run({ openPreview: false, autoPlay: !narrow.value })
  } else {
    code.value = ''
    result.value = null
    lastRunCode.value = null
    elapsed.value = 0
    player.loadFrames([], [''])
  }
  if (narrow.value) setPane('code')
}

function requestReplacement(action) {
  if (!isSampleSource(code.value)) {
    replacement.value = action
    confirmEl.value.showModal()
  } else {
    replaceCode(action)
  }
}

function confirmReplacement() {
  const action = replacement.value
  confirmEl.value.close()
  if (action) replaceCode(action)
}

function pickSample(e) {
  const sample = samples.find((item) => item.id === e.target.value)
  // 在用户确认前，下拉框和草稿仍显示原来的内容。
  e.target.value = pickerValue.value
  if (sample) requestReplacement({ sample })
}

function clearCode() {
  if (code.value !== '') requestReplacement({ sample: null })
}

function restoreSuccess() {
  if (!lastSuccess.value) return
  sampleId.value = lastSuccess.value.sampleId
  code.value = lastSuccess.value.code
  if (narrow.value) setPane('code')
}

/* Tab 补两个空格；⌘/Ctrl + Enter 直接跑 */
let tabEscapes = false
function onKey(e) {
  if (e.key === 'Escape') {
    tabEscapes = true
    return
  }
  const indent = e.key === 'Tab' && !e.shiftKey && !tabEscapes
  tabEscapes = false
  if (indent) {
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
  if (confirmEl.value?.open || e.target?.closest?.('input, textarea, select, button, a, summary')) return
  if (narrow.value && pane.value === 'code') return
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
  const { scrollTop, scrollLeft, clientWidth } = taEl.value
  if (preEl.value) {
    preEl.value.style.width = `${clientWidth}px`
    preEl.value.scrollTop = scrollTop
    preEl.value.scrollLeft = scrollLeft
  }
  if (gutterEl.value) gutterEl.value.style.transform = `translateY(${-scrollTop}px)`
}

function revealErrorLine(focus = false) {
  const line = issue.value?.line
  const editor = taEl.value
  if (!line || !editor) return
  if (focus) {
    editor.focus({ preventScroll: true })
    const preceding = lines.value.slice(0, line - 1).reduce((len, text) => len + text.length + 1, 0)
    const position = preceding + (issue.value.column ?? 1) - 1
    editor.setSelectionRange(position, position)
  }
  syncScroll()
  const row = preEl.value?.querySelector('.ed__row.is-error')
  if (!row) return
  const y = row.getBoundingClientRect().top - editor.getBoundingClientRect().top
  if (y < 0 || y + row.offsetHeight > editor.clientHeight) {
    editor.scrollTop += y - Math.max(0, (editor.clientHeight - row.offsetHeight) / 2)
    syncScroll()
  }
}

watch([code, sampleId], () => {
  clearTimeout(draftTimer)
  draftTimer = setTimeout(flushDraft, 350)
}, { flush: 'sync' })
watch(code, () => player.pause(), { flush: 'sync' })
watch([code, narrow, pane], syncScroll, { flush: 'post' })

let sparkInst = null

onMounted(async () => {
  window.addEventListener('keydown', onGlobalKey)
  window.addEventListener('pagehide', flushDraft)
  mq = window.matchMedia('(max-width: 900px)')
  onMq()
  mq.addEventListener?.('change', onMq)
  resizeObserver = new ResizeObserver(syncScroll)
  if (taEl.value) resizeObserver.observe(taEl.value)
  if (loadedDraft.status === 'ok') player.loadFrames([], lines.value)
  else run({ openPreview: false, autoPlay: !narrow.value, remember: !lastSuccess.value })
  // 点击火花：跟首页同一套反馈，落点有回应
  sparkInst = await mountBit(document.body, bit('click-spark'), {
    sparkColor: '#5b4df0', sparkSize: 8, sparkRadius: 20, sparkCount: 6,
    sparkWidth: 1.5, duration: 400, shape: 'line', layer: 'front',
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKey)
  window.removeEventListener('pagehide', flushDraft)
  flushDraft()
  resizeObserver?.disconnect()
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
          <select :value="pickerValue" aria-label="选择示例" @change="pickSample">
            <option value="" disabled>自定义代码</option>
            <option v-for="s in samples" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
          <ChevronDown :size="14" class="ed__picker-ico" />
        </div>

        <button class="ed__btn ed__btn--ghost" title="清空" @click="clearCode">
          <Eraser :size="15" />
          <span>清空</span>
        </button>

        <button class="ed__btn ed__btn--run" @click="run()">
          <Play :size="15" fill="currentColor" />
          <span>运行</span>
          <em>{{ frameCount }} 帧</em>
        </button>
      </div>
    </header>

    <p v-if="storageMessage" class="ed__storage" role="status">{{ storageMessage }}</p>

    <div v-if="narrow" class="ed__tabs" role="group" aria-label="编辑器视图">
      <button type="button" aria-controls="editor-code" :aria-pressed="pane === 'code'" @click="setPane('code')">编辑</button>
      <button type="button" aria-controls="editor-viz" :aria-pressed="pane === 'viz'" @click="setPane('viz')">演示</button>
    </div>

    <div class="ed__main">
      <!-- 左：编辑器 -->
      <section v-show="!narrow || pane === 'code'" id="editor-code" class="ed__pane ed__pane--code" :class="{ 'has-feedback': issue || truncated }">
        <div class="ed__file">
          <span class="ed__dot" />
          <strong>main.js</strong>
          <span class="ed__file-meta">{{ lineCount }} 行 · {{ elapsed }} ms</span>
          <span v-if="dirty" class="ed__dirty">待运行</span>
        </div>

        <div class="ed__editor">
          <div v-if="!narrow" class="ed__gutter" aria-hidden="true">
            <div ref="gutterEl" class="ed__gutter-inner">
              <span v-for="(_, i) in lines" :key="i" :class="{ 'is-on': i === curLine, 'is-error': i + 1 === issue?.line }">{{ i + 1 }}</span>
            </div>
          </div>

          <div class="ed__code">
            <pre ref="preEl" class="ed__pre" :class="{ 'is-wrapped': narrow }" aria-hidden="true"><code><span
              v-for="(line, i) in lines"
              :key="i"
              class="ed__row"
              :class="{ 'is-on': i === curLine, 'is-error': i + 1 === issue?.line }"
            ><template v-if="narrow">{{ line }}</template><span v-for="(tk, j) in tokenLines[i]" :key="j" :class="tk.c ? `t-${tk.c}` : ''">{{ tk.t }}</span></span></code></pre>

            <textarea
              ref="taEl"
              v-model="code"
              class="ed__ta"
              :class="{ 'is-wrapped': narrow }"
              spellcheck="false"
              :wrap="narrow ? 'soft' : 'off'"
              aria-label="代码编辑器"
              :aria-invalid="issue?.line ? 'true' : undefined"
              :aria-describedby="issue || truncated ? 'editor-feedback' : undefined"
              title="按 Escape 再按 Tab 可离开编辑区"
              @scroll="syncScroll"
              @keydown="onKey"
            />
          </div>
        </div>

        <div v-if="issue || truncated" id="editor-feedback" class="ed__feedback" :class="{ 'is-error': issue }">
          <div class="ed__feedback-main" role="status">
            <CircleAlert :size="16" aria-hidden="true" />
            <div>
              <strong v-if="issue" class="ed__feedback-title">
                {{ issue.message }}<template v-if="issue.line"> · 第 {{ issue.line }} 行<template v-if="issue.column">第 {{ issue.column }} 列</template></template>
              </strong>
              <strong v-else class="ed__feedback-title">已在第 {{ MAX_STEPS }} 步停止</strong>
              <p>{{ issue?.hint || '检查循环条件和变量更新是否能让循环结束，或减少输入规模。已生成的帧仍可单步查看。' }}</p>
              <p v-if="issue?.kind === 'runtime' && frameCount" class="ed__feedback-secondary">已保留出错前的 {{ frameCount }} 帧，可在演示中回看。</p>
            </div>
          </div>
          <div v-if="issue?.line || (issue && issue.kind !== 'empty')" class="ed__feedback-actions">
            <button v-if="issue?.line" type="button" class="ed__link" @click="revealErrorLine(true)">定位到第 {{ issue.line }} 行</button>
            <details v-if="issue && issue.kind !== 'empty'" class="ed__details">
              <summary>报错详情</summary>
              <code>{{ result.error }}</code>
            </details>
          </div>
        </div>
        <div v-else class="ed__foot">
          <CheckCircle2 :size="14" aria-hidden="true" />
          <span class="ed__foot-msg">支持 let/const、if/else、for/while、函数与递归</span>
          <span class="ed__foot-keys"><Keyboard :size="13" aria-hidden="true" /> Ctrl / ⌘ + Enter</span>
        </div>
        <div v-if="canRestore" class="ed__recovery">
          <button type="button" class="ed__link" @click="restoreSuccess">回到上次能运行的代码</button>
        </div>
      </section>

      <!-- 右：动画（视图卡 + 信息卡，两块，不是四个薄片） -->
      <section v-show="!narrow || pane === 'viz'" id="editor-viz" class="ed__pane ed__pane--viz">
        <p v-if="narrow && dirty && frameCount" class="ed__viz-notice">当前演示对应上次运行。编辑区内容已改，请重新运行。</p>
        <div class="ed__view">
        <div class="ed__canvas">
          <VisualCanvas v-if="hasArray" kind="array" :state="player.canvasState" />

          <p v-if="player.description" class="ed__desc">
            <span class="ed__desc-idx">{{ player.cursor + 1 }}</span>{{ player.description }}
          </p>

          <div v-if="!player.frames.length" class="ed__blank">
            <p>{{ issue ? '代码未能运行，请查看编辑区提示' : '点「运行」生成动画' }}</p>
          </div>
          <div v-else-if="!hasArray" class="ed__noarr">
            {{ stats.length ? '当前帧没有数组，可查看下方变量。' : '当前帧没有可显示的数组。' }}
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

    <dialog ref="confirmEl" class="ed__confirm" aria-labelledby="editor-confirm-title" aria-describedby="editor-confirm-description" @close="!confirmEl.open && (replacement = null)">
      <h2 id="editor-confirm-title">{{ replacement?.sample ? `切换到「${replacement.sample.name}」？` : '清空当前代码？' }}</h2>
      <p id="editor-confirm-description">{{ code ? '继续操作会替换当前写好的自定义代码。' : '继续操作会用示例替换当前空白草稿。' }}</p>
      <div class="ed__confirm-actions">
        <button type="button" autofocus class="ed__btn ed__btn--ghost" @click="confirmEl.close()">保留草稿</button>
        <button type="button" class="ed__btn ed__btn--run" @click="confirmReplacement">{{ replacement?.sample ? '切换示例' : '清空代码' }}</button>
      </div>
    </dialog>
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

.ed__gutter-inner span.is-error {
  color: var(--error);
  font-weight: 700;
  opacity: 1;
  background: rgba(var(--error-rgb), 0.16);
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
  right: auto;
  width: 100%;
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

.ed__row.is-error {
  background: rgba(var(--error-rgb), 0.17);
  box-shadow: inset 3px 0 0 var(--error);
}

.ed__ta {
  width: 100%;
  height: 100%;
  overflow: auto;
  background: transparent;
  color: transparent;
  caret-color: var(--primary);
  resize: none;
  outline: none;
  -webkit-text-fill-color: transparent;
}

.ed__ta:focus-visible {
  box-shadow: inset 0 0 0 1px var(--primary-line);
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

.ed__feedback {
  flex: none;
  max-height: 44%;
  overflow: auto;
  padding: 9px 14px;
  border-top: 1px solid var(--border-soft);
  background: var(--card-2);
  color: var(--warning);
  font-size: 12px;
  line-height: 1.55;
}

.ed__feedback.is-error {
  color: var(--error);
  background: rgba(var(--error-rgb), 0.06);
}

.ed__feedback-main {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.ed__feedback-main > svg {
  flex: none;
  margin-top: 2px;
}

.ed__feedback-title {
  color: var(--text1);
  font-size: 13px;
}

.ed__feedback p {
  margin: 2px 0 0;
  color: var(--text2);
}

.ed__feedback p.ed__feedback-secondary {
  color: var(--text3);
}

.ed__feedback-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 0 14px;
  margin-left: 24px;
}

.ed__link,
.ed__details summary {
  min-height: 28px;
  padding: 4px 0;
  color: var(--primary);
  font-size: 12px;
  text-align: left;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}

.ed__details {
  min-width: 0;
  max-width: 100%;
}

.ed__details[open] {
  flex-basis: 100%;
}

.ed__details code {
  display: block;
  color: var(--text2);
  overflow-wrap: anywhere;
}

.ed__recovery {
  flex: none;
  padding: 0 14px 4px;
  border-top: 1px solid var(--border-soft);
  background: var(--bg2);
}

.ed__storage,
.ed__viz-notice {
  margin: 0;
  padding: 7px 14px;
  background: var(--card-2);
  color: var(--text2);
  font-size: 12px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.ed__storage {
  border-bottom: 1px solid var(--border-soft);
}

.ed__confirm {
  width: min(360px, calc(100% - 32px));
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--bg2);
  color: var(--text1);
  box-shadow: var(--shadow-lg);
}

.ed__confirm::backdrop {
  background: rgba(0, 0, 0, 0.54);
}

.ed__confirm h2 {
  margin: 0;
  font-size: 16px;
}

.ed__confirm p {
  margin: 6px 0 14px;
  color: var(--text2);
  font-size: 13px;
}

.ed__confirm-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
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
  width: max-content;
  max-width: calc(100% - 32px);
  padding: 9px 16px;
  border-radius: 10px;
  font-size: 12.5px;
  color: var(--cv-ink-70);
  background: var(--cv-pl-bg);
  text-align: center;
}

.ed__blank p {
  margin: 0;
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

  .ed__tabs {
    display: flex;
    gap: 4px;
    margin: 10px 12px 0;
    padding: 3px;
    border: 1px solid var(--border-soft);
    border-radius: 12px;
    background: var(--bg2);
  }

  .ed__tabs button {
    flex: 1;
    min-height: 36px;
    border-radius: 8px;
    color: var(--text2);
    font-size: 13px;
  }

  .ed__tabs button[aria-pressed='true'] {
    background: var(--primary-soft);
    color: var(--primary);
    font-weight: 650;
  }

  .ed__main {
    grid-template-columns: 1fr;
    gap: 10px;
    padding: 10px 12px 16px;
  }

  .ed__pane--code {
    border-radius: 16px;
  }

  .ed__pane--viz {
    min-height: 350px;
    border-radius: 16px;
  }

  .ed__editor {
    flex: none;
    height: clamp(180px, 31svh, 330px);
  }

  .ed__pane--code.has-feedback .ed__editor {
    height: clamp(145px, 23svh, 240px);
  }

  .ed__pre,
  .ed__ta {
    padding: 10px 12px;
    font-size: 13px;
    line-height: 21px;
  }

  .ed__pre.is-wrapped,
  .ed__ta.is-wrapped {
    white-space: pre-wrap;
    overflow-wrap: break-word;
  }

  .ed__row {
    height: auto;
    min-height: 21px;
  }

  .ed__file {
    height: 36px;
    padding: 0 12px;
  }

  .ed__foot-keys {
    display: none;
  }

  .ed__feedback {
    max-height: none;
  }

  .ed__feedback-actions button,
  .ed__details summary,
  .ed__recovery button {
    min-height: 36px;
  }

  .ed__pane--viz .ed__player {
    left: 4px;
    right: 4px;
    bottom: 4px;
    height: 44px;
  }
}
</style>
