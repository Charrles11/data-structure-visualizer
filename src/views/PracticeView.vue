<script setup>
import PracticeExercises, { exerciseOrder } from '@/components/PracticeExercises.vue'
import { browserStorage } from '../lib/appStorage.js'
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  Trash2,
  Timer,
  Flame,
  Layers,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleDashed,
  CircleX,
  ListChecks,
  Target,
  RotateCcw,
  Play,
  Sparkles,
  ArrowRight,
  CircleHelp,
  ChartNoAxesColumn,
  ChevronDown,
} from 'lucide-vue-next'
import { allAlgorithms, categories, findAlgorithm } from '@/data/algorithms'
import { catIcon } from '@/lib/catIcons'
import { useUiStore } from '@/stores/ui'
import { isLessonStorageKey, useRecordsStore } from '@/stores/records'

import { isAnswerStorageKey, isPracticeAnswer, useAnswerStore } from '@/practice/answerRecords'
import { answerLocation, graphContext, isDemo, summarizeAnswers } from '@/practice/quizSummary'

const router = useRouter()
const store = useRecordsStore()
const answerStore = useAnswerStore()
const clearDialog = ref(null)
const clearTrigger = ref(null)
const recordsHeading = ref(null)
const retryHeading = ref(null)
const ui = useUiStore()
const rows = ref(null)

function retryLocation(record, retry = false) {
  return { ...answerLocation(record, retry), state: { practiceReturn: { section: 'retry' } } }
}

const catFilter = ref('all')
const statusFilter = ref('all')
const courseFilter = ref('all')
const sortBy = ref('recent')
const page = ref(1)
const PAGE_SIZE = 6
const courseChoices = computed(() => {
  const available = new Map()
  for (const r of allRecords.value) {
    if (catFilter.value !== 'all' && catFilter.value !== r.categoryName) continue
    const name = courseNames.get(r.algoKey) || r.algoName
    available.set(r.algoKey, name)
  }
  return [...available].sort((a, b) => a[1].localeCompare(b[1], 'zh-Hans-CN'))
})
const courseNames = new Map(
  allAlgorithms.map((item) => [item.slug, item.name.replaceAll('-', ' · ')]),
)
function resetFilters() {
  catFilter.value = statusFilter.value = courseFilter.value = 'all'
  sortBy.value = 'recent'
  resetPage()
}
function changeCategory() {
  courseFilter.value = 'all'
  resetPage()
}
function reconcileFilters() {
  if (
    courseFilter.value !== 'all' &&
    !courseChoices.value.some(([slug]) => slug === courseFilter.value)
  )
    courseFilter.value = 'all'
  page.value = Math.min(page.value, totalPages.value)
}

const nav = ref(null)
const start = ref(null)
const onlyUnsolved = ref(false)
const details = ref(null)
const statsHeading = ref(null)
const showEmpty = ref(false)
const section = ref('start')
const scoring = ref(false)
const scoringTrigger = ref(null)
function closeScoring() {
  scoring.value = false
  scoringTrigger.value?.focus()
}

// 每个入口都落在真实分区，键盘、浏览器查找和直接滚动使用同一份内容。
async function jump(key) {
  if (key === 'retry') showEmpty.value = true
  if (key === 'stats') details.value.open = true
  await nextTick()
  const target = {
    start: start.value,
    retry: retryHeading.value,
    records: recordsHeading.value,
    stats: statsHeading.value,
  }[key]
  if (!target) return
  section.value = key
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'start', behavior: 'instant' })
}
function syncSection() {
  if (!nav.value) return
  // 短列表无法滚到页顶，记录行移到阅读区就应切换导航。
  const top = nav.value.getBoundingClientRect().bottom
  const edge = top + Math.min(180, window.innerHeight * 0.22)
  const reached = (el) => el?.offsetHeight && el.getBoundingClientRect().top <= edge
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
  // 零错题时两个标题会同时入屏，优先保留用户刚跳到的标题。
  const focusedRetry =
    document.activeElement === retryHeading.value &&
    retryHeading.value.getBoundingClientRect().top >= top - 1
  if (focusedRetry && (reached(retryHeading.value) || atEnd)) section.value = 'retry'
  else if (atEnd && details.value.open && document.activeElement !== recordsHeading.value)
    section.value = 'stats'
  else if (reached(recordsHeading.value) || atEnd) section.value = 'records'
  else if (reached(retryHeading.value)) section.value = 'retry'
  else section.value = 'start'
}
// 还原题目会构造演示轨迹，只在当前页或筛选条件变化时计算一次。
const displayedRows = computed(() =>
  paged.value.map((record) => ({ record, to: recordTarget(record) })),
)
function recordTarget(record) {
  const target = recordLocation(record)
  if (!target) return null
  const practiceReturn = {
    id: record.id,
    category: catFilter.value,
    status: statusFilter.value,
    course: courseFilter.value,
    sort: sortBy.value,
    page: page.value,
  }
  return { ...target, state: { practiceReturn } }
}
async function restoreExercise(saved) {
  onlyUnsolved.value = saved.filtered === true
  await nextTick()
  const links = [...(start.value?.querySelectorAll('[data-task]') ?? [])]
  // 答对的题会从筛选结果消失，继续选中原题之后的第一道可见题。
  const index = exerciseOrder.indexOf(saved.task)
  const target = links.find((link) => exerciseOrder.indexOf(link.dataset.task) >= index) || links[0]
  if (!target) return
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'center', behavior: 'instant' })
}
async function restoreRecord(saved) {
  catFilter.value = saved.category
  statusFilter.value = saved.status
  courseFilter.value = saved.course
  sortBy.value = saved.sort
  page.value = saved.page
  reconcileFilters()
  const index = filtered.value.findIndex((item) => item.id === saved.id)
  if (index < 0) return jump('records')
  page.value = Math.floor(index / PAGE_SIZE) + 1
  await nextTick()
  const link = rows.value?.children[index % PAGE_SIZE]?.querySelector('.row__link')
  if (!link) return jump('records')
  section.value = 'records'
  link.focus({ preventScroll: true })
  link.scrollIntoView({ block: 'center', behavior: 'instant' })
}

