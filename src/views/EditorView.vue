<script setup>
/**
 * 自定义代码 → 动画
 * ------------------------------------------------------------
 * 左边写 JS，右边出动画：解释器（MIT，vivix 内核 + 本仓的「函数步入」补丁）
 * 逐语句吐出快照，这里翻译成画布认识的帧，复用工作台那套播放器。
 *
 * 只用浏览器本地执行，代码不外传；步数封顶 900 步，死循环会自己停。
 */
import { appStorage, browserStorage } from '../lib/appStorage.js'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Play, ChevronDown, Terminal, CircleAlert, Eraser } from 'lucide-vue-next'
import VisualCanvas from '@/components/VisualCanvas.vue'
import FrameVariables from '@/components/FrameVariables.vue'
import WorkbenchSplit from '@/components/WorkbenchSplit.vue'
import { nextMatch } from '@/workbench/inspection'
import { loadTrackProgress, trackProgressKey } from '@/progress/trackProgress'
import { readBubblePosition } from '@/workbench/bubblePosition'
import PlayerControls from '@/components/PlayerControls.vue'
import { runCode, MAX_STEPS } from '@/lib/jstrace/adapt'
import { samples, defaultSample } from '@/data/editorSamples'
import { useFramePreview } from '@/composables/useFramePreview'
import { usePlayerStore } from '@/stores/player'
import { useRouter } from 'vue-router'
import { useUiStore } from '@/stores/ui'
import {
  DRAFT_KEY,
  LAST_SUCCESS_KEY,
  MAX_SOURCE_LENGTH,
  isSampleSource,
  loadEditorSource,
  saveEditorSource,
} from '@/editor/editorDraft'

const player = usePlayerStore()
const { previewIndex, displayCursor, displayFrame, previewing } = useFramePreview(player)
const ui = useUiStore()
const router = useRouter()
const source = window.history.state?.lessonSource
const lesson =
  typeof source === 'string' && source.startsWith('/algorithms/') ? router.resolve(source) : null
// 带定位参数的来源按链接进入，不能展示该课程上次普通学习的帧号。
const ordinarySource =
  lesson && !['step', 'input', 'review', 'practice'].some((key) => Object.hasOwn(lesson.query, key))
// 引导课按最新有效存档返回，基础课按本页断点返回。编辑器只读取帧号。
const lomuto = ordinarySource && lesson.params.slug === 'quick-sort-lomuto'
const savedCursor = ref(null)
if (lomuto) {
  const slug = lesson.params.slug
  function refreshCursor() {
    savedCursor.value = loadTrackProgress(slug)?.cursor ?? null
  }
  function syncStorage({ storageArea, key }) {
    if (storageArea === browserStorage() && (key === null || key === trackProgressKey(slug)))
      refreshCursor()
  }
  onMounted(() => {
    refreshCursor()
    window.addEventListener('storage', syncStorage)
    window.addEventListener('pageshow', refreshCursor)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('storage', syncStorage)
    window.removeEventListener('pageshow', refreshCursor)
  })
}
const returnCursor = computed(() => {
  if (!ordinarySource) return null
  return lomuto ? savedCursor.value : ui.lessonPositions[lesson.params.slug]?.cursor
})
// 刷新编辑器会重建 Pinia。只有当前入口的基础课断点能回填，不能复活已清空的记录。
if (
  ordinarySource &&
  lesson.path === '/algorithms/sort/bubble-sort' &&
  returnCursor.value == null
) {
  const back = readBubblePosition(window.history.state?.bubbleReturn, ui.lessonReset)
  if (back) ui.lessonPositions[lesson.params.slug] = back
}
const loadedDraft = loadEditorSource(DRAFT_KEY, appStorage)
const loadedSuccess = loadEditorSource(LAST_SUCCESS_KEY, appStorage)
const code = ref(loadedDraft.record?.code ?? defaultSample.code)
const sampleId = ref(loadedDraft.record?.sampleId ?? defaultSample.id)
const lastSuccess = ref(loadedSuccess.record ?? null)
const draftStatus = ref(loadedDraft.status)
const successStatus = ref(loadedSuccess.status === 'ok' ? 'saved' : loadedSuccess.status)
const canRestoreSuccess = computed(() => lastSuccess.value && code.value !== lastSuccess.value.code)
const storageMessage = computed(() => {
  if (code.value.length > MAX_SOURCE_LENGTH)
    return '草稿超过 32,768 字符，当前内容未保存。请复制备份。'
  if (draftStatus.value === 'unavailable' || successStatus.value === 'unavailable') {
    return '浏览器存储不可用或已满。请复制需要保留的代码。'
  }
  if (successStatus.value === 'too-large')
    return '上次成功运行的代码超过保存上限，关闭页面后无法恢复本次成功记录。'
  return draftStatus.value === 'invalid' ? '本地草稿无法读取，已打开默认示例。' : ''
})
let draftTimer = null
const selectedSample = computed(
  () =>
    samples.find((sample) => sample.id === sampleId.value && sample.code === code.value)?.id ?? '',
)
const undoDraft = ref(null)
const diagnostic = ref(null)
const diagnosticHeading = ref(null)
const confirmDialog = ref(null)
const supportDialog = ref(null)
const pendingReplacement = ref(null)
const renderedCode = ref(null)
const dirty = computed(() => renderedCode.value !== null && code.value !== renderedCode.value)
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
const systemReducedMotion = ref(motionQuery.matches)
const reducedMotion = computed(() => systemReducedMotion.value || ui.reduceMotion)
const updateMotion = (event) => {
  systemReducedMotion.value = event.matches
}

const taEl = ref(null)
const preEl = ref(null)
const gutterEl = ref(null)

/* 窄屏关掉「高亮层 + 行号槽」这套：它是按「一行代码 = 一个 22px 行块」对齐的，
 * 手机必须软换行，一换行行号就跟内容错位。窄屏退回普通文本域，能读能改。 */
