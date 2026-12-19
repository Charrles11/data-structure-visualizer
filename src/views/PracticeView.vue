<script setup>
/**
 * 练习与记录
 *   看板（演示与答题 + 最近 7 天时长 + 分类分布）+ 明细表
 *   数据全部来自本地记录，不引图表库：柱状图和横条都是纯 CSS。
 */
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
} from 'lucide-vue-next'
import { categories, findAlgorithm } from '@/data/algorithms'
import { catIcon } from '@/lib/catIcons'
import { useUiStore } from '@/stores/ui'
import { isLessonStorageKey, useRecordsStore } from '@/stores/records'

import { isAnswerStorageKey, isPracticeAnswer, useAnswerStore } from '@/practice/answerRecords'
import { trackAnswerLocation, trackQuizLocation, trackQuizzes } from '@/practice/trackQuiz'
import { bfsAnswerLocation, bfsExerciseLocation } from '@/practice/bfsQuiz'

const router = useRouter()
const store = useRecordsStore()
const answerStore = useAnswerStore()
const clearDialog = ref(null)
const clearTrigger = ref(null)
const recordsHeading = ref(null)
const retryHeading = ref(null)
const ui = useUiStore()
const rows = ref(null)

function rememberRetry(event) {
  if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0)
    ui.returnToRetries = true
}

const catFilter = ref('all')
const statusFilter = ref('all')
const sortBy = ref('recent')
const page = ref(1)
const PAGE_SIZE = 6
const bfsExercises = [
  { preset: 'diamond', title: 'BFS 出队预测', description: '在菱形图里判断下一个出队的节点。' },
  {
    preset: 'transfer',
    title: 'BFS 换图练习',
    description: '换一张图，试着从新的队列中判断队首。',
  },
]
const exercises = [
  ...bfsExercises.map(({ preset, title, description }) => ({
    id: preset,
    title,
    description,
    to: bfsExerciseLocation(preset, true),
  })),
  ...trackQuizzes.map((question) => ({
    id: question.id,
    title: question.title,
    description: question.description,
    to: trackQuizLocation(question),
  })),
]

function syncRecords(event) {
  if (event.storageArea !== browserStorage()) return
  if (isAnswerStorageKey(event.key)) answerStore.load()
  if (isLessonStorageKey(event.key)) store.load()
  if (page.value > totalPages.value) page.value = totalPages.value
}

onMounted(() => {
  store.load()
  answerStore.load()
  window.addEventListener('storage', syncRecords)
  if (ui.returnToRetries) {
    ui.returnToRetries = false
    nextTick(() => retryHeading.value?.focus())
  }
})
onUnmounted(() => window.removeEventListener('storage', syncRecords))

function isDemo(record) {
  return record.demo === true || record.id.startsWith('seed')
}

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
  if (page.value > totalPages.value) page.value = totalPages.value
  await nextTick()
  const buttons = rows.value?.querySelectorAll('.row__del')
  const next = buttons?.[Math.min(index, buttons.length - 1)]
  ;(next ?? recordsHeading.value)?.focus()
}

function requestClearAll() {
  if (!allRecords.value.length || clearDialog.value.open) return
  clearDialog.value.returnValue = ''
  clearDialog.value.showModal()
}

async function finishClear(event) {
  if (event.currentTarget.returnValue === 'clear') {
    answerStore.clear()
    store.clear()
    resetPage()
    await nextTick()
    recordsHeading.value?.focus()
  } else {
    clearTrigger.value?.focus()
  }
}

function answerLocation(record, retry = false) {
  if (record.kind === 'track-answer') return trackAnswerLocation(record, retry)
  return record.kind === 'bfs-answer' ? bfsAnswerLocation(record, retry) : null
}

function exerciseKey(record) {
  if (record.kind === 'track-answer')
    return JSON.stringify([record.questionId, record.questionInput ?? null])
  const { order, start, nodes, edges } = record.input
  return JSON.stringify([
    order,
    start,
    [...nodes].sort(),
    edges.map((edge) => [...edge].sort().join('-')).sort(),
  ])
}

