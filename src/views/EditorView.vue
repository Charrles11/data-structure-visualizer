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
import {
  Play,
  ChevronDown,
  Terminal,
  CircleAlert,
  Eraser,
  FileCode2,
  Minus,
  Plus,
} from 'lucide-vue-next'
import VisualCanvas from '@/components/VisualCanvas.vue'
import FrameVariables from '@/components/FrameVariables.vue'
import { EDITOR_SPLIT as split, useEditorSplitPreference } from '@/editor/editorSplitPreference'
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
  { label: '并排', code: split.initial },
  { label: '代码优先', code: 70 },
  { label: '画布优先', code: 30 },
]
const { codeShare, draggingSplit, saveSplit, cancelSplit, endSplit } = useEditorSplitPreference()
const canvas = ref(null)
const mainEl = ref(null)
const animatingLayout = ref(false)
let layoutRevision = 0
let layoutRaf = 0
let pendingRestore = null

function clearLayoutSync() {
  layoutRevision++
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
  cancelSplit()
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

async function setLayout(share) {
  saveSplit(share)
  if (codeShare.value === share) return
  pendingRestore ??= canvas.value?.captureView()
  clearLayoutSync()
  const revision = layoutRevision
  if (reducedMotion.value || narrow.value || draggingSplit.value) {
    animatingLayout.value = false
    codeShare.value = share
    await nextTick()
    if (revision === layoutRevision) finishLayoutSync()
    return
  }
  animatingLayout.value = true
  codeShare.value = share
  await nextTick()
  if (revision !== layoutRevision || !animatingLayout.value) return
  // 只跟踪当前分栏动画。旧 transitionend 可能在下一次点击之后才送达。
  const transition = mainEl.value
    ?.getAnimations()
    .find((animation) => animation.transitionProperty === 'grid-template-columns')
  if (transition) {
    layoutRaf = requestAnimationFrame(pumpLayoutRestore)
    try {
      await transition.finished
    } catch (error) {
      if (error.name !== 'AbortError') throw error
    }
  }
  if (revision === layoutRevision) finishLayoutSync()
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
        codeShare.value = Math.round(
          Math.max(split.min, Math.min(split.max, (100 * left) / (left + right))),
        )
      }
    }
  }
  animatingLayout.value = false
  draggingSplit.value = true
  pendingRestore ??= canvas.value?.captureView()
}