const narrow = ref(false)
const pane = ref('code')
const layouts = [
  { label: '并排', code: 42 },
  { label: '代码优先', code: 70 },
  { label: '画布优先', code: 30 },
]
const codeShare = ref(layouts[0].code)
const canvas = ref(null)
const mainEl = ref(null)
const animatingLayout = ref(false)
const draggingSplit = ref(false)
let layoutTimer = null
let layoutRaf = 0
let pendingRestore = null

function clearLayoutSync() {
  if (layoutTimer !== null) {
    clearTimeout(layoutTimer)
    layoutTimer = null
  }
  if (layoutRaf) {
    cancelAnimationFrame(layoutRaf)
    layoutRaf = 0
  }
}

function finishLayoutSync() {
  clearLayoutSync()
  animatingLayout.value = false
  const restore = pendingRestore
  pendingRestore = null
  restore?.()
  syncScroll()
}

function cancelLayoutTransition() {
  clearLayoutSync()
  animatingLayout.value = false
  draggingSplit.value = false
  pendingRestore = null
}

function pumpLayoutRestore() {
  if (!animatingLayout.value) {
    layoutRaf = 0
    return
  }
  pendingRestore?.()
  syncScroll()
  layoutRaf = requestAnimationFrame(pumpLayoutRestore)
}

function onMainTransitionEnd(event) {
  if (
    event.target === mainEl.value &&
    event.propertyName === 'grid-template-columns' &&
    animatingLayout.value
  ) {
    finishLayoutSync()
  }
}

async function setLayout(share) {
  if (codeShare.value === share) return
  pendingRestore ??= canvas.value?.captureView()
  clearLayoutSync()
  if (reducedMotion.value || narrow.value || draggingSplit.value) {
    animatingLayout.value = false
    codeShare.value = share
    await nextTick()
    finishLayoutSync()
    return
  }
  animatingLayout.value = true
  codeShare.value = share
  await nextTick()
  if (!animatingLayout.value) return
  layoutRaf = requestAnimationFrame(pumpLayoutRestore)
  layoutTimer = setTimeout(finishLayoutSync, 260)
}

function onSplitDragStart() {
  const wasAnimating = animatingLayout.value
  clearLayoutSync()
  if (wasAnimating && mainEl.value) {
    const panes = mainEl.value.querySelectorAll(':scope > .ed__pane')
    if (panes.length === 2) {
      const left = panes[0].getBoundingClientRect().width
      const right = panes[1].getBoundingClientRect().width
      if (left + right > 0) {
        codeShare.value = Math.round(Math.max(28, Math.min(72, (100 * left) / (left + right))))
      }
    }
  }
  animatingLayout.value = false
  draggingSplit.value = true
  pendingRestore ??= canvas.value?.captureView()
}

async function onSplitChange() {
  if (animatingLayout.value) {
    clearLayoutSync()
    animatingLayout.value = false
  }
  const restore = pendingRestore ?? canvas.value?.captureView()
  // 键盘调整没有「拖动结束」来收尾，留下的旧位置会在下次切档时把画布拉回去。
  if (!draggingSplit.value) pendingRestore = null
  await nextTick()
  restore?.()
  syncScroll()
}

async function onSplitDragEnd() {
  draggingSplit.value = false
  await nextTick()
  finishLayoutSync()
}

watch(narrow, (isNarrow) => {
  if (isNarrow) cancelLayoutTransition()
})

watch(reducedMotion, (reduced) => {
  if (reduced && animatingLayout.value) finishLayoutSync()
})

let mq = null
const onMq = () => {
  narrow.value = Boolean(mq?.matches)
}

const lines = computed(() => code.value.split('\n'))
const lineCount = computed(() => lines.value.length)
const curLine = computed(() =>
  !dirty.value && player.frames.length ? (displayFrame.value?.line ?? -1) : -1,
)
const logs = computed(() => displayFrame.value?.output || [])
const chosenName = ref('')
const fieldsOnly = ref(false)
function observeArray(event) {
  player.pause()
  chosenName.value = event.target.value
}
watch(
  () => player.frames,
  () => {
    chosenName.value = ''
    fieldsOnly.value = false
  },
)
const views = computed(() => displayFrame.value?.views ?? [])
const selectedArray = computed(
  () =>
    views.value.find((v) => v.name === chosenName.value) ??
    views.value.find((v) => v.name === displayFrame.value?.primary),
)
const linked = computed(() => displayFrame.value?.linked)
const observingList = computed(
  () => linked.value && (!selectedArray.value || chosenName.value === '@linked'),
)
const showList = computed(
  () => observingList.value && (!fieldsOnly.value || !displayFrame.value?.objects?.length),
)
const linkMotion = ref(null)
const visibleList = computed(
  () => showList.value && !dirty.value && (!narrow.value || pane.value === 'result'),
)
let nextMotion = 0
watch(
  [() => player.motionRequest, visibleList, reducedMotion, previewing],
  ([request, visible, reduced], [last]) => {
    linkMotion.value = null
    if (
      previewing.value ||
      !request ||
      request === last ||
      !visible ||
      reduced ||
      !linked.value?.changed
    )
      return
    const now = performance.now()
    if (now < nextMotion && !request.replay) return
    const duration = 430 / player.speed
    nextMotion = now + duration
    linkMotion.value = { duration }
  },
)
function switchFields() {
  player.pause()
  fieldsOnly.value = !fieldsOnly.value
}
const callPath = computed(() => displayFrame.value?.stack?.join(' → ') ?? '')
const tracedLines = computed(
  () => new Set(dirty.value ? [] : player.frames.map((frame) => frame.line)),
)
function onLineChange(event) {
  visitLine(Number(event.target.value))
  event.target.value = ''
}