// 作答按时间倒序。每题第一次提交决定首次正确率，最近一次提交决定是否回练。
const quizStats = computed(() => {
  const attempts = answerStore.records.filter((r) => !isDemo(r))
  const first = new Map()
  const pending = []
  for (const record of attempts) {
    if (!answerLocation(record, true)) continue
    const key = exerciseKey(record)
    if (!first.has(key) && !record.correct) pending.push(record)
    first.set(key, record.correct)
  }
  const firstCorrect = [...first.values()].filter(Boolean).length
  return {
    submitted: attempts.length,
    correct: attempts.filter((record) => record.correct).length,
    firstRate: first.size ? Math.round((100 * firstCorrect) / first.size) + '%' : '—',
    pending,
  }
})
const pendingRetries = computed(() => quizStats.value.pending)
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

function recordLocation(record) {
  if (isPracticeAnswer(record)) return answerLocation(record)
  const cat = categories.find((category) => category.name === record.categoryName)
  return cat && findAlgorithm(cat.id, record.algoKey)
    ? { name: 'workbench', params: { category: cat.id, slug: record.algoKey } }
    : null
}
</script>

<template>
  <div class="pv container">
    <header class="pv__head">
      <div>
        <h1 class="pv__title">练习与记录</h1>
        <p class="pv__sub">单步或播放到最后一步会记录一次演示。作答单独统计，示例不计入。</p>
      </div>
    </header>

    <div class="pv__learning">
      <section class="card pv__activity" aria-labelledby="practice-start">
        <h2 id="practice-start">开始练习</h2>
        <RouterLink
          v-for="exercise in exercises"
          :key="exercise.id"
          class="pv__exercise"
          :to="exercise.to"
        >
          <span
            ><strong>{{ exercise.title }}</strong
            ><small>{{ exercise.description }}</small></span
          >
          <ArrowRight :size="17" aria-hidden="true" />
        </RouterLink>
      </section>
      <section class="card pv__activity" aria-labelledby="practice-retry">
        <h2 id="practice-retry" tabindex="-1" ref="retryHeading" aria-describedby="retry-status">
          错题回练<span v-if="pendingRetries.length"> · {{ pendingRetries.length }} 题</span>
        </h2>
        <p id="retry-status" role="status" :class="{ pv__sr: pendingRetries.length }">
          {{
            pendingRetries.length
              ? '按 Tab 键进入错题，选择再做一次或查看步骤。'
              : '暂无待回练的错题。答错的题会出现在这里。'
          }}
        </p>
        <ul v-if="pendingRetries.length" class="pv__retries">
          <li v-for="(record, index) in pendingRetries" :key="record.id">
            <div class="pv__retry-title" :id="'retry-' + index">
              <strong>{{ record.algoName }}</strong>
              <small>{{ record.values }}</small>
              <small
                >你的选择 <b>{{ record.selected }}</b> · 正确答案 <b>{{ record.answer }}</b></small
              >
            </div>
            <div class="pv__review-links">
              <RouterLink
                @click="rememberRetry"
                :aria-describedby="'retry-' + index"
                :to="answerLocation(record, true)"
                >再做一次</RouterLink
              >
              <RouterLink
                @click="rememberRetry"
                :aria-describedby="'retry-' + index"
                :to="answerLocation(record)"
                >看当时的步骤</RouterLink
              >
            </div>
          </li>
        </ul>
      </section>
    </div>

    <dialog
      ref="clearDialog"
      class="pv__confirm"
      aria-labelledby="clear-records-title"
      aria-describedby="clear-records-description"
      @close="finishClear"
    >
      <form method="dialog">
        <h2 id="clear-records-title">清空全部记录？</h2>
        <p id="clear-records-description">
          将清空这台设备上的
          {{ allRecords.length }} 条演示和作答记录，包括未显示的筛选结果。真实记录清空后无法恢复。
        </p>
        <div class="pv__confirm-actions">
          <button type="submit" value="cancel" autofocus>取消</button>
          <button type="submit" value="clear" class="pv__confirm-clear">确认清空</button>
        </div>
      </form>
    </dialog>

    <!-- 明细 -->
    <section class="card list">
      <header class="card__head list__head">
        <h2 ref="recordsHeading" tabindex="-1">全部记录</h2>
        <div class="pv__filters">
          <label class="pv__group">
            <span>分类</span>
            <select v-model="catFilter" class="pv__select" @change="resetPage">
              <option value="all">全部</option>
              <option v-for="n in catNames.slice(1)" :key="n" :value="n">{{ n }}</option>
            </select>
          </label>
          <label class="pv__group">
            <span>状态</span>
            <select v-model="statusFilter" class="pv__select" @change="resetPage">
              <option value="all">全部</option>
              <option value="done">演示已完成</option>
              <option value="doing">演示未完成</option>
              <option value="correct">答对</option>
              <option value="wrong">答错</option>
            </select>
          </label>
          <label class="pv__group">
            <span>排序</span>
            <select v-model="sortBy" class="pv__select" @change="resetPage">
              <option value="recent">最近优先</option>
              <option value="long">耗时最长</option>
              <option value="algo">按算法名</option>
            </select>
          </label>
          <button
            ref="clearTrigger"
            type="button"
            class="pv__clear"
            :disabled="!allRecords.length"
            @click="requestClearAll"
          >
            <Trash2 :size="13" aria-hidden="true" />
            清空全部
          </button>
          <button type="button" class="pv__reset" @click="store.reset()">
            <Sparkles :size="13" aria-hidden="true" /> 恢复示例数据
          </button>
        </div>
      </header>

      <p role="status" aria-live="polite" aria-atomic="true" class="pv__sr" id="records-page">
        第 {{ Math.min(page, totalPages) }} 页，共 {{ totalPages }} 页，筛选后
        {{ filtered.length }} 条记录
      </p>
      <div ref="rows" v-if="paged.length" class="rows">
        <div v-for="(r, index) in paged" :key="r.id" class="row">
          <span class="row__ico">
            <component :is="catIcon(catIdOf.get(r.categoryName))" :size="15" />
          </span>
          <div class="row__algo">
            <strong :id="'lesson-' + index">{{ r.algoName }}</strong>
            <span
              >{{ r.categoryName }}<template v-if="isDemo(r)"> · 示例</template
              ><template v-else> · {{ isPracticeAnswer(r) ? '作答' : '演示' }}</template></span
            >
            <span v-if="isPracticeAnswer(r)">选择 {{ r.selected }} · 正确答案 {{ r.answer }}</span>
            <RouterLink
              v-if="recordLocation(r)"
              class="row__link"
              :aria-describedby="'lesson-' + index + ' values-' + index"
              :to="recordLocation(r)"
            >
              {{ isPracticeAnswer(r) ? '看当时的步骤' : '打开演示' }}
            </RouterLink>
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
        <button class="pv__empty-btn" @click="router.push('/')">去算法目录挑一个</button>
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
    </section>

    <details class="pv__statistics">
      <summary>学习统计</summary>
      <div class="pv__kpis">
        <div v-for="item in metrics" :key="item.label" class="kpi">
          <span class="kpi__ico"><component :is="item.icon" :size="16" aria-hidden="true" /></span>
          <strong>{{ item.value }}</strong>
          <span class="kpi__label">{{ item.label }}</span>
        </div>
      </div>
      <p class="pv__sub">
        同一题的不同输入分开统计。首次正确率按每题保留的首次作答计算，最近一次答错的题列入待复习。重播不增加演示次数，后台停留和错题回看不计时。
      </p>

      <div class="pv__charts">
        <section class="card chart">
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

        <section class="card dist">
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
    </details>
  </div>