async function onSplitChange() {
  if (!draggingSplit.value) saveSplit()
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
  endSplit()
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
// 预览只更新输出内容，不在拖动过程中开合面板。手动开合优先，下一次运行重新判断。
const consoleChoice = ref(null)
const consoleOpen = computed(() => consoleChoice.value ?? Boolean(player.frame?.output?.length))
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
  consoleChoice.value = null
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
  if (narrow.value) field.scrollIntoView({ block: 'nearest' })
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
      'input, textarea, select, button, a, summary, [contenteditable], [role="separator"], #ed-output',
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
  <div class="ed" :class="{ 'ed--reduced': reducedMotion }">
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
        <h1 class="ed__title">代码实验室</h1>
        <div class="ed__picker">
          <select :value="selectedSample" aria-label="选择示例" @change="pickSample">
            <option value="" disabled>当前草稿</option>
            <option v-for="s in samples" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
          <ChevronDown :size="14" class="ed__picker-ico" />
        </div>

        <div v-if="!narrow" class="ed__layouts" role="group" aria-label="编辑器布局">
          <button
            v-for="mode in layouts"
            :key="mode.code"
            type="button"
            :aria-pressed="codeShare === mode.code"
            :aria-label="mode.label"
            :title="`${mode.label} · 代码 ${mode.code}% · 画布 ${100 - mode.code}%`"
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
            <span>{{ mode.label }}</span>
          </button>
          <div class="ed__sizing">
            <button
              type="button"
              aria-label="减少代码宽度"
              title="减少代码宽度"
              :disabled="codeShare <= split.min"
              @mousedown.prevent
              @click="setLayout(Math.max(split.min, codeShare - split.step))"
            >
              <Minus :size="15" />
            </button>
            <span title="代码宽度">代码 {{ codeShare }}%</span>
            <button
              type="button"
              aria-label="增加代码宽度"
              title="增加代码宽度"
              :disabled="codeShare >= split.max"
              @mousedown.prevent
              @click="setLayout(Math.min(split.max, codeShare + split.step))"
            >
              <Plus :size="15" />
            </button>
          </div>
        </div>
        <button
          class="ed__btn ed__btn--ghost"
          aria-label="清空"
          title="清空代码"
          type="button"
          :disabled="!code"
          @click="requestReplacement({ code: '', sampleId })"
        >
          <Eraser :size="15" />
          <span>清空</span>
        </button>

        <button
          class="ed__btn ed__btn--run"
          type="button"
          title="运行代码 (Ctrl / ⌘ + Enter)"
          @click="run"
        >
          <Play :size="15" fill="currentColor" />
          <span>运行代码</span>
        </button>
      </header>

      <div
        v-if="narrow || dirty || undoDraft || canRestoreSuccess || storageMessage"
        class="ed__status"
      >
        <div v-if="narrow" class="ed__tabs" role="group" aria-label="代码实验视图">
          <button type="button" :aria-pressed="pane === 'code'" @click="showEditor">代码</button>
          <button type="button" :aria-pressed="pane === 'result'" @click="pane = 'result'">
            结果
          </button>
        </div>
        <span v-if="dirty" class="ed__stale" role="status">代码已改，重新运行后更新结果</span>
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
          <FileCode2 class="ed__dot" :size="16" aria-hidden="true" />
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
              aria-keyshortcuts="Control+Enter Meta+Enter"
              :aria-invalid="diagnostic?.error || undefined"
              @scroll="syncScroll"
              @keydown="onKey"
            />
          </div>
        </div>

        <div id="ed-keys" class="ed__sr">
          <span>Ctrl / ⌘ + Enter 运行 · Esc 后按 Tab 离开编辑器</span>
        </div>
      </section>

      <WorkbenchSplit
        v-if="!narrow"
        v-model="codeShare"
        :min="split.min"
        :max="split.max"
        :reset-value="split.initial"
        :step="split.step"
        label="调整代码和画布宽度"
        value-label="代码"
        preserve-focus
        @pointercancel.capture="cancelSplit"
        @drag-start="onSplitDragStart"
        @drag-end="onSplitDragEnd"
        @change="onSplitChange"
      />

      <!-- 结果面板在窄屏切换时保持挂载，保留缩放和滚动位置。 -->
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
          <div
            class="ed__canvas"
            :class="{ 'ed__canvas--linked': showList, 'ed__canvas--idle': !player.total }"
          >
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
              <template v-if="diagnostic?.error">修正代码后再运行</template>
              <template v-else>
                <svg
                  viewBox="0 0 120 68"
                  width="120"
                  height="68"
                  aria-hidden="true"
                  fill="currentColor"
                >
                  <rect x="3" y="38" width="18" height="26" rx="3" opacity=".24" />
                  <rect x="27" y="24" width="18" height="40" rx="3" />
                  <rect x="51" y="46" width="18" height="18" rx="3" opacity=".6" />
                  <rect x="75" y="15" width="18" height="49" rx="3" opacity=".24" />
                  <rect x="99" y="31" width="18" height="33" rx="3" opacity=".24" />
                  <path
                    d="M36 15a12 12 0 0 1 24 0v11m-5-5 5 5 5-5"
                    stroke="currentColor"
                    fill="none"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <p>运行后在这里查看数据变化</p>
              </template>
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
            <button
              class="ed__toggle"
              type="button"
              aria-label="输出"
              aria-controls="ed-output"
              :aria-expanded="consoleOpen"
              @click="consoleChoice = !consoleOpen"
            >
              <Terminal :size="16" aria-hidden="true" />
              输出
              <span v-if="logs.length">{{ logs.length }}</span>
              <ChevronDown :size="16" aria-hidden="true" />
            </button>
            <div
              v-show="consoleOpen"
              id="ed-output"
              class="ed__log"
              tabindex="0"
              role="region"
              aria-label="执行输出"
            >
              <div v-if="!logs.length" class="ed__log-empty">
                {{
                  diagnostic?.error || (player.atEnd && player.total)
                    ? '本次运行没有输出'
                    : '执行到 console.log 时显示输出'
                }}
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
      <p>按 Ctrl / ⌘ + Enter 运行。先按 Esc，再按 Tab，可移出编辑器。</p>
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
  background: var(--directory-bg);
  --border: var(--directory-line);
  --border-soft: var(--directory-line);
  --text3: var(--directory-sub);
  --code-bg: var(--directory-bg);
  min-height: 0;
}