function visitLine(line) {
  if (!tracedLines.value.has(line)) return
  const index = nextMatch(player.frames, player.cursor, (frame) => frame.line === line)
  if (index >= 0) {
    player.seek(index)
    pane.value = 'result'
  }
}
function inspectLastFrame() {
  if (dirty.value || !diagnostic.value?.partialFrames) return
  player.seek(player.total - 1)
  pane.value = 'result'
}

/* ---------------- 语法高亮（够用的极简分词，不引第三方） ---------------- */
const KW = new Set(
  'let const var function return if else for while do break continue new typeof instanceof in of class extends this null undefined true false try catch throw switch case default delete void'.split(
    ' ',
  ),
)
const BUILTIN = new Set(
  'Math console Array Object String Number Boolean Map Set parseInt parseFloat isNaN push pop shift unshift splice slice concat join reverse sort map filter reduce forEach indexOf includes length charCodeAt split'.split(
    ' ',
  ),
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
  lines.value.map((text, i) => ({
    i,
    text,
    tokens: tokenize(text),
    on: i === curLine.value,
    error: diagnostic.value?.error && i + 1 === diagnostic.value.line,
  })),
)

/* ---------------- 运行 ---------------- */
function openSupport() {
  player.pause()
  supportDialog.value?.showModal()
}

function run() {
  player.pause()
  const source = { code: code.value, sampleId: sampleId.value }
  const res = runCode(source.code, { maxSteps: MAX_STEPS })

  if (res.diagnostic) {
    const { message, hint, line, column } = res.diagnostic
    const partialFrames = res.frames.length
    // 本次失败只能播放本次已执行的帧。可恢复的成功源码由 lastSuccess 单独保存。
    renderedCode.value = partialFrames ? source.code : null
    player.loadFrames(partialFrames ? res.frames : [], lines.value)
    diagnostic.value = {
      label: message,
      hint,
      line,
      column,
      detail: res.error,
      error: true,
      partialFrames,
    }
    pane.value = 'code'
    nextTick(() => diagnosticHeading.value?.focus())
    return
  }

  diagnostic.value = res.truncated
    ? {
        label: `已到 ${MAX_STEPS} 步上限`,
        hint: '可播放已生成的帧。减少循环次数或检查循环结束条件后再运行。',
        line: res.limitLine,
      }
    : null
  if (
    !res.truncated &&
    (lastSuccess.value?.code !== source.code ||
      lastSuccess.value?.sampleId !== source.sampleId ||
      successStatus.value !== 'saved')
  ) {
    lastSuccess.value = source
    successStatus.value = saveEditorSource(LAST_SUCCESS_KEY, source, appStorage)
  }
  renderedCode.value = source.code
  player.loadFrames(res.frames, res.codeLines)
  pane.value = 'result'
}

function replaceDraft(next, id = sampleId.value) {
  undoDraft.value = { code: code.value, sampleId: sampleId.value }
  sampleId.value = id
  code.value = next
  pane.value = 'code'
}

function requestReplacement(replacement) {
  if (code.value === replacement.code) return
  if (code.value && !isSampleSource(code.value)) {
    pendingReplacement.value = replacement
    confirmDialog.value.showModal()
  } else {
    replaceDraft(replacement.code, replacement.sampleId)
  }
}

function confirmReplacement() {
  const replacement = pendingReplacement.value
  confirmDialog.value.close()
  if (replacement) replaceDraft(replacement.code, replacement.sampleId)
}

function pickSample(e) {
  const sample = samples.find(({ id }) => id === e.target.value)
  e.target.value = selectedSample.value
  if (sample) requestReplacement({ code: sample.code, sampleId: sample.id, label: sample.name })
}

function restoreSuccess() {
  if (lastSuccess.value) replaceDraft(lastSuccess.value.code, lastSuccess.value.sampleId)
}

function restoreDraft() {
  const previous = undoDraft.value
  undoDraft.value = null
  sampleId.value = previous.sampleId
  code.value = previous.code
  pane.value = 'code'
}

async function locateDiagnostic() {
  const { line, column } = diagnostic.value ?? {}
  pane.value = 'code'
  await nextTick()
  const field = taEl.value
  if (!field || !line) return

  const sourceLines = field.value.split('\n')
  const index = Math.min(line - 1, sourceLines.length - 1)
  const offset = sourceLines.slice(0, index).reduce((sum, text) => sum + text.length + 1, 0)
  const end = offset + sourceLines[index].length
  const position = column ? Math.min(offset + column - 1, end) : offset
  field.focus({ preventScroll: true })
  field.setSelectionRange(position, column ? position : end)
  revealPosition(field, position)
  syncScroll()
}

function revealPosition(field, position) {
  // Measure the actual row, including soft wraps on a narrow screen.
  const style = getComputedStyle(field)
  const mirror = document.createElement('div')
  Object.assign(mirror.style, {
    position: 'fixed',
    visibility: 'hidden',
    left: '-10000px',
    top: '0',
    width: `${field.clientWidth}px`,
    boxSizing: 'border-box',
    padding: style.padding,
    font: style.font,
    whiteSpace: style.whiteSpace,
    wordBreak: style.wordBreak,
    overflowWrap: style.overflowWrap,
    tabSize: style.tabSize,
  })
  const marker = document.createElement('span')
  marker.textContent =
    field.value[position] === '\n' ? '\u200b' : (field.value[position] ?? '\u200b')
  const after = field.value[position] === '\n' ? position : position + 1
  mirror.append(field.value.slice(0, position), marker, field.value.slice(after))
  document.body.append(mirror)
  const box = mirror.getBoundingClientRect()
  const target = marker.getBoundingClientRect()
  mirror.remove()

  const y = target.top - box.top
  field.scrollTop = Math.max(0, y - field.clientHeight / 3)
  if (!narrow.value) field.scrollLeft = Math.max(0, target.left - box.left - field.clientWidth / 3)
}