</template>

<style scoped>
.pv {
  padding: 30px 20px 64px;
  max-width: 1120px;
}

/* ── 头部 ── */
.pv__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.pv__title {
  margin: 10px 0 0;
  font-size: 27px;
  font-weight: 750;
  letter-spacing: -0.5px;
}

.pv__sub {
  margin: 7px 0 0;
  font-size: 13px;
  color: var(--text2);
}

.pv__learning {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
  margin: 16px 0;
}

.pv__activity {
  min-width: 0;
  padding: 14px;
}
.pv__activity h2 {
  margin: 0 0 9px;
  font-size: 1rem;
}
.pv__activity h2 span,
.pv__activity p {
  color: var(--text2);
  font-size: 0.85rem;
}
.pv__exercise {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  min-height: 52px;
  margin-top: 6px;
  padding: 7px 10px;
  border-radius: var(--radius-xs);
  background: var(--primary-soft);
  color: var(--primary-deep);
}
.pv__exercise small {
  display: block;
  color: var(--text2);
}
.pv__exercise:hover {
  background: var(--hover);
}
.pv__retry-title {
  min-width: 0;
  overflow-wrap: anywhere;
}
.pv__retry-title small {
  display: block;
  margin-top: 3px;
  color: var(--text2);
}
.pv__retry-title b:last-child {
  color: var(--primary-deep);
}
.pv__retries {
  max-height: min(42dvh, 360px);
  overflow: auto;
  margin: 0;
  padding: 0;
  list-style: none;
}
.pv__retries li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 14px;
  padding: 8px 0;
  border-top: 1px solid var(--border);
}
.pv__review-links {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.pv__review-links a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
}
.pv__review-links a,
.row__link {
  color: var(--primary-deep);
  text-decoration: underline;
  font-size: 0.84rem;
}
.pv__statistics {
  margin-top: 16px;
  padding: 11px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--bg2);
}
.pv__statistics summary {
  cursor: pointer;
  font-weight: 650;
}
.pv :is(a, button, summary, select):focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