/* ---------------- 顶部工具条 ---------------- */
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
  gap: 10px;
  padding: 14px var(--directory-edge);
}
.ed__title {
  margin: 0 10px 0 0;
  font-size: 19px;
  font-weight: 680;
  color: var(--text1);
}
.ed__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.ed__picker {
  position: relative;
  display: flex;
  align-items: center;
}

.ed__picker select {
  appearance: none;
  height: 38px;
  padding: 0 32px 0 13px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--directory-bg);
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
  height: 38px;
  padding: 0 14px;
  border-radius: 8px;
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
  padding: 0 10px;
  color: var(--directory-sub);
}
.ed__btn--ghost:hover,
.ed__toggle:hover {
  background: var(--directory-field);
  color: var(--text1);
}
.ed__btn--run {
  background: var(--primary);
  color: var(--on-primary);
  font-weight: 600;
}
.ed__btn--run:hover {
  background: var(--primary-deep);
}
.ed__layouts,
.ed__sizing,
.ed__layouts button {
  display: flex;
  align-items: center;
}
.ed__layouts {
  margin: 0 auto;
  gap: 3px;
  color: var(--directory-sub);
  font-size: 13px;
}
.ed__layouts button {
  justify-content: center;
  gap: 6px;
  min-width: 38px;
  min-height: 38px;
  border-radius: 7px;
  padding: 0 10px;
  transition:
    background-color 140ms,
    color 140ms;
}
.ed__layouts button:enabled:hover {
  background: var(--directory-field);
  color: var(--text1);
}
.ed__layouts [aria-pressed='true'] {
  color: var(--primary-deep);
  background: var(--primary-soft);
}
.ed__sizing {
  position: relative;
  margin-left: 8px;
  padding-left: 8px;
  font-variant-numeric: tabular-nums;
}
.ed__sizing::before {
  content: '';
  position: absolute;
  left: 0;
  height: 18px;
  border-left: 1px solid var(--border);
}
.ed__sizing button:disabled {
  opacity: 0.4;
}
@media (max-width: 1120px) {
  .ed__layouts button span {
    display: none;
  }
}
@media (pointer: coarse) {
  .ed__layouts button {
    min-width: 44px;
    min-height: 44px;
  }
}

/* ---------------- 主体两栏 ---------------- */
.ed__main {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  grid-template-columns: minmax(0, var(--code-share)) 12px minmax(0, var(--view-share));
  column-gap: 0;
  row-gap: 10px;
  padding: 0 var(--directory-edge) 14px;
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
  padding: 0 var(--directory-edge) 8px;
  color: var(--text2);
  font-size: 0.83rem;
}
.ed__stale {
  color: var(--text1);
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
}
.ed__text-action:hover {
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
  border-radius: 12px;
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
  color: var(--primary-deep);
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
  font-size: 14px;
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

/* 画布使用剩余空间，输出和变量按实际内容占用高度。 */
.ed__pane--viz {
  overflow-y: auto;
}
.ed__view {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 180px;
}
.ed__info {
  flex: none;
  border-top: 1px solid var(--border);
}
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
  flex: 1;
  overflow: hidden;
  background-color: color-mix(in srgb, var(--am-bg) 48%, var(--directory-bg));
  background-image: radial-gradient(
    circle,
    color-mix(in srgb, var(--directory-sub) 15%, transparent) 0.8px,
    transparent 1px
  );
  background-size: 20px 20px;
  background-position: center;
}
.ed__canvas :deep(.cv__idx) {
  fill: var(--cv-ink-82);
}
.ed__canvas--idle {
  background-color: var(--directory-bg);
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
  inset: 0;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 16px;
  padding: 0 12px;
  text-align: center;
  color: var(--directory-sub);
  font-size: 14px;
}
.ed__blank svg {
  color: var(--primary);
}
.ed__blank p {
  margin: 0;
}
.ed__noarr {
  top: 18%;
  font-size: 13px;
  overflow-wrap: anywhere;
  color: var(--cv-ink);
}
.ed__toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 0 14px;
  color: var(--directory-sub);
  font-size: 13px;
  font-weight: 550;
  transition: background-color 140ms ease;
}
.ed__toggle span {
  font-variant-numeric: tabular-nums;
  color: var(--primary-deep);
}
.ed__toggle svg:last-child {
  margin-left: auto;
  transition: transform 160ms ease-out;
}
.ed__toggle[aria-expanded='true'] svg:last-child {
  transform: rotate(180deg);
}
.ed__log {
  max-height: clamp(58px, 12dvh, 140px);
  overflow: auto;
  padding: 4px 14px 10px;
  font: 13px/20px var(--font-mono);
  color: var(--code-text);
}
.ed__log-empty {
  font: 13px/20px var(--font-sans);
  color: var(--directory-sub);
}
.ed:not(.ed--reduced) .ed__log {
  animation: console-reveal 150ms ease-out;
}
@keyframes console-reveal {
  from {
    opacity: 0;
    transform: translateY(-3px);
  }
}
.ed--reduced :is(.ed__toggle, .ed__toggle svg, .ed__btn, .ed__layouts button, .ed__gutter-inner) {
  transition: none;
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
}