/* Tab 补两个空格；⌘/Ctrl + Enter 直接跑 */
function onKey(e) {
  if (e.key === 'Tab' && !e.shiftKey && !tabExits) {
    e.preventDefault()
    const el = e.target
    const { selectionStart: s, selectionEnd: en } = el
    code.value = `${code.value.slice(0, s)}  ${code.value.slice(en)}`
    nextTick(() => {
      el.selectionStart = el.selectionEnd = s + 2
    })
    return
  }
  if (e.key === 'Escape') tabExits = true
  else tabExits = false
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault()
    run()
  }
}
let tabExits = false

/* 全局快捷键：不在输入框里时接管方向键与空格 */
function onGlobalKey(e) {
  if (
    supportDialog.value?.open ||
    confirmDialog.value?.open ||
    e.defaultPrevented ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.target?.closest?.(
      'input, textarea, select, button, a, summary, [contenteditable], [role="separator"]',
    )
  )
    return
  if (e.key === 'ArrowRight') {
    player.pause()
    player.stepForward()
    e.preventDefault()
  } else if (e.key === 'ArrowLeft') {
    player.pause()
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

function flushDraft() {
  if (draftTimer === null) return
  clearTimeout(draftTimer)
  draftTimer = null
  draftStatus.value = saveEditorSource(
    DRAFT_KEY,
    { code: code.value, sampleId: sampleId.value },
    appStorage,
  )
}

watch(
  [code, sampleId],
  () => {
    clearTimeout(draftTimer)
    draftTimer = setTimeout(flushDraft, 350)
  },
  { flush: 'sync' },
)
watch(
  code,
  () => {
    diagnostic.value = null
    player.pause()
    nextTick(syncScroll)
  },
  { flush: 'sync' },
)

onMounted(() => {
  window.addEventListener('keydown', onGlobalKey)
  window.addEventListener('pagehide', flushDraft)
  mq = window.matchMedia('(max-width: 900px)')
  onMq()
  mq.addEventListener?.('change', onMq)
  motionQuery.addEventListener('change', updateMotion)
  player.loadFrames([], lines.value)
  // 仅消费一次工作台传入的数值，刷新时仍以用户的草稿为准。
  const example = ui.editorExample
  ui.editorExample = null
  if (example) {
    const sample = samples.find((s) => s.id === example.id)
    if (sample && example.values.length && example.values.every(Number.isSafeInteger)) {
      const source = sample.code.replace(
        /^let arr = \[.*\]$/m,
        'let arr = [' + example.values.join(', ') + ']',
      )
      requestReplacement({
        code: source,
        sampleId: sample.id,
        label: sample.name + ' · 工作台数据',
      })
    }
  }
})

onBeforeUnmount(() => {
  cancelLayoutTransition()
  window.removeEventListener('keydown', onGlobalKey)
  window.removeEventListener('pagehide', flushDraft)
  flushDraft()
  mq?.removeEventListener?.('change', onMq)
  mq = null
  motionQuery.removeEventListener('change', updateMotion)
  player.release()
})
function showEditor() {
  player.pause()
  pane.value = 'code'
}
</script>

<template>
  <div class="ed">
    <div v-if="lesson" class="ed__origin">
      <RouterLink :to="lesson.fullPath"
        >← 返回课程<template v-if="returnCursor != null">
          · 第 {{ returnCursor + 1 }} 帧</template
        ></RouterLink
      >
      <span>JS 从头运行</span>
    </div>
    <!-- 顶部工具条 -->
    <div class="ed__tools">
      <header class="ed__bar">
        <div class="ed__title">
          <div>
            <h1>自定义代码转动画</h1>
          </div>
        </div>

        <div class="ed__actions">
          <div class="ed__picker">
            <select :value="selectedSample" aria-label="选择示例" @change="pickSample">
              <option value="" disabled>当前草稿</option>
              <option v-for="s in samples" :key="s.id" :value="s.id">{{ s.name }}</option>
            </select>
            <ChevronDown :size="14" class="ed__picker-ico" />
          </div>

          <button
            class="ed__btn ed__btn--ghost"
            type="button"
            :disabled="!code"
            @click="requestReplacement({ code: '', sampleId })"
          >
            <Eraser :size="15" />
            <span>清空</span>
          </button>

          <button class="ed__btn ed__btn--run" type="button" @click="run">
            <Play :size="15" fill="currentColor" />
            <span>运行代码</span>
          </button>
        </div>
      </header>

      <div class="ed__status">
        <div v-if="narrow" class="ed__tabs" role="group" aria-label="代码实验视图">
          <button type="button" :aria-pressed="pane === 'code'" @click="showEditor">代码</button>
          <button type="button" :aria-pressed="pane === 'result'" @click="pane = 'result'">
            结果
          </button>
        </div>
        <span role="status">{{
          dirty
            ? '代码已改，重新运行后更新结果'
            : player.total
              ? `已生成 ${player.total} 帧`
              : diagnostic?.error
                ? '本次运行未生成可播放的步骤'
                : '运行代码，查看动画'
        }}</span>
        <button v-if="undoDraft" type="button" class="ed__text-action" @click="restoreDraft">
          撤销替换
        </button>
        <button
          v-if="canRestoreSuccess"
          type="button"
          class="ed__text-action"
          @click="restoreSuccess"
        >
          回到上次能运行的代码
        </button>
        <span v-if="storageMessage" class="ed__storage-message" role="status">{{
          storageMessage
        }}</span>
        <div v-if="!narrow" class="ed__tabs ed__layouts" role="group" aria-label="编辑器布局">
          <button
            v-for="mode in layouts"
            :key="mode.code"
            type="button"
            :aria-pressed="codeShare === mode.code"
            :title="`代码 ${mode.code}% · 画布 ${100 - mode.code}%`"
            @mousedown.prevent
            @click="setLayout(mode.code)"
          >
            <svg aria-hidden="true" width="18" height="14" viewBox="0 0 20 16">
              <rect
                x="1"
                y="1"
                width="18"
                height="14"
                rx="2"
                stroke="currentColor"
                fill="none"
                stroke-width="1.5"
              />
              <rect
                x="3"
                y="3"
                :width="(14 * mode.code) / 100"
                height="10"
                rx="0.7"
                fill="currentColor"
              />
            </svg>
            {{ mode.label }}
          </button>
        </div>
      </div>
    </div>
    <div
      ref="mainEl"
      class="ed__main"
      :style="{ '--code-share': codeShare + 'fr', '--view-share': 100 - codeShare + 'fr' }"
      :class="{
        'ed__main--diagnostic': diagnostic,
        'ed__main--animating': animatingLayout && !reducedMotion && !draggingSplit,
      }"
      @transitionend="onMainTransitionEnd"
    >
      <section
        v-if="diagnostic"
        class="ed__diagnostic"
        :class="{ 'is-error': diagnostic.error }"
        aria-label="运行反馈"
      >
        <h2 ref="diagnosticHeading" tabindex="-1">
          <CircleAlert :size="15" aria-hidden="true" /> {{ diagnostic.label }}
          <span v-if="diagnostic.line"> · 第 {{ diagnostic.line }} 行</span>
          <span v-if="diagnostic.column">第 {{ diagnostic.column }} 列</span>
        </h2>
        <p>{{ diagnostic.hint }}</p>
        <p v-if="diagnostic.partialFrames">已保留出错前的执行轨迹，可在结果区继续单步查看。</p>
        <button
          v-if="diagnostic.partialFrames && !dirty"
          type="button"
          class="ed__text-action"
          @click="inspectLastFrame"
        >
          查看出错前一步
        </button>
        <button
          v-if="diagnostic.line"
          type="button"
          class="ed__text-action"
          @click="locateDiagnostic"
        >
          定位到代码
        </button>
        <details v-if="diagnostic.detail && diagnostic.label !== '代码是空的'">
          <summary>查看原始错误</summary>
          <code>{{ diagnostic.detail }}</code>
        </details>
      </section>
      <!-- 左：编辑器 -->
      <section v-show="!narrow || pane === 'code'" class="ed__pane ed__pane--code">
        <div class="ed__file">
          <span class="ed__dot" />
          <strong>main.js</strong>
          <select
            v-if="tracedLines.size"
            aria-label="跳至执行行"
            class="line-picker"
            @change="onLineChange"
          >
            <option value="" disabled selected>跳至执行行</option>
            <option
              v-for="i in [...tracedLines].filter((i) => i >= 0).sort((a, b) => a - b)"
              :key="i"
              :value="i"
            >
              第 {{ i + 1 }} 行
            </option>
          </select>
          <button
            type="button"
            class="ed__text-action ed__support"
            aria-haspopup="dialog"
            @click="openSupport"
          >
            支持范围
          </button>
          <span class="ed__file-meta">{{ lineCount }} 行</span>
        </div>

        <div class="ed__editor">
          <div v-if="!narrow" class="ed__gutter">
            <div ref="gutterEl" class="ed__gutter-inner">
              <span
                v-for="r in rows"
                :key="r.i"
                :class="{ 'is-on': r.on, 'is-error': r.error, executable: tracedLines.has(r.i) }"
                :title="tracedLines.has(r.i) ? '跳至该行下次执行' : undefined"
                @click="visitLine(r.i)"
                >{{ r.i + 1 }}</span
              >
            </div>
          </div>

          <div class="ed__code">
            <pre v-if="!narrow" ref="preEl" class="ed__pre" aria-hidden="true"><code><span
              v-for="r in rows"
              :key="r.i"
              class="ed__row"
              :class="{ 'is-on': r.on, 'is-error': r.error }"
            ><span v-for="(tk, j) in r.tokens" :key="j" :class="tk.c ? `t-${tk.c}` : ''">{{ tk.t }}</span></span></code></pre>

            <textarea
              ref="taEl"
              v-model="code"
              class="ed__ta"
              :class="{ 'is-plain': narrow }"
              spellcheck="false"
              :wrap="narrow ? 'soft' : 'off'"
              aria-label="代码编辑器"
              aria-describedby="ed-keys"
              :aria-invalid="diagnostic?.error || undefined"
              @scroll="syncScroll"
              @keydown="onKey"
            />
          </div>
        </div>

        <div id="ed-keys" class="ed__foot">
          <span>Ctrl / ⌘ + Enter 运行 · Esc 后按 Tab 离开编辑器</span>
        </div>
      </section>

      <WorkbenchSplit
        v-if="!narrow"
        v-model="codeShare"
        :min="28"
        :max="72"
        :reset-value="42"
        label="调整代码和画布宽度"
        value-label="代码"
        preserve-focus
        @drag-start="onSplitDragStart"
        @drag-end="onSplitDragEnd"
        @change="onSplitChange"
      />

      <!-- 右：动画（视图卡 + 信息卡，两块，不是四个薄片） -->
      <section
        v-show="!narrow || pane === 'result'"
        class="ed__pane ed__pane--viz"
        :class="{ 'is-reduced': reducedMotion }"
      >
        <div class="ed__view">
          <div v-if="selectedArray || linked || callPath" class="ed__trace">
            <template v-if="selectedArray">
              <select
                v-if="views.length > 1 || linked"
                :aria-label="linked ? '观察数据结构' : '观察数组'"
                :value="observingList ? '@linked' : selectedArray.name"
                @change="observeArray"
              >
                <option v-if="linked" value="@linked">单链表</option>
                <option v-for="item in views" :key="item.name" :value="item.name">
                  {{ item.name }} · 长度 {{ item.length }}
                </option>
              </select>
              <span v-else>{{ selectedArray.name }} · 长度 {{ selectedArray.length }}</span>
              <span v-if="!observingList && selectedArray.length > 24">仅显示前 24 项</span>
            </template>
            <template v-if="observingList">
              <span v-if="!selectedArray">单链表</span>
              <button
                v-if="displayFrame.objects.length"
                type="button"
                class="ed__fields"
                :aria-pressed="fieldsOnly"
                @click="switchFields"
              >
                {{ fieldsOnly ? '看图示' : '看字段' }}
              </button>
              <span v-if="showList" class="ed__legend">{{
                linked.truncated
                  ? '… 超过 12 个节点'
                  : linked.invalid
                    ? '! 非节点'
                    : linked.undefinedNext
                      ? '? 未定义'
                      : '∅ 为空 · 虚线为原连接'
              }}</span>
            </template>
            <span v-if="callPath" class="ed__stack" :title="callPath">调用栈 · {{ callPath }}</span>
          </div>
          <div class="ed__canvas" :class="{ 'ed__canvas--linked': showList }">
            <template v-if="showList">
              <div class="ed__diagram" v-if="linked.state.nodes.length">
                <VisualCanvas
                  ref="canvas"
                  desktop-zoom
                  :previewing="previewing"
                  kind="linked"
                  :state="linked.state"
                  :change="linked.change"
                  :motion="linkMotion"
                />
              </div>
              <div v-else class="ed__noarr">当前没有可达节点</div>
              <div class="ed__delta" :aria-live="player.playing || previewing ? 'off' : 'polite'">
                {{
                  linked.change.text ||
                  [
                    ...linked.state.pointers.map((p) => p.label + ' → #' + p.id),
                    ...linked.state.emptyPointers.map((name) => name + ' → null'),
                  ].join(' · ')
                }}
              </div>
            </template>
            <VisualCanvas
              ref="canvas"
              desktop-zoom
              :previewing="previewing"
              v-else-if="!observingList && selectedArray?.length"
              kind="array"
              :state="selectedArray.state"
            />

            <p v-if="displayFrame?.desc" class="ed__desc">
              <span class="ed__desc-idx">{{ displayCursor + 1 }}</span>{{ displayFrame?.desc }}
            </p>

            <div v-if="!player.frames.length" class="ed__blank">
              <p>
                {{ diagnostic?.error ? '请修正错误后重新运行' : '等待运行' }}
              </p>
            </div>
            <div
              v-else-if="!showList && displayFrame?.objects?.length"
              class="ed__objects"
              aria-label="对象快照"
              tabindex="0"
            >
              <div v-for="obj in displayFrame.objects" :key="obj.name">
                <b>{{ obj.name }}</b>
                <span v-if="obj.before !== null">原来 {{ obj.before }}</span>
                <strong>{{ obj.text }}</strong>
              </div>
            </div>
            <div v-else-if="!showList && !selectedArray" class="ed__noarr">
              暂无可绘制的一维数组，请查看变量和输出
            </div>
            <div v-else-if="!showList && !selectedArray?.length" class="ed__noarr">
              {{ selectedArray.name }} = [] · 空数组，长度 0
            </div>
          </div>
        </div>

        <div class="ed__info">
          <FrameVariables
            :cursor="displayCursor"
            v-if="!dirty"
            :narrow="narrow"
            :reduced="reducedMotion || previewing"
          />

          <div class="ed__console">
            <header>
              <Terminal :size="14" />
              <span>console 输出</span>
              <em>{{ logs.length }}</em>
            </header>
            <div class="ed__log">
              <div v-if="diagnostic?.error && !player.total" class="ed__log-empty">
                本次运行没有输出
              </div>
              <div v-else-if="!logs.length" class="ed__log-empty">
                <span class="ed__log-kicker">console 还没有输出</span>
                <p>执行到 <code>console.log(...)</code> 时，结果会显示在这里。</p>
                <p class="ed__log-tip">
                  当前共 {{ player.frames.length }} 帧 · {{ player.code.length }} 行代码
                </p>
              </div>
              <p v-for="(l, i) in logs" :key="i" class="ed__log-line">
                <span class="ed__log-i">{{ i + 1 }}</span>{{ l }}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
    <PlayerControls
      @preview="previewIndex = $event"
      @commit="previewIndex = null"
      @cancel="previewIndex = null"
      v-if="player.total"
      docked
      :show-replay="!!showList"
      :can-replay="!!linked?.changed && !player.atStart && !dirty"
      :reduced-motion="reducedMotion"
      :system-reduced-motion="systemReducedMotion"
      @reduce="ui.setReducedMotion"
    />

    <dialog ref="supportDialog" aria-labelledby="support-title" class="ed__confirm">
      <h2 id="support-title">JavaScript 教学子集</h2>
      <p>代码仅在当前浏览器运行，不会上传。</p>
      <p>
        可使用变量、条件、循环、同步函数与普通对象。数组支持展开、Array.from、fill 和排序。用 push
        入队、shift 出队，用 pop 出栈。
      </p>
      <p>
        可用 new Map() 的 set、get、has 和 new Set() 的 add、has。用 console.log(...)
        输出结果。数组图最多显示 24 项。含 next 和标量 val、data 或 value
        的节点可切换到链表图，最多显示 12
        个节点。编号表示同一轮执行中的对象身份，虚线箭头表示改线前的连接。字段视图最多显示 4
        个对象，每条链展开 8 个节点。
      </p>
      <p>
        暂不支持模块、异步函数、Promise、生成器、可选链、JSON、浏览器页面操作和网络请求。只运行当前脚本，最多生成
        {{ MAX_STEPS }} 步。
      </p>
      <form method="dialog" class="ed__confirm-actions">
        <button type="submit" class="ed__btn ed__btn--run" autofocus>知道了</button>
      </form>
    </dialog>
    <dialog
      ref="confirmDialog"
      class="ed__confirm"
      aria-labelledby="editor-confirm-title"
      aria-describedby="editor-confirm-description"
      @close="!confirmDialog.open && (pendingReplacement = null)"
    >
      <h2 id="editor-confirm-title">
        {{
          pendingReplacement?.label ? `切换到「${pendingReplacement.label}」？` : '清空当前代码？'
        }}
      </h2>
      <p id="editor-confirm-description">
        此操作会替换当前草稿。确认后仍可通过「撤销替换」找回它。
      </p>
      <div class="ed__confirm-actions">
        <button
          type="button"
          autofocus
          class="ed__btn ed__btn--ghost"
          @click="confirmDialog.close()"
        >
          保留草稿
        </button>
        <button type="button" class="ed__btn ed__btn--run" @click="confirmReplacement">
          {{ pendingReplacement?.label ? '切换示例' : '清空代码' }}
        </button>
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
.ed__origin {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  align-items: center;
  padding: 6px 14px;
  font-size: 13px;
  color: var(--text2);
  background: var(--primary-soft);
}
.ed__origin a {
  color: var(--primary-deep);
  font-weight: 600;
}
.ed__origin a:hover {
  text-decoration: underline;
}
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
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    transform 0.12s ease;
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

/* ---------------- 主体两栏 ---------------- */
.ed__main {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  grid-template-columns: minmax(0, var(--code-share)) 12px minmax(0, var(--view-share));
  column-gap: 0;
  row-gap: 14px;
  padding: 14px 26px 16px;
}

.ed__main--animating {
  transition: grid-template-columns 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

/* 全局减动规则仍留 0.01ms 过渡，会让分栏晚几帧到位，这里直接关掉 */
@media (prefers-reduced-motion: reduce) {
  .ed__main {
    transition-property: none !important;
  }
}

.ed__main--diagnostic {
  grid-template-rows: auto minmax(0, 1fr);
}

.ed__main--diagnostic > .ed__pane,
.ed__main--diagnostic > .wb-split {
  grid-row: 2;
}
.ed__pane--viz.is-reduced :deep(*) {
  transition: none !important;
}
.ed__status {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
  padding: 6px 26px 0;
  color: var(--text2);
  font-size: 0.83rem;
}
.ed__tabs {
  display: flex;
  gap: 3px;
  padding: 2px;
  border-radius: var(--radius-xs);
  background: var(--bg3);
}
.ed__tabs button {
  min-height: 36px;
  padding: 0 12px;
  border-radius: var(--radius-xs);
}
.ed__tabs [aria-pressed='true'] {
  background: var(--tab-on-bg);
  color: var(--tab-on-fg);
  font-weight: 650;
}
.ed__text-action {
  min-height: 32px;
  color: var(--primary-deep);
  text-decoration: underline;
}
.ed__diagnostic {
  grid-column: 1 / -1;
  padding: 9px 13px;
  border: 1px solid var(--border);
  border-inline-start: 3px solid var(--primary);
  border-radius: var(--radius-xs);
  background: var(--bg2);
  overflow-wrap: anywhere;
  overflow: auto;
  max-height: 23dvh;
}
.ed__diagnostic.is-error {
  border-inline-start-color: var(--error);
}
.ed__diagnostic h2 {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0;
  font-size: 0.93rem;
}
.ed__diagnostic p,
.ed__diagnostic details {
  margin: 3px 0;
  color: var(--text2);
  font-size: 0.83rem;
}
.ed :is(button, summary, select, textarea):focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: -2px;
}
.ed__btn:disabled {
  opacity: 0.5;
}
.ed__storage-message {
  width: 100%;
}

.ed__confirm {
  width: min(360px, calc(100% - 32px));
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg2);
  color: var(--text1);
  box-shadow: var(--shadow-lg);
}