async function syncRecords(event) {
  if (event.storageArea !== browserStorage()) return
  if (!isAnswerStorageKey(event.key) && !isLessonStorageKey(event.key)) return
  const focused = document.activeElement
  const inReview = focused?.closest('.pv__review, .pv__continue')
  const inRow = rows.value?.contains(focused)
  const inExercises = start.value?.contains(focused)
  if (isAnswerStorageKey(event.key)) answerStore.load()
  if (isLessonStorageKey(event.key)) store.load()
  reconcileFilters()
  await nextTick()
  if (focused?.isConnected || document.activeElement !== document.body) return
  if (inReview) jump('retry')
  else if (inRow) jump('records')
  else if (inExercises) jump('start')
}

onMounted(() => {
  store.load()
  answerStore.load()
  window.addEventListener('storage', syncRecords)
  window.addEventListener('scroll', syncSection, { passive: true })
  window.addEventListener('resize', syncSection)
  const saved = ui.practiceReturn
  ui.practiceReturn = null
  const history = router.options.history
  if (history.state?.practiceSection === 'records') {
    // “查看作答记录”仅首次进入定位到明细，后退时尊重后来选择的筛选项。
    history.replace(router.currentRoute.value.fullPath, { practiceSection: null })
    jump('records')
  } else if (saved?.section === 'retry') jump('retry')
  else if (saved?.section === 'exercises') restoreExercise(saved)
  else if (saved) restoreRecord(saved)
})
onUnmounted(() => {
  window.removeEventListener('storage', syncRecords)
  window.removeEventListener('scroll', syncSection)
  window.removeEventListener('resize', syncSection)
})

const allRecords = computed(() => [...answerStore.records, ...store.records])
const activeRecords = computed(() => allRecords.value.filter((record) => !isDemo(record)))
const totalSeconds = computed(() =>
  activeRecords.value.reduce((sum, record) => sum + record.seconds, 0),
)
const streakDays = computed(() => {
  const days = new Set(activeRecords.value.map((record) => record.date))
  const current = new Date()
  let streak = 0
  while (days.has(dayKey(current))) {
    streak += 1
    current.setDate(current.getDate() - 1)
  }
  return streak
})

const catIdOf = computed(() => {
  const m = new Map()
  categories.forEach((c) => {
    m.set(c.name, c.id)
    m.set(c.id, c.id)
  })
  return m
})

const filtered = computed(() => {
  let arr = allRecords.value
  if (catFilter.value !== 'all') arr = arr.filter((r) => r.categoryName === catFilter.value)
  if (courseFilter.value !== 'all') arr = arr.filter((r) => r.algoKey === courseFilter.value)
  if (statusFilter.value !== 'all') {
    arr = arr.filter((record) =>
      isPracticeAnswer(record)
        ? statusFilter.value === (record.correct ? 'correct' : 'wrong')
        : statusFilter.value === (record.finished ? 'done' : 'doing'),
    )
  }
  if (sortBy.value === 'recent') {
    const time = (r) =>
      Number.isFinite(r.savedAt) ? r.savedAt : Date.parse(r.date + 'T' + r.time) || 0
    arr = [...arr].sort((a, b) => Number(isDemo(a)) - Number(isDemo(b)) || time(b) - time(a))
  } else if (sortBy.value === 'long') {
    arr = [...arr].sort((a, b) => b.seconds - a.seconds)
  } else if (sortBy.value === 'algo') {
    arr = [...arr].sort((a, b) => a.algoName.localeCompare(b.algoName, 'zh-Hans-CN'))
  }
  return arr
})

const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)))

const paged = computed(() => {
  const p = Math.min(page.value, totalPages.value)
  return filtered.value.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE)
})

const catNames = computed(() => ['all', ...categories.map((c) => c.name)])

/* ── 看板数据 ── */

/** 最近 7 天：按天聚合总时长（秒），今天在最右 */
const week = computed(() => {
  const map = new Map()
  activeRecords.value.forEach((r) => {
    map.set(r.date, (map.get(r.date) || 0) + (r.seconds || 0))
  })
  const out = []
  const d = new Date()
  for (let i = 6; i >= 0; i--) {
    const day = new Date(d)
    day.setDate(d.getDate() - i)
    const key = dayKey(day)
    out.push({
      key,
      label: `${day.getMonth() + 1}/${day.getDate()}`,
      weekday: '日一二三四五六'[day.getDay()],
      seconds: map.get(key) || 0,
      isToday: i === 0,
    })
  }
  const max = Math.max(1, ...out.map((o) => o.seconds))
  return { days: out, max, total: out.reduce((a, o) => a + o.seconds, 0) }
})