/* ---------------- 编辑器布局 ---------------- */
@media (min-width: 901px) {
  .ed__pane--code,
  .ed__pane--viz {
    container-type: inline-size;
  }
  .ed__view {
    min-height: min(230px, 34vh);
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
  }
  @container (max-width: 260px) {
    .ed__file:has(.line-picker) strong {
      display: none;
    }
  }
}

@media (max-width: 900px) {
  .ed__title {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .ed__bar {
    gap: 6px;
    padding: 8px 12px 2px;
    min-width: 0;
  }
  .ed__picker {
    flex: 1;
    min-width: 0;
  }
  .ed__picker select {
    width: 100%;
    height: 42px;
  }
  .ed__btn {
    flex: none;
    height: 42px;
    padding: 0 12px;
  }
  .ed__btn--ghost span {
    display: none;
  }
  .ed__status {
    padding: 4px 12px 8px;
    gap: 2px 10px;
    font-size: 13px;
  }
  .ed__tabs {
    flex: none;
    gap: 0;
    padding: 0;
    background: none;
  }
  .ed:not(.ed--reduced) .ed__pane {
    animation: pane-enter 140ms ease-out;
  }
  @keyframes pane-enter {
    from {
      opacity: 0.5;
    }
  }
  .ed:not(.ed--reduced) .ed__tabs button {
    transition:
      color 140ms ease,
      border-color 140ms ease;
  }
  .ed__tabs button {
    min-height: 40px;
    padding-inline: 12px;
    border-radius: 0;
    border-bottom: 2px solid transparent;
  }
  .ed__tabs [aria-pressed='true'] {
    color: var(--primary-deep);
    border-color: currentColor;
    background: none;
  }
  .ed__main {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    transition: none;
    overflow: auto;
    gap: 8px;
    padding: 0 12px 8px;
  }
  .ed__main--diagnostic {
    grid-template-rows: max-content minmax(200px, 1fr);
  }
  .ed__diagnostic {
    max-height: none;
    padding: 8px 10px;
  }
  .ed__diagnostic h2 {
    flex-wrap: wrap;
    font-size: 14px;
  }
  .ed__diagnostic .ed__text-action {
    margin-right: 8px;
    min-height: 38px;
  }
  .ed__diagnostic summary {
    min-height: 32px;
  }
  .ed__pane--code {
    min-height: 168px;
  }
  .ed__view {
    min-height: 152px;
  }
  .ed__view:has(.ed__canvas--linked) {
    min-height: 220px;
  }
  .ed__trace {
    overflow-x: auto;
  }
  .ed__trace span {
    flex: none;
  }
  .ed__canvas:not(.ed__canvas--linked) .ed__desc {
    max-height: 28%;
    overflow: auto;
    overflow-wrap: anywhere;
    top: 4px;
    left: 4px;
    right: 4px;
    padding: 4px 8px;
  }
  .ed__canvas :deep(.cv:not(.cv--wide, .cv--editor) .cv__val) {
    font-size: 40px;
  }
  .ed__canvas :deep(.cv:not(.cv--wide, .cv--editor) .cv__idx) {
    font-size: 32px;
    transform: translateY(12px);
  }
  .ed__canvas :deep(.cv:not(.cv--wide, .cv--editor) .cv__ptrArrow) {
    transform: translateY(50px);
  }
  .ed__canvas :deep(.cv:not(.cv--wide, .cv--editor) .cv__ptr) {
    font-size: 32px;
    transform: translateY(66px);
  }
  /* 窄屏文本域按实际宽度折行，定位错误时同步计算换行高度。 */
  .ed__pre,
  .ed__ta {
    padding: 10px 12px;
    font-size: 14px;
    line-height: 22px;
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
  .ed__diagnostic {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0 14px;
  }
  .ed__diagnostic p {
    flex: 1 1 236px;
  }
  .ed__tools {
    display: flex;
    flex: none;
    align-items: center;
    padding: 4px 10px;
    gap: 10px;
  }
  .ed__bar {
    flex: 1;
    padding: 0;
  }
  .ed__status {
    flex: 0 1 auto;
    max-width: 47%;
    padding: 0;
    min-width: 0;
    overflow-x: auto;
    flex-wrap: nowrap;
    white-space: nowrap;
  }
  .ed__pane--viz {
    display: grid;
    grid-template-rows: minmax(112px, 1fr);
    grid-template-columns: minmax(0, 1fr) clamp(170px, 30%, 280px);
  }
  .ed__info {
    min-width: 0;
    border-top: 0;
    border-left: 1px solid var(--border);
    overflow: auto;
  }
  .ed__view,
  .ed__view:has(.ed__canvas--linked) {
    min-height: 112px;
  }
  .ed__canvas:not(.ed__canvas--linked) .ed__desc {
    right: 43%;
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
  /* 三个普通节点至少占 249px。说明列给剩余空间，长链仍可横向滚动。 */
  .ed__pane--viz:has(.ed__canvas--linked) {
    grid-template-columns: minmax(0, 1fr) clamp(136px, 25%, 240px);
    --caption-width: clamp(120px, 100% - 252px, 41%);
  }
  .ed__view:has(.ed__canvas--linked) .ed__trace {
    max-width: var(--caption-width);
    left: 0;
    right: auto;
    border-radius: 0 0 10px 0;
  }
  .ed__canvas--linked .ed__diagram {
    inset: 0 0 0 var(--caption-width);
  }
  .ed__trace + .ed__canvas--linked.ed__canvas .ed__desc {
    top: 36px;
    right: calc(100% - var(--caption-width));
    left: 4px;
    padding: 2px 4px;
    line-height: 16px;
    max-height: min(38px, 100% - 72px);
  }
  .ed__canvas--linked .ed__delta {
    right: calc(100% - var(--caption-width));
    left: 8px;
    text-align: left;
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
  .ed__canvas :deep(.cvw) {
    align-items: safe center;
  }
  .ed__desc {
    top: 2px;
    padding-block: 2px;
    max-height: 36px;
    overflow: auto;
  }
}

/* 小屏同时展示变量和输出时，将第一条日志放在开关旁。 */
@media (max-width: 539px) and (max-height: 610px),
  (min-width: 540px) and (max-width: 720px) and (max-height: 360px) {
  .ed__console:has([aria-expanded='true']) {
    display: flex;
    align-items: start;
  }
  .ed__toggle[aria-expanded='true'] {
    width: auto;
    flex: none;
    padding-inline: 8px;
    gap: 4px;
  }
  .ed__toggle[aria-expanded='true'] span {
    display: none;
  }
  .ed__log {
    flex: 1;
    min-width: 0;
    padding: 10px 6px;
  }
  .ed__log-i {
    min-width: 10px;
  }
  .ed__canvas :deep(.cv:not(.cv--wide, .cv--editor) .cv__val) {
    font-size: 54px;
    transform: translateY(9px);
  }
  .ed__canvas :deep(.cv:not(.cv--wide, .cv--editor) .cv__idx) {
    font-size: 40px;
    transform: translateY(16px);
  }
}
@media (min-width: 540px) and (max-width: 720px) and (max-height: 360px) {
  .ed__tools {
    padding-block: 2px;
  }
  .ed__main {
    padding-bottom: 2px;
  }
}
</style>