.ed__confirm::backdrop {
  background: rgba(0, 0, 0, 0.54);
}
.ed__confirm h2 {
  margin: 0;
  font-size: 1rem;
}
.ed__confirm p {
  margin: 6px 0 14px;
  color: var(--text2);
  font-size: 0.85rem;
}
.ed__confirm-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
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

.ed__support {
  white-space: nowrap;
  flex: none;
}
.line-picker {
  min-width: 0;
}
@media (max-width: 460px) {
  .ed__file-meta {
    display: none;
  }
  .ed__support {
    margin-left: auto;
  }
}
.ed__file-meta {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--text3);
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

.ed__gutter-inner span.is-error {
  color: var(--error);
  opacity: 1;
  font-weight: 600;
}

.ed__row.is-error {
  box-shadow: inset 2px 0 0 var(--error);
  background: color-mix(in srgb, var(--error) 13%, transparent);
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
.ed__fields {
  flex: none;
  border-radius: 7px;
  font: inherit;
  background: var(--primary-soft);
  color: var(--primary-deep);
  border: 1px solid var(--primary-line);
  padding: 5px 9px;
  min-height: 32px;
  cursor: pointer;
}
.ed__legend {
  margin-left: auto;
  color: var(--text2);
}
.ed__diagram {
  position: absolute;
  inset: 38px 4px 34px;
}
.ed__canvas--linked .ed__desc {
  top: 4px;
  max-height: 34px;
  overflow: auto;
  overflow-wrap: anywhere;
  padding: 4px 8px;
}
.ed__delta {
  position: absolute;
  bottom: 4px;
  left: 10px;
  right: 10px;
  max-height: 32px;
  overflow: auto;
  font: 600 12px/16px var(--font-mono);
  color: var(--cv-amber);
  text-align: center;
  overflow-wrap: anywhere;
}
.ed__diagram :deep(.pan-hint) {
  bottom: 0;
  right: 0;
}
@media (max-width: 900px) and (min-height: 451px) {
  .ed__canvas--linked {
    aspect-ratio: auto;
    height: clamp(176px, 31dvh, 250px);
  }
}
.ed__objects {
  position: absolute;
  inset: 28% 5% 6%;
  display: grid;
  align-content: safe center;
  gap: 8px;
  overflow: auto;
  font: 13px/1.5 var(--font-mono);
  color: var(--cv-ink);
}
.ed__objects div {
  display: grid;
  grid-template-columns: minmax(4em, 20%) 1fr;
  gap: 0 8px;
  overflow-wrap: anywhere;
  padding: 5px 8px;
  border-radius: 8px;
  background: var(--cv-pl-bg);
}
.ed__objects b {
  grid-row: 1 / span 2;
  color: var(--cv-amber);
}
.ed__objects span {
  color: var(--cv-ink-70);
}
.ed__trace {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 3px 10px;
  color: var(--text1);
  font-size: 12px;
  min-height: 32px;
  flex: none;
}
.ed__trace select {
  font: inherit;
  max-width: 55%;
  color: var(--primary-deep);
  background: var(--primary-soft);
  border: 1px solid var(--primary-line);
  border-radius: 7px;
  min-height: 32px;
}
.ed__trace span {
  white-space: nowrap;
  overflow: auto;
}
.ed__stack {
  margin-left: auto;
  font-family: var(--font-mono);
}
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
  background-size:
    100% 100%,
    21px 21px,
    21px 21px;
}