/** 分类分布：按总时长降序 */
const dist = computed(() => {
  const map = new Map()
  activeRecords.value.forEach((r) => {
    const cur = map.get(r.categoryName) || { name: r.categoryName, seconds: 0, count: 0 }
    cur.seconds += r.seconds || 0
    cur.count += 1
    map.set(r.categoryName, cur)
  })
  const list = [...map.values()].sort((a, b) => b.seconds - a.seconds)
  const max = Math.max(1, ...list.map((l) => l.seconds))
  return list.map((l) => ({
    ...l,
    pct: Math.round((l.seconds / max) * 100),
    icon: catIcon(catIdOf.value.get(l.name) || ''),
  }))
})

function dayKey(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function fmt(sec) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m ? `${m} 分 ${s} 秒` : `${s} 秒`
}

function fmtShort(sec) {
  if (sec < 60) return `${sec} 秒`
  return `${Math.round(sec / 60)} 分`
}

function resetPage() {
  page.value = 1
}

function showWrongRecords() {
  resetFilters()
  statusFilter.value = 'wrong'
  jump('records')
}

async function changePage(offset) {
  page.value = Math.max(1, Math.min(totalPages.value, page.value + offset))
  await nextTick()
  const first = rows.value?.querySelector('.row__link, .row__del')
  ;(first ?? recordsHeading.value)?.focus()
}

async function del(record) {
  const index = paged.value.indexOf(record)
  if (isPracticeAnswer(record)) answerStore.remove(record.id)
  else store.remove(record.id)
  reconcileFilters()
  await nextTick()
  const buttons = rows.value?.querySelectorAll('.row__del')
  const next = buttons?.[Math.min(index, buttons.length - 1)]
  ;(next ?? recordsHeading.value)?.focus()
}

const canClear = computed(() => allRecords.value.length > 0 || store.started.size > 0)
function requestClearAll() {
  if (!canClear.value || clearDialog.value.open) return
  clearDialog.value.returnValue = ''
  clearDialog.value.showModal()
}

function submitClear(event) {
  // 离页可能早于 dialog 的 close 事件，确认时就要写完记录。
  if (event.submitter?.value !== 'clear') return
  answerStore.clear()
  store.clear()
  ui.clearBasicLessons()
  resetFilters()
}

function finishClear(event) {
  if (event.currentTarget.returnValue === 'clear') recordsHeading.value?.focus()
  else clearTrigger.value?.focus()
}

const quizStats = computed(() => summarizeAnswers(answerStore.records))
const pendingRetries = computed(() => quizStats.value.pending)
// 同课不同输入仍是各自的题，只调整展示顺序，保留组内最近作答优先。
const retryGroups = computed(() => {
  const groups = new Map()
  for (const record of pendingRetries.value) {
    if (!groups.has(record.algoKey)) groups.set(record.algoKey, [])
    groups.get(record.algoKey).push(record)
  }
  return groups
})
const metrics = computed(() => [
  { label: '完成演示', value: store.actual.filter((r) => r.finished).length, icon: Play },
  { label: '累计提交', value: quizStats.value.submitted, icon: ListChecks },
  { label: '答对次数', value: quizStats.value.correct, icon: CircleCheck },
  { label: '首次正确率', value: quizStats.value.firstRate, icon: Target },
  { label: '待复习题数', value: pendingRetries.value.length, icon: RotateCcw },
  { label: '真实记录', value: activeRecords.value.length, icon: Layers },
  { label: '学习时长', value: fmtShort(totalSeconds.value), icon: Timer },
  { label: '连续学习', value: streakDays.value + ' 天', icon: Flame },
])

function answerPosition(record) {
  return record.kind === 'bfs-answer'
    ? '第 ' + record.step + ' 步'
    : '第 ' + (record.step + 1) + ' 帧'
}

function recordLocation(record) {
  if (isPracticeAnswer(record)) return answerLocation(record)
  const cat = categories.find((category) => category.name === record.categoryName)
  return cat && findAlgorithm(cat.id, record.algoKey)
    ? { name: 'workbench', params: { category: cat.id, slug: record.algoKey } }
    : null
}
</script>