@media (max-width: 620px) {
  .pv__learning {
    grid-template-columns: minmax(0, 1fr);
  }
}

.pv__reset {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--bg1);
  font-size: 12.5px;
  color: var(--text2);
  transition:
    border-color 0.2s ease,
    color 0.2s ease;
}

.pv__reset:hover {
  border-color: var(--primary-line);
  color: var(--primary);
}

/* ── KPI ── */
.pv__kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-top: 22px;
}

.kpi {
  display: grid;
  grid-template-columns: 34px 1fr;
  grid-template-rows: auto auto;
  align-items: center;
  column-gap: 11px;
  padding: 15px 16px;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--bg1);
}

.kpi__ico {
  grid-row: span 2;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: var(--primary-soft);
  color: var(--primary);
}

.kpi strong {
  font-size: 23px;
  font-weight: 750;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  color: var(--text1);
}

.kpi__label {
  font-size: 11.5px;
  color: var(--text3);
}

/* ── 卡片通用 ── */
.card {
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--bg1);
  padding: 16px 18px 18px;
}

.card__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
}

.card__head h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--text1);
}

.card__hint {
  font-size: 11.5px;
  color: var(--text3);
}

/* ── 图表区 ── */
.pv__charts {
  display: grid;
  grid-template-columns: 1.55fr 1fr;
  gap: 12px;
  margin-top: 12px;
}

.bars {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  height: 150px;
}

.bars__col {
  display: grid;
  grid-template-rows: 15px 1fr auto auto;
  justify-items: center;
  gap: 5px;
  min-width: 0;
}

.bars__val {
  font-size: 10.5px;
  font-family: var(--font-mono);
  color: var(--text3);
  white-space: nowrap;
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
  transition: height 0.5s cubic-bezier(0.22, 1, 0.36, 1);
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
  font-size: 10.5px;
  font-family: var(--font-mono);
  color: var(--text2);
}

.bars__week {
  font-size: 10px;
  color: var(--text3);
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
  color: var(--text3);
  white-space: nowrap;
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
  color: var(--text3);
  text-align: center;
}

/* ── 明细 ── */
.list {
  margin-top: 12px;
  padding: 16px 0 8px;
}

.list__head {
  padding: 0 18px;
  flex-wrap: wrap;
  gap: 12px;
}

.pv__filters {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.pv__group {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--text3);
}

.pv__select {
  height: 28px;
  padding: 0 6px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg1);
  font-size: 12px;
  color: var(--text2);
}