:root[data-theme='light'] .ed__canvas {
  background-image:
    radial-gradient(110% 80% at 50% 0%, rgba(91, 77, 240, 0.08), transparent 68%),
    linear-gradient(var(--am-grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--am-grid) 1px, transparent 1px);
  background-size:
    100% 100%,
    21px 21px,
    21px 21px;
}

.line-picker {
  color: var(--text1);
  background: var(--bg2);
  font-size: 12px;
  border: 1px solid var(--border);
  padding: 4px;
  border-radius: 6px;
}
.ed__gutter-inner .executable {
  cursor: pointer;
  text-decoration: underline dotted;
  pointer-events: auto;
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
  top: 57%;
  width: 90%;
  overflow-wrap: anywhere;
  font-size: 13px;
  color: var(--cv-ink);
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

/* ---------------- 编辑器布局 ---------------- */
.ed__layouts {
  margin-left: auto;
  font-size: 13px;
}
.ed__layouts button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  font-weight: 600;
}
.ed__layouts button[aria-pressed='false']:hover {
  color: var(--primary-deep);
  background: var(--card);
}
@media (min-width: 901px) {
  .ed__pane--code,
  .ed__pane--viz {
    container-type: inline-size;
  }
  .ed__canvas {
    min-height: min(220px, 34vh);
  }
  .ed__canvas:not(.ed__canvas--linked) .ed__desc {
    right: 40px;
    max-height: 25%;
    overflow: auto;
    overflow-wrap: anywhere;
  }
  .ed__canvas :deep(.cv:not(.cv--wide, .cv--editor) :is(.cv__ptr, .cv__ptrArrow)) {
    transform: translateY(54px);
  }
  .ed__canvas :deep(.cv:not(.cv--wide, .cv--editor) .cv__ptr) {
    font-size: 21px;
  }
  @container (max-width: 460px) {
    .ed__canvas :deep(.cv:not(.cv--wide, .cv--editor) .cv__val) {
      font-size: 40px;
    }
    .ed__canvas :deep(.cv:not(.cv--wide, .cv--editor) .cv__idx) {
      font-size: 32px;
      transform: translateY(12px);
    }
  }
  @container (max-width: 360px) {
    .ed__file-meta,
    .ed__dot {
      display: none;
    }
    .ed__file {
      padding: 0 8px;
      gap: 5px;
    }
    .ed__trace {
      overflow-x: auto;
    }
    .ed__trace span {
      flex: none;
    }
    .ed__blank {
      width: 90%;
    }
  }
  @container (max-width: 260px) {
    .ed__file:has(.line-picker) strong {
      display: none;
    }
  }
}