<template>
  <div class="pv container" :class="{ 'pv--still': ui.reduceMotion }">
    <header class="pv__head">
      <h1 class="pv__title">练习与记录</h1>
      <RouterLink
        v-if="pendingRetries.length"
        class="pv__continue"
        :to="retryLocation(pendingRetries[0], true)"
        :title="pendingRetries[0].algoName"
      >
        <RotateCcw :size="16" aria-hidden="true" />继续上次错题<ArrowRight
          :size="16"
          aria-hidden="true"
        />
      </RouterLink>
    </header>

    <nav class="pv__nav" ref="nav" aria-label="练习页导航">
      <button :aria-current="section === 'start' ? 'location' : undefined" @click="jump('start')">
        选题 <span>{{ exerciseOrder.length }}</span>
      </button>
      <button :aria-current="section === 'retry' ? 'location' : undefined" @click="jump('retry')">
        错题 <span>{{ pendingRetries.length }}</span>
      </button>
      <button
        :aria-current="section === 'records' ? 'location' : undefined"
        @click="jump('records')"
      >
        记录
      </button>
      <button :aria-current="section === 'stats' ? 'location' : undefined" @click="jump('stats')">
        <ChartNoAxesColumn :size="16" aria-hidden="true" />统计
      </button>
    </nav>
    <section ref="start" tabindex="-1" aria-labelledby="practice-start" class="pv__start">
      <h2 id="practice-start" class="pv__sr">开始练习</h2>
      <PracticeExercises v-model:filtered="onlyUnsolved" :answers="answerStore.records" />
    </section>

    <section
      v-show="pendingRetries.length || showEmpty || quizStats.submitted"
      class="pv__review"
      aria-labelledby="practice-retry"
    >
      <header class="section-line">
        <h2 id="practice-retry" tabindex="-1" ref="retryHeading" aria-describedby="retry-status">
          错题回练
        </h2>
        <button v-if="pendingRetries.length" class="pv__retry-filter" @click="showWrongRecords">
          在记录中查看错题<ArrowRight :size="15" aria-hidden="true" />
        </button>
      </header>
      <p id="retry-status" role="status" :class="{ pv__sr: pendingRetries.length }">
        {{
          pendingRetries.length
            ? '还有 ' + pendingRetries.length + ' 道错题待回练'
            : '暂无待回练的错题'
        }}
      </p>
      <ul
        v-for="[slug, group] of retryGroups"
        :key="slug"
        class="pv__retries"
        :aria-label="courseNames.get(slug)"
      >
        <li v-for="(record, index) in group" :key="record.id">
          <div class="pv__retry-title" :id="'retry-' + slug + '-' + index">
            <strong>{{ record.algoName }}</strong>
            <small
              ><template v-if="record.kind === 'bfs-answer'"
                >{{ graphContext(record.input) }} · </template
              >{{ record.values }}</small
            >
            <small
              >你的选择 <b>{{ record.selected }}</b> · 正确答案 <b>{{ record.answer }}</b></small
            >
          </div>
          <div class="pv__review-links">
            <RouterLink
              :aria-describedby="'retry-' + slug + '-' + index"
              :to="retryLocation(record, true)"
              >再做一次</RouterLink
            >
            <RouterLink
              :aria-describedby="'retry-' + slug + '-' + index"
              :to="retryLocation(record)"
              >看当时的步骤</RouterLink
            >
          </div>
        </li>
      </ul>
    </section>

    <dialog
      ref="clearDialog"
      class="pv__confirm"
      aria-labelledby="clear-records-title"
      aria-describedby="clear-records-description"
      @close="finishClear"
    >
      <form method="dialog" @submit="submitClear">
        <h2 id="clear-records-title">清空全部记录？</h2>
        <p id="clear-records-description">
          将清空这台设备上的
          {{ allRecords.length }}
          条演示和作答记录，并重置基础演示的学习状态、输入和共享树草稿。引导课续学位置会保留。清空后无法恢复。
        </p>
        <div class="pv__confirm-actions">
          <button type="submit" value="cancel" autofocus>取消</button>
          <button type="submit" value="clear" class="pv__confirm-clear">确认清空</button>
        </div>
      </form>
    </dialog>

    <!-- 明细 -->
    <section class="list">
      <header class="list__head">
        <div class="section-line">
          <h2 ref="recordsHeading" tabindex="-1">全部记录</h2>
          <button
            ref="scoringTrigger"
            aria-controls="scoring-rules"
            :aria-expanded="scoring"
            @click="scoring = !scoring"
            @keydown.esc="closeScoring"
          >
            <CircleHelp :size="16" aria-hidden="true" />计分说明
          </button>
        </div>
        <p id="scoring-rules" v-show="scoring">
          单步或播放到末尾计一次演示，重播不重复计数。示例不计入统计。每种输入单独计题，首次正确率取保留的首次作答，最近一次答错的题进入回练。后台停留和回看不计时。
        </p>
        <div class="pv__filters">
          <label class="pv__group">
            <span class="pv__sr">分类</span>
            <select v-model="catFilter" class="pv__select" @change="changeCategory">
              <option value="all">全部分类</option>
              <option v-for="n in catNames.slice(1)" :key="n" :value="n">{{ n }}</option>
            </select>
          </label>
          <label class="pv__group">
            <span class="pv__sr">状态</span>
            <select v-model="statusFilter" class="pv__select" @change="resetPage">
              <option value="all">全部状态</option>
              <option value="done">演示已完成</option>
              <option value="doing">演示未完成</option>
              <option value="correct">答对</option>
              <option value="wrong">答错</option>
            </select>
          </label>
          <label class="pv__group">
            <span class="pv__sr">课程</span>
            <select v-model="courseFilter" class="pv__select" @change="resetPage">
              <option value="all">全部课程</option>
              <option v-for="[slug, name] in courseChoices" :key="slug" :value="slug">
                {{ name }}
              </option>
            </select>
          </label>
          <label class="pv__group">
            <span class="pv__sr">排序</span>
            <select v-model="sortBy" class="pv__select" @change="resetPage">
              <option value="recent">最近优先</option>
              <option value="long">耗时最长</option>
              <option value="algo">按算法名</option>
            </select>
          </label>
        </div>
      </header>

      <p role="status" aria-live="polite" aria-atomic="true" class="pv__sr" id="records-page">
        第 {{ Math.min(page, totalPages) }} 页，共 {{ totalPages }} 页，筛选后
        {{ filtered.length }} 条记录
      </p>
      <div ref="rows" v-if="paged.length" class="rows">
        <div v-for="({ record: r, to }, index) in displayedRows" :key="r.id" class="row">
          <span class="row__ico">
            <component :is="catIcon(catIdOf.get(r.categoryName))" :size="15" />
          </span>
          <div class="row__algo">
            <strong :id="'lesson-' + index">{{ r.algoName }}</strong>
            <span
              >{{ to && r.kind === 'bfs-answer' ? graphContext(r.input) : r.categoryName }} ·
              <template v-if="isDemo(r)">示例</template>
              <template v-else-if="isPracticeAnswer(r)"
                >作答<template v-if="to"> · {{ answerPosition(r) }}</template></template
              >
              <template v-else>演示</template>
            </span>
            <span v-if="isPracticeAnswer(r)">选择 {{ r.selected }} · 正确答案 {{ r.answer }}</span>
          </div>
          <code class="row__vals" :id="'values-' + index">{{ r.values }}</code>
          <span class="row__dur">{{ fmt(r.seconds) }}</span>
          <span class="row__time"
            >{{ r.date }}<i>{{ r.time }}</i></span
          >
          <span
            v-if="isPracticeAnswer(r)"
            class="row__status"
            :class="r.correct ? 'is-done' : 'is-wrong'"
          >
            <CircleCheck v-if="r.correct" :size="13" />
            <CircleX v-else :size="13" />
            {{ r.correct ? '答对' : '答错' }}
          </span>
          <span v-else class="row__status" :class="{ 'is-done': r.finished }">
            <CircleCheck v-if="r.finished" :size="13" />
            <CircleDashed v-else :size="13" />
            {{ r.finished ? '已完成' : '未完成' }}
          </span>
          <RouterLink
            v-if="to"
            class="row__link"
            :aria-describedby="'lesson-' + index + ' values-' + index"
            :to="to"
          >
            {{ isPracticeAnswer(r) ? '看当时的步骤' : '打开演示' }}
          </RouterLink>
          <button
            class="row__del"
            type="button"
            title="删除这条记录"
            :aria-label="'删除记录 · ' + r.algoName + ' ' + r.date + ' ' + r.time"
            @click="del(r)"
          >
            <Trash2 :size="13" />
          </button>
        </div>
      </div>

      <div v-else class="pv__empty">
        <span class="pv__empty-ico"><Layers :size="22" /></span>
        <p>{{ allRecords.length ? '没有符合筛选条件的记录' : '还没有练习记录' }}</p>
        <button v-if="allRecords.length" class="pv__empty-btn" @click="resetFilters">
          清除筛选
        </button>
        <button v-else class="pv__empty-btn" @click="jump('start')">去选题</button>
      </div>

      <nav v-if="filtered.length > PAGE_SIZE" class="pager" aria-label="记录分页">
        <button
          type="button"
          class="pager__btn"
          aria-describedby="records-page"
          :disabled="page <= 1"
          aria-label="上一页"
          @click="changePage(-1)"
        >
          <ChevronLeft :size="14" />
        </button>
        <span class="pager__text">{{ Math.min(page, totalPages) }} / {{ totalPages }}</span>
        <button
          type="button"
          class="pager__btn"
          aria-describedby="records-page"
          :disabled="page >= totalPages"
          aria-label="下一页"
          @click="changePage(1)"
        >
          <ChevronRight :size="14" />
        </button>
      </nav>
      <div class="pv__manage" role="group" aria-label="记录管理">
        <button type="button" class="pv__reset" @click="store.reset()">
          <Sparkles :size="15" aria-hidden="true" />恢复示例数据
        </button>
        <button
          ref="clearTrigger"
          type="button"
          class="pv__clear"
          :disabled="!canClear"
          @click="requestClearAll"
        >
          <Trash2 :size="15" aria-hidden="true" />清空全部
        </button>
      </div>
    </section>
    <details class="pv__statistics" ref="details">
      <summary ref="statsHeading">学习统计<ChevronDown :size="18" aria-hidden="true" /></summary>
      <div class="pv__insights">
        <div class="pv__kpis">
          <div v-for="item in metrics" :key="item.label" class="kpi">
            <span class="kpi__ico"
              ><component :is="item.icon" :size="16" aria-hidden="true"
            /></span>
            <strong>{{ item.value }}</strong>
            <span class="kpi__label">{{ item.label }}</span>
          </div>
        </div>
        <div class="pv__charts">
          <section class="chart">
            <header class="card__head">
              <h2>最近 7 天</h2>
              <span class="card__hint">共 {{ fmtShort(week.total) }}</span>
            </header>
            <div class="bars">
              <div
                v-for="d in week.days"
                :key="d.key"
                class="bars__col"
                :class="{ 'is-today': d.isToday }"
              >
                <span class="bars__val">{{ d.seconds ? fmtShort(d.seconds) : '' }}</span>
                <div class="bars__track">
                  <div
                    class="bars__fill"
                    :class="{ 'is-empty': !d.seconds }"
                    :style="{
                      height: d.seconds ? Math.max(10, (d.seconds / week.max) * 100) + '%' : '3px',
                    }"
                    :title="`${d.label} ${fmtShort(d.seconds)}`"
                  />
                </div>
                <span class="bars__day">{{ d.label }}</span>
                <span class="bars__week">周{{ d.weekday }}</span>
              </div>
            </div>
          </section>

          <section class="dist">
            <header class="card__head">
              <h2>分类分布</h2>
              <span class="card__hint">按总时长</span>
            </header>
            <ul v-if="dist.length" class="dist__list">
              <li v-for="d in dist" :key="d.name">
                <span class="dist__ico"><component :is="d.icon" :size="14" /></span>
                <div class="dist__body">
                  <div class="dist__top">
                    <strong>{{ d.name }}</strong>
                    <span>{{ d.count }} 条 · {{ fmtShort(d.seconds) }}</span>
                  </div>
                  <div class="dist__track">
                    <i :style="{ width: d.pct + '%' }" />
                  </div>
                </div>
              </li>
            </ul>
            <p v-else class="dist__empty">还没有记录</p>
          </section>
        </div>
      </div>
    </details>
  </div>