.pv__clear {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 9px;
  border-radius: 8px;
  font-size: 11.5px;
  color: var(--text3);
  transition:
    color 0.2s ease,
    background-color 0.2s ease;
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
.pv__confirm-actions button {
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
}
.pv__confirm-actions .pv__confirm-clear {
  border-color: var(--error);
  color: var(--error);
}
.pv__clear:disabled {
  opacity: 0.5;
  cursor: default;
}

.pv__clear:not(:disabled):hover {
  color: #d1453b;
  background: rgba(209, 69, 59, 0.08);
}

.rows {
  display: grid;
}

.row {
  display: grid;
  grid-template-columns: 26px minmax(120px, 1.15fr) minmax(0, 1.3fr) 76px 104px 84px 30px;
  align-items: center;
  gap: 10px;
  padding: 11px 18px;
  border-top: 1px solid var(--border);
  transition: background-color 0.16s ease;
}

.row:hover {
  background: var(--primary-soft);
}

.row__ico {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--primary-soft);
  color: var(--primary);
}

.row__algo {
  display: grid;
  gap: 1px;
  min-width: 0;
}

.row__algo strong {
  font-size: 13px;
  font-weight: 650;
  color: var(--text1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row__algo span {
  font-size: 11px;
  color: var(--text3);
}

.row__vals {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row__dur,
.row__time {
  font-size: 11.5px;
  font-family: var(--font-mono);
  color: var(--text2);
  font-variant-numeric: tabular-nums;
}

.row__time {
  display: grid;
  gap: 1px;
}

.row__time i {
  font-style: normal;
  font-size: 10.5px;
  color: var(--text3);
}

.row__status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 99px;
  background: rgba(120, 120, 140, 0.1);
  font-size: 11px;
  color: var(--text3);
  white-space: nowrap;
}

.row__status.is-wrong {
  background: rgba(213, 80, 51, 0.1);
  color: #ad351c;
}
:root[data-theme='dark'] .row__status.is-wrong {
  color: #fda492;
}

.row__status.is-done {
  background: rgba(18, 133, 79, 0.1);
  color: #12854f;
}

:root[data-theme='dark'] .row__status.is-done {
  background: rgba(94, 226, 168, 0.12);
  color: #6ee7b7;
}

.row__del {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  color: var(--text3);
  opacity: 0;
  transition:
    opacity 0.16s ease,
    color 0.16s ease,
    background-color 0.16s ease;
}

.row:hover .row__del,
.row__del:focus-visible {
  opacity: 1;
}

.row__del:hover {
  color: #d1453b;
  background: rgba(209, 69, 59, 0.1);
}

/* 空态 */
.pv__empty {
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: 46px 20px 40px;
  border-top: 1px solid var(--border);
}

.pv__empty-ico {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 15px;
  background: var(--primary-soft);
  color: var(--primary);
}

.pv__empty p {
  margin: 0;
  font-size: 13px;
  color: var(--text3);
}

.pv__empty-btn {
  height: 32px;
  padding: 0 14px;
  border-radius: 9px;
  background: var(--primary);
  color: #fff;
  font-size: 12.5px;
}

.pv__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.pv :is(button, a, summary, select, h2):focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 3px;
}
.pv :is(h2, button, a) {
  scroll-margin-block: 84px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 12px 0 6px;
}

.pager__btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 8px;
  border: 1px solid var(--border);
  color: var(--text2);
}

.pager__btn:disabled {
  opacity: 0.35;
}

.pager__text {
  font-size: 11.5px;
  font-family: var(--font-mono);
  color: var(--text3);
}

@media (max-width: 860px) {
  .pv__kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .kpi {
    padding: 12px 8px;
    column-gap: 6px;
  }
  .kpi strong {
    font-size: 18px;
  }
  .pv__charts {
    grid-template-columns: 1fr;
  }

  .row {
    grid-template-columns: 26px 1fr auto;
    grid-template-areas:
      'ico algo status'
      'ico vals dur'
      'ico time del';
    row-gap: 3px;
    padding: 11px 14px;
  }

  .row__ico {
    grid-area: ico;
    align-self: start;
    margin-top: 2px;
  }

  .row__algo {
    grid-area: algo;
  }

  .row__vals {
    grid-area: vals;
  }

  .row__dur {
    grid-area: dur;
    text-align: right;
  }

  .row__status {
    grid-area: status;
    justify-self: end;
  }

  .row__time {
    grid-area: time;
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .row__del {
    grid-area: del;
    opacity: 1;
    justify-self: end;
    width: 36px;
    height: 36px;
  }

  .list__head {
    padding: 0 14px;
  }
}
</style>