@media (max-width: 900px) {
  .ed__status {
    padding: 6px 12px 0;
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
    grid-template-rows: none;
    transition: none;
    align-content: start;
    overflow: auto;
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
}

.ed__tools {
  display: contents;
}

/* 横屏把运行操作和视图切换放在一行，保留数组和下标的可视空间。 */
@media (min-width: 540px) and (max-width: 900px) and (max-height: 450px) {
  .ed__tools {
    display: flex;
    flex: none;
    align-items: center;
    padding: 4px 10px;
    gap: 10px;
  }
  .ed__title {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .ed__bar {
    flex: 1 1 55%;
    min-width: 0;
    padding: 0;
    border: 0;
  }
  .ed__status {
    flex: 1 1 45%;
    padding: 0;
    min-width: 0;
    overflow-x: auto;
    flex-wrap: nowrap;
    white-space: nowrap;
  }
  .ed__main {
    padding-top: 2px;
  }
  .ed__view {
    position: relative;
  }
  .ed__trace {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 4;
    max-width: 42%;
    background: var(--bg2);
    border-bottom-left-radius: 10px;
    padding: 1px 6px;
  }
  .ed__view:has(.ed__canvas--linked) .ed__trace {
    max-width: 44%;
    left: 0;
    right: auto;
    border-radius: 0 0 10px 0;
  }
  .ed__canvas--linked .ed__diagram {
    inset: 0 3px 0 45%;
  }
  .ed__trace + .ed__canvas--linked.ed__canvas .ed__desc {
    top: 37px;
    right: 56%;
    left: 4px;
    max-height: 44px;
  }
  .ed__canvas--linked .ed__delta {
    right: 56%;
    left: 8px;
    text-align: left;
    max-height: 40px;
  }
  .ed__trace .ed__legend {
    display: none;
  }
  .ed__trace + .ed__canvas .ed__desc {
    right: 43%;
  }
  .ed__trace select {
    min-height: 30px;
    max-width: 100%;
  }
  .ed__canvas {
    aspect-ratio: auto;
    height: clamp(128px, calc(100dvh - 220px), 184px);
  }
  .ed__canvas :deep(.cvw) {
    align-items: center;
    overflow-y: hidden;
  }
  .ed__desc {
    top: 2px;
    padding-block: 2px;
    max-height: 36px;
    overflow: auto;
  }
}
</style>