</template>

<style scoped>
:global(.app:has(.pv)) {
  background: var(--directory-bg);
}
.pv {
  --line: var(--directory-line);
  --quiet: var(--directory-sub);
  --accent: var(--primary-deep);
  --positive: #08745f;
  --negative: #aa402e;
  --fast: 150ms cubic-bezier(0.2, 0.72, 0.24, 1);
  --jump: calc(var(--header-h) + 65px);
  padding: 34px var(--directory-edge) 56px;
  max-width: var(--directory-width);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
[data-theme='dark'] .pv {
  --positive: #71dac0;
  --negative: #ffa18a;
}
.pv--still {
  --fast: 0s;
}
.pv :is(p, ul, h1, h2) {
  margin: 0;
  padding: 0;
}
.pv :is(a, button, summary, select) {
  min-height: 44px;
  touch-action: manipulation;
}
.pv :is(button, a, summary, select, h2, .pv__start),
.pv :deep(.pv__exercise) {
  scroll-margin-top: var(--jump);
  scroll-margin-bottom: calc(76px + env(safe-area-inset-bottom));
}
.pv :is(button, a, summary, select):focus-visible,
.pv :deep(.pv__exercise:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.pv :is(h2, .pv__start):focus {
  outline: none;
}
.pv button,
.pv__continue,
.pv__review-links a,
.row__link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0;
  color: var(--quiet);
  font-size: 0.89rem;
  transition:
    color var(--fast),
    background-color var(--fast);
}
.pv button:disabled {
  opacity: 0.52;
  cursor: default;
}
.pv svg {
  flex: none;
}
.pv button:enabled:active,
.pv__continue:active,
.row__link:active {
  color: var(--accent);
}
.pv__head,
.section-line,
.pv__statistics summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px 14px;
  flex-wrap: wrap;
}
.pv__head {
  min-height: 44px;
  margin-bottom: 16px;
}
.pv__title {
  font-size: 1.875rem;
  line-height: 1.3;
  letter-spacing: -0.03em;
  font-weight: 700;
}
.pv__continue {
  font-weight: 600;
  color: var(--accent);
}
.pv__continue svg:last-child {
  transition: transform var(--fast);
}
.pv__nav {
  position: sticky;
  top: var(--header-h);
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 34px;
  background: var(--directory-bg);
  border-bottom: 1px solid var(--line);
}
.pv__nav button {
  position: relative;
  min-height: 48px;
  font-size: 0.95rem;
  white-space: nowrap;
}
.pv__nav button:last-child {
  margin-left: auto;
}
.pv__nav span {
  font-size: 0.82rem;
  font-variant-numeric: tabular-nums;
}
.pv__nav button[aria-current] {
  color: var(--accent);
  font-weight: 600;
}
.pv__nav button::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 0;
  right: 0;
  height: 2px;
  background: currentColor;
  transform: scaleX(0);
  transition: transform var(--fast);
}
.pv__nav button[aria-current]::after {
  transform: scaleX(1);
}
.pv__start {
  padding-top: 6px;
}
.pv__review,
.list {
  padding-top: 30px;
}
.pv__review {
  border-bottom: 1px solid var(--line);
}
.section-line {
  min-height: 44px;
  margin-bottom: 6px;
}
.pv h2,
.pv__statistics summary {
  font-size: 1.22rem;
  font-weight: 650;
}
.pv__retries {
  list-style: none;
}
.pv__retries + .pv__retries {
  border-top: 1px solid var(--line);
}
.pv__retries li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px 24px;
  padding: 15px 0;
}
.pv__retries li + li {
  border-top: 1px dashed var(--line);
}
.pv__retry-title {
  display: grid;
  gap: 5px;
  min-width: 0;
}
.pv__retry-title small,
#retry-status,
#scoring-rules {
  color: var(--quiet);
  font-size: 0.89rem;
  line-height: 1.6;
}
.pv__retry-title b {
  color: var(--negative);
}
.pv__retry-title b:last-child {
  color: var(--positive);
}
.pv__review-links,
.pv__manage,
.pager {
  display: flex;
  align-items: center;
  gap: 0 24px;
  flex-wrap: wrap;
}
.pv__review-links {
  flex: none;
}
.pv__review-links a:first-child,
.pv .pv__empty-btn,
.pv .row__link {
  color: var(--accent);
  font-weight: 550;
}
.pv #retry-status:not(.pv__sr),
.pv #scoring-rules {
  padding: 0 0 18px;
}
.pv__filters {
  display: grid;
  grid-template-columns: 1fr 1fr 1.4fr 1fr;
  gap: 10px;
  padding-block: 4px 16px;
  border-bottom: 1px solid var(--line);
}
.pv__group {
  min-width: 0;
}
.pv__select {
  min-width: 0;
  width: 100%;
  height: 44px;
  font-size: 0.9rem;
  color: var(--text1);
  background: var(--directory-field);
  border: none;
  border-radius: 8px;
  cursor: pointer;
  padding: 0 10px;
}
.row {
  display: grid;
  grid-template-columns:
    22px minmax(175px, 1.45fr) minmax(104px, 1fr) minmax(70px, 0.45fr) minmax(95px, 0.56fr)
    minmax(66px, 0.42fr) 6.25rem 44px;
  gap: 14px;
  align-items: center;
  border-bottom: 1px solid var(--line);
  padding: 13px 0;
  font-size: 0.88rem;
}
.row__ico,
.row__vals,
.row__algo span,
.row__dur,
.row__time,
.row__status {
  color: var(--quiet);
}
.row__ico {
  align-self: start;
  margin-top: 3px;
}
.row__algo {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.row__algo strong {
  font-size: 0.97rem;
  line-height: 1.45;
  font-weight: 600;
}
.row__algo span {
  font-size: 0.84rem;
  line-height: 1.55;
}
.row__link {
  grid-column: 7;
  justify-self: start;
}
.row__del {
  grid-column: 8;
}
.row__vals {
  font: 0.85rem/1.6 var(--font-mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.row__time i {
  display: block;
  font-style: normal;
  margin-top: 3px;
}
.row__status {
  display: flex;
  align-items: center;
  gap: 5px;
}
.row__status.is-done {
  color: var(--positive);
}
.row__status.is-wrong {
  color: var(--negative);
}
.pv .row__del,
.pv .pager__btn {
  width: 44px;
  border-radius: 10px;
}
.pv__manage {
  justify-content: flex-end;
  gap: 4px 22px;
  padding: 8px 0 16px;
}
.pv__empty {
  padding: 24px 0;
  text-align: center;
  color: var(--quiet);
}
.pv__empty p {
  margin-top: 10px;
}
.pager {
  justify-content: center;
  gap: 12px;
  margin-top: 14px;
  color: var(--quiet);
  font-size: 0.95rem;
}
.pv__statistics {
  border-top: 1px solid var(--line);
  padding-top: 14px;
}
.pv__statistics summary {
  cursor: pointer;
  list-style: none;
  min-height: 48px;
}
.pv__statistics summary::-webkit-details-marker {
  display: none;
}
.pv__statistics summary svg {
  transition: transform var(--fast);
}
.pv__statistics[open] summary svg {
  transform: rotate(180deg);
}
.pv__kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 24px 12px;
  padding: 18px 0 26px;
  margin-bottom: 24px;
  border-bottom: 1px solid var(--line);
}
.kpi {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 6px;
  color: var(--quiet);
  font-size: 0.875rem;
}
.kpi__ico {
  display: flex;
  color: var(--accent);
}
.kpi strong {
  grid-row: 2;
  grid-column: 1/-1;
  font-size: 1.4rem;
  line-height: 1.3;
  color: var(--text1);
}
.card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 15px;
}
.card__head h2 {
  font-size: 1rem;
}
.card__hint {
  font-size: 0.88rem;
  color: var(--quiet);
}
.pv__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
@media (hover: hover) {
  .pv button:enabled:hover,
  .pv__review-links a:hover {
    color: var(--accent);
  }
  .pv .pv__clear:enabled:hover,
  .pv .row__del:hover {
    color: var(--negative);
  }
  .pv .pager__btn:enabled:hover,
  .pv .row__del:hover {
    background: var(--directory-field);
  }
  .row__link:hover,
  .pv__review-links a:hover {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .pv__continue:hover svg:last-child {
    transform: translateX(3px);
  }
}
@media (pointer: coarse) {
  .pv__select {
    font-size: 1rem;
  }
}
@media (max-width: 920px) {
  .pv__filters {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .row {
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr) minmax(100px, auto) 44px;
    gap: 5px 12px;
  }
  .row__ico {
    display: none;
  }
  .row__algo {
    grid-area: 1/1/3/2;
  }
  .row__vals {
    grid-area: 1/2;
  }
  .row__time {
    grid-area: 2/2;
  }
  .row__time i {
    display: inline;
    margin-left: 6px;
  }
  .row__dur {
    grid-area: 2/3;
  }
  .row__status {
    grid-area: 1/3;
  }
  .row__del {
    grid-area: 1/4/3/5;
  }
  .row__link {
    grid-area: 3/1/4/3;
  }
  .pv__review-links {
    gap: 14px;
  }
}
@media (max-width: 720px) {
  .pv {
    padding-top: 16px;
    padding-bottom: 36px;
    --jump: calc(var(--header-h) + 56px);
  }
  .pv__head {
    margin-bottom: 3px;
  }
  .pv__title {
    font-size: 1.5rem;
  }
  .pv__nav {
    gap: 21px;
  }
  .pv__nav button {
    font-size: 0.9rem;
    gap: 4px;
    min-height: 44px;
  }
  .pv__nav button:last-child {
    padding: 0;
  }
  .pv__continue {
    gap: 4px;
    font-size: 0.87rem;
  }
  .pv__continue svg:first-child {
    display: none;
  }
  .pv__review,
  .list {
    padding-top: 18px;
  }
  .pv__retries li {
    display: block;
    padding: 12px 0 4px;
  }
  .pv__review-links {
    justify-content: start;
    gap: 24px;
  }
  .pv__kpis {
    grid-template-columns: 1fr 1fr;
  }
  .pv__filters {
    gap: 8px;
  }
  .pv .pv__charts {
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
  }
}
@media (max-width: 580px) {
  .row {
    grid-template-columns: minmax(0, 1fr) auto minmax(44px, auto);
    gap: 6px 10px;
    padding-bottom: 8px;
  }
  .row__algo {
    grid-area: 1/1/2/3;
  }
  .row__del {
    grid-area: 1/3;
    align-self: start;
    justify-self: end;
  }
  .row__vals {
    grid-area: 2/1/3/-1;
  }
  .row__time {
    grid-area: 3/1/4/3;
    font-size: 0.82rem;
  }
  .row__dur {
    grid-area: 3/3;
    justify-self: end;
    font-size: 0.82rem;
    min-width: max-content;
  }
  .row__status {
    grid-area: 4/2/5/4;
    justify-self: end;
  }
  .row__link {
    grid-area: 4/1/5/2;
  }
  .pv__manage {
    justify-content: space-between;
  }
}
@media (max-width: 390px) {
  .pv__nav {
    gap: 0;
    justify-content: space-between;
  }
  .pv__nav button:last-child {
    margin-left: 0;
  }
  .pv__nav button {
    min-width: 44px;
  }
  .pv__nav button svg {
    display: none;
  }
  .pv h2,
  .pv__statistics summary {
    font-size: 1.1rem;
  }
}
@media (min-width: 550px) and (max-height: 440px) {
  .pv__filters {
    grid-template-columns: 1fr 1fr 1.4fr 1fr;
    padding-block: 0 6px;
    gap: 6px;
  }
  .pv__select {
    padding-inline: 3px;
    font-size: 16px;
  }
  .section-line {
    margin-bottom: 2px;
  }
  .row {
    padding-top: 8px;
  }
}
@media (max-height: 440px) {
  .pv {
    padding-top: 4px;
  }
  .pv__head {
    margin-bottom: 0;
  }
  .pv__start {
    padding-top: 0;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .pv:not(.pv--still) :is(.pv__insights, #scoring-rules) {
    transition:
      opacity var(--fast),
      transform var(--fast);
  }
  @starting-style {
    .pv:not(.pv--still) :is(.pv__insights, #scoring-rules) {
      opacity: 0.45;
      transform: translateY(-3px);
    }
  }
}
@media (prefers-reduced-motion: reduce) {
  .pv__statistics summary svg,
  .bars__fill {
    transition-property: none;
  }

  .pv {
    --fast: 0s;
  }
  .pv__continue:hover svg:last-child {
    transform: none;
  }
}
.pv--still .pv__continue:hover svg:last-child {
  transform: none;
}
.pv__confirm {
  width: min(400px, calc(100% - 32px));
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg2);
  color: var(--text1);
  box-shadow: var(--shadow-lg);
}

.pv__confirm::backdrop {
  background: rgba(0, 0, 0, 0.54);
}
.pv__confirm h2 {
  margin: 0;
  font-size: 1rem;
}
.pv__confirm p {
  margin: 8px 0 16px;
  color: var(--text2);
  font-size: 0.9rem;
}
.pv__confirm-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.pv .pv__confirm-actions button {
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
}
.pv .pv__confirm-actions .pv__confirm-clear {
  border-color: var(--negative);
  color: var(--negative);
}
.pv__charts {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 32px;
}

.bars {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  height: 150px;
}

.bars__col {
  display: grid;
  grid-template-rows: 28px 1fr auto auto;
  justify-items: center;
  gap: 5px;
  min-width: 0;
}

.bars__val {
  font-size: 12px;
  font-family: var(--font-mono);
  color: var(--quiet);
  text-align: center;
}

/* 每列只留一条基线，不再画整块浅色底槽——
 * 之前那根 34px 宽的浅紫长条比柱子还显眼，七根立在那儿像温度计 */
.bars__track {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  width: 100%;
  height: 100%;
  border-bottom: 1px solid var(--border);
}

.bars__fill {
  width: 26px;
  max-width: 72%;
  border-radius: 5px 5px 2px 2px;
  background: linear-gradient(
    180deg,
    rgba(var(--primary-rgb), 0.42),
    rgba(var(--primary-rgb), 0.62)
  );
  transition: height var(--fast);
}

.bars__fill.is-empty {
  width: 18px;
  border-radius: 2px;
  background: var(--border);
}

.bars__col.is-today .bars__fill {
  background: linear-gradient(180deg, #8877ff, var(--primary));
  box-shadow: 0 6px 16px -10px var(--primary-glow);
}

.bars__col.is-today .bars__fill.is-empty {
  background: rgba(var(--primary-rgb), 0.28);
}

.bars__col:hover .bars__fill {
  background: linear-gradient(180deg, #8877ff, var(--primary));
}

.bars__day {
  font-size: 12px;
  font-family: var(--font-mono);
  color: var(--text2);
}

.bars__week {
  font-size: 10px;
  color: var(--quiet);
}

.bars__col.is-today .bars__day {
  color: var(--primary);
  font-weight: 700;
}

/* 分类分布 */
.dist__list {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dist__list li {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.dist__ico {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  margin-top: 1px;
  border-radius: 8px;
  background: var(--primary-soft);
  color: var(--primary);
  flex: none;
}

.dist__body {
  flex: 1;
  min-width: 0;
}

.dist__top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 5px;
}

.dist__top strong {
  font-size: 12.5px;
  font-weight: 650;
  color: var(--text1);
}

.dist__top span {
  font-size: 11px;
  color: var(--quiet);
  text-align: center;
}

.dist__track {
  height: 6px;
  border-radius: 99px;
  background: var(--primary-soft);
  overflow: hidden;
}

.dist__track i {
  display: block;
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, rgba(var(--primary-rgb), 0.6), var(--primary));
}

.dist__empty {
  margin: 0;
  padding: 20px 0;
  font-size: 12.5px;
  color: var(--quiet);
  text-align: center;
}
</style>
