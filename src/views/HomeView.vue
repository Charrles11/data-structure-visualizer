<script setup>
import CourseThumbnail from '@/components/CourseThumbnail.vue'
import { SlidersHorizontal } from 'lucide-vue-next'
import { useRecordsStore, isLessonStorageKey } from '@/stores/records'
import { useAnswerStore, isAnswerStorageKey } from '@/practice/answerRecords'
import { appStorage } from '../lib/appStorage.js'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { RouterLink, onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { ArrowRight, ChevronRight, Search, X } from 'lucide-vue-next'
import TourEntry from '@/components/TourEntry.vue'
import StatusPicker from '@/components/StatusPicker.vue'
import { allAlgorithms, categories, matchesAlgorithm } from '@/data/algorithms'
import { catIcon } from '@/lib/catIcons'
import { workbenchLocation } from '@/router/locations'
import {
  BFS_COURSE_ID,
  PROGRESS_KEY,
  progressCourses,
  readContinueLearning,
} from '@/progress/learningProgress'
import { guided as featured, finishedSlugs, nextGuided } from '@/progress/guided'
import { trackSummaries } from '@/progress/trackProgress'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const router = useRouter()
const ui = useUiStore()
function readSummaries() {
  const bfs = readContinueLearning(appStorage)
  const summaries = trackSummaries()
  if (bfs) summaries.push({ ...bfs, slug: 'bfs', title: 'BFS' })
  return summaries.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
}
const summaries = shallowRef(readSummaries())
const bySlug = computed(() => new Map(summaries.value.map((item) => [item.slug, item])))
const lastLearning = computed(() => summaries.value[0])
const learningTarget = computed(() => lastLearning.value?.to ?? progressCourses[BFS_COURSE_ID].to)
const categoriesWithAll = [{ id: '', name: '全部' }, ...categories]
const learningPaths = [
  { name: '线性表与栈队列', to: workbenchLocation('list', 'linked-list-insert') },
  { name: '树与图', to: workbenchLocation('tree', 'tree-bst') },
  { name: '查找与排序', to: workbenchLocation('sort', 'quick-sort-lomuto') },
]
const catalog = [...featured, ...allAlgorithms.filter((entry) => entry.learningMode !== 'guided')]

const lessons = useRecordsStore()
const answers = useAnswerStore()
lessons.load()
answers.load()

function syncRecords({ key }) {
  if (key == null || key === PROGRESS_KEY || key.startsWith(PROGRESS_KEY + '.')) {
    summaries.value = readSummaries()
  }
  if (isLessonStorageKey(key)) lessons.load()
  if (isAnswerStorageKey(key)) answers.load()
}

const filters = {
  all: '全部状态',
  new: '未开始',
  active: '学习中',
  done: '已看完',
  practiced: '已练习',
  retry: '待复习',
}
const readStatus = () =>
  typeof route.query.status === 'string' && Object.hasOwn(filters, route.query.status)
    ? route.query.status
    : 'all'
const status = ref(readStatus())
// 首次访问只读课程元数据。有作答（包括其他标签页新提交）时才加载原题校验和回练路由。
const summary = shallowRef(null)
const summaryFailed = ref(false)
const needsSummary = computed(() => answers.records.length > 0 && !summary.value)
let loadingSummary
function reloadSummary() {
  // 浏览器可能缓存失败的模块请求，重新加载当前地址并保留目录筛选。
  window.location.reload()
}
function loadSummary() {
  if (!needsSummary.value) return
  summaryFailed.value = false
  loadingSummary ??= import('@/practice/quizSummary')
    .then((module) => {
      summary.value = module
    })
    .catch(() => {
      summaryFailed.value = true
    })
    .finally(() => {
      loadingSummary = undefined
    })
  return loadingSummary
}
watch(
  needsSummary,
  (needed) => {
    if (needed) loadSummary()
  },
  { immediate: true },
)
const stats = computed(
  () => summary.value?.summarizeAnswers(answers.records) ?? { practiced: new Set(), pending: [] },
)
// 末帧只是续学位置，只有正常播放或单步结束才有完成记录。
const completed = computed(() => finishedSlugs(lessons.actual))
const finishedCount = computed(() => catalog.filter((c) => completed.value.has(c.slug)).length)
const guidedCount = computed(() => featured.filter((c) => completed.value.has(c.slug)).length)
const showStats = ref(false)
const hasActivity = computed(
  () =>
    !!(
      lastLearning.value ||
      finishedCount.value ||
      lessons.started.size ||
      stats.value.practiced.size
    ),
)
const recommended = computed(() =>
  nextGuided(
    completed.value,
    lastLearning.value?.finished && completed.value.has(lastLearning.value.slug)
      ? lastLearning.value.slug
      : undefined,
  ),
)
const courses = computed(() => {
  const started = new Set(lessons.actual.map((r) => r.algoKey))
  const retries = new Map()
  for (const record of stats.value.pending) {
    const group = retries.get(record.algoKey) ?? []
    group.push(record)
    retries.set(record.algoKey, group)
  }
  return catalog.map((item) => {
    const slug = item.slug
    const progress = bySlug.value.get(slug)
    const pending = retries.get(slug) ?? []
    const practiced = stats.value.practiced.has(slug)
    const state = completed.value.has(slug)
      ? 'done'
      : progress || started.has(slug) || lessons.started.has(slug)
        ? 'active'
        : 'new'
    return {
      ...item,
      progress,
      pending,
      practiced,
      state: state === 'new' && practiced ? 'practiced' : state,
    }
  })
})
function matchesStatus(item) {
  if (status.value === 'retry') return item.pending.length > 0
  if (status.value === 'practiced') return item.practiced
  return status.value === 'all' || item.state === status.value
}

function readSearch() {
  return typeof route.query.q === 'string' ? route.query.q : ''
}

function readCategory() {
  return categories.find((item) => item.id === route.query.cat)?.id ?? ''
}

const keyword = ref(readSearch())
const category = ref(readCategory())
const expandedFilters = ref(Boolean(category.value) || status.value !== 'all')
const categoryLabel = computed(
  () => categories.find((item) => item.id === category.value)?.name ?? '全部',
)
const searchField = ref(null)
const catalogRoot = ref(null)
const statusFilter = ref(null)
let activatedLesson = ''
let restoreFrame

const homeLocation = computed(() => ({
  name: 'home',
  query: {
    q: keyword.value || undefined,
    cat: category.value || undefined,
    status: status.value === 'all' ? undefined : status.value,
  },
}))

// The filters are shareable without adding a browser history entry for every keystroke.
watch([keyword, category, status], () => {
  if (
    route.name !== 'home' ||
    (keyword.value === readSearch() &&
      category.value === readCategory() &&
      status.value === readStatus())
  )
    return
  void router.replace(homeLocation.value)
})

watch(
  () => route.fullPath,
  () => {
    if (route.name !== 'home') return
    keyword.value = readSearch()
    category.value = readCategory()
    status.value = readStatus()
  },
)

const matches = computed(() =>
  courses.value.filter(
    (item) =>
      matchesStatus(item) &&
      (!category.value || item.category === category.value) &&
      matchesAlgorithm(item, keyword.value),
  ),
)

function clearSearch(resetCategory = false) {
  keyword.value = ''
  if (resetCategory) {
    category.value = ''
    status.value = 'all'
  }
  searchField.value?.focus()
}

function toggleAllRetries() {
  const showingAll = status.value === 'retry' && !keyword.value && !category.value
  keyword.value = ''
  category.value = ''
  status.value = showingAll ? 'all' : 'retry'
}

// 返回目录的信息只跟随当前历史条目，刷新回练页后仍可恢复筛选。
function retryLocation(item, index) {
  return {
    ...summary.value.answerLocation(item.pending[0], true),
    state: { catalogRetry: { query: homeLocation.value.query, index } },
  }
}

function rememberLesson(event, slug) {
  if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    activatedLesson = slug
  }
}

onBeforeRouteLeave((to) => {
  const lesson = activatedLesson || document.activeElement?.dataset.lesson
  const retry = lesson?.startsWith('retry-') ?? false
  const slug = retry ? lesson.slice(6) : lesson
  ui.catalogReturn =
    to.name === 'workbench'
      ? {
          location: homeLocation.value,
          scrollY: window.scrollY,
          lesson,
          retry,
          slug,
          index: matches.value.findIndex((item) => item.slug === slug),
        }
      : null
})

let searchObserver
onMounted(async () => {
  searchObserver = new IntersectionObserver(
    ([entry]) => {
      ui.searchOffscreen = !entry.isIntersecting
    },
    { rootMargin: '-58px 0px 0px' },
  )
  searchObserver.observe(searchField.value)
  window.addEventListener('storage', syncRecords)
  const position = ui.catalogReturn
  if (!position) return
  const { q = '', cat = '', status: previousStatus = 'all' } = position.location.query
  if (q !== keyword.value || cat !== category.value || previousStatus !== status.value) {
    ui.catalogReturn = null
    return
  }
  if (loadingSummary) await loadingSummary
  // Wait for the previous route's out-in transition before restoring the directory.
  restoreFrame = requestAnimationFrame(() => {
    if (route.name !== 'home' || ui.catalogReturn !== position) return
    const previousLink = [...(catalogRoot.value?.querySelectorAll('[data-lesson]') ?? [])].find(
      (link) => link.dataset.lesson === position.lesson,
    )
    if (previousLink) {
      previousLink.focus({ preventScroll: true })
      if (position.scrollY != null) {
        window.scrollTo({ top: position.scrollY, behavior: 'instant' })
        const rect = previousLink.getBoundingClientRect()
        if (rect.top < 64 || rect.bottom > window.innerHeight - 64)
          previousLink.scrollIntoView({ block: 'center', behavior: 'instant' })
      } else previousLink.scrollIntoView({ block: 'center', behavior: 'instant' })
    } else if (position.index >= 0) {
      // 答对或开始学习后，原入口可能已不符合筛选条件。
      const links = [...catalogRoot.value.querySelectorAll('.catalog__course')]
      const target =
        links.find((link) => link.dataset.lesson === position.slug) ??
        links[Math.min(position.index, links.length - 1)] ??
        statusFilter.value
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
    ui.catalogReturn = null
  })
})
onBeforeUnmount(() => {
  searchObserver?.disconnect()
  ui.searchOffscreen = false
  window.removeEventListener('storage', syncRecords)
  cancelAnimationFrame(restoreFrame)
})
</script>

<template>
  <div ref="catalogRoot" class="catalog container">
    <header class="catalog__intro">
      <div>
        <h1>算法目录</h1>
        <TourEntry home />
      </div>
      <RouterLink
        v-if="lastLearning"
        class="catalog__continue"
        data-lesson="continue-guided"
        :to="learningTarget"
        @click="rememberLesson($event, 'continue-guided')"
      >
        <span>
          <strong v-if="lastLearning.finished && completed.has(lastLearning.slug)"
            >回看 {{ lastLearning.title }} 演示</strong
          >
          <strong v-else>继续学习 {{ lastLearning.title }}</strong>
          <small :title="lastLearning.inputLabel"
            >{{
              lastLearning.order
                ? lastLearning.order === 'desc'
                  ? '邻居降序 · '
                  : '邻居升序 · '
                : ''
            }}{{ lastLearning.stepLabel }}</small
          >
        </span>
        <ArrowRight :size="19" aria-hidden="true" />
      </RouterLink>
    </header>

    <section class="overview" aria-label="学习进度">
      <button
        v-if="!hasActivity"
        type="button"
        class="stats-toggle"
        :aria-expanded="showStats"
        aria-controls="course-stats"
        @click="showStats = !showStats"
      >
        学习进度 <span aria-hidden="true">{{ showStats ? '−' : '＋' }}</span>
      </button>
      <div v-show="hasActivity || showStats" id="course-stats" class="stats-body">
        <div class="overview-line">
          <strong>已看完 {{ finishedCount }} / {{ catalog.length }} 门</strong>
          <span>引导课 {{ guidedCount }} / {{ featured.length }}</span>
          <span>已练习 {{ stats.practiced.size }} 门</span>
        </div>
        <progress aria-label="课程完成进度" :value="finishedCount" :max="catalog.length"></progress>
      </div>
      <RouterLink
        v-if="recommended && lastLearning && recommended.slug !== lastLearning.slug"
        :to="workbenchLocation(recommended.category, recommended.slug)"
        data-lesson="recommend-guided"
        @click="rememberLesson($event, 'recommend-guided')"
        >推荐下一课 · {{ recommended.name }} →</RouterLink
      >
      <span v-else-if="!recommended">引导课已全部看完</span>
    </section>

    <div class="catalog__search" role="search">
      <Search :size="21" aria-hidden="true" />
      <input
        ref="searchField"
        id="catalog-search"
        v-model="keyword"
        type="search"
        aria-label="搜索算法"
        placeholder="搜索 BFS、快排、数组编辑…"
        @keydown.esc.prevent="clearSearch()"
      />
      <button v-if="keyword" type="button" aria-label="清空搜索" @click="clearSearch()">
        <X :size="19" aria-hidden="true" />
      </button>
    </div>

    <div class="catalog__toolbar">
      <div
        id="category-options"
        class="catalog__filters"
        :class="{ 'is-expanded': expandedFilters }"
        role="group"
        aria-label="算法分类"
      >
        <button
          v-for="item in categoriesWithAll"
          :key="item.id"
          type="button"
          :aria-pressed="category === item.id"
          @click="category = item.id"
        >
          {{ item.name }}
        </button>
      </div>

      <div class="catalog__count">
        <button
          class="category-toggle"
          :aria-label="(expandedFilters ? '收起分类' : '展开分类') + '，当前' + categoryLabel"
          type="button"
          aria-controls="category-options"
          :aria-expanded="expandedFilters"
          @click="expandedFilters = !expandedFilters"
        >
          <SlidersHorizontal :size="16" aria-hidden="true" /> {{ categoryLabel }}
        </button>
        <span v-if="matches.length" role="status"
          >{{ keyword.trim() || category || status !== 'all' ? '找到' : '共' }}
          {{ matches.length }} 门</span
        >
        <button
          v-if="matches.length && (keyword || category || status !== 'all')"
          type="button"
          class="reset-filters"
          @click="clearSearch(true)"
        >
          清空筛选
        </button>
        <button
          v-if="stats.pending.length"
          type="button"
          :aria-pressed="status === 'retry' && !keyword && !category"
          @click="toggleAllRetries"
        >
          待复习 {{ stats.pending.length }} 题
        </button>
        <StatusPicker ref="statusFilter" v-model="status" :options="filters" />
      </div>
    </div>
    <p v-if="needsSummary" role="status">
      <template v-if="summaryFailed"
        >作答记录暂时无法显示。<button class="btn btn--ghost" @click="reloadSummary">
          重试
        </button></template
      >
      <template v-else>正在读取作答记录…</template>
    </p>
    <ul v-if="matches.length" class="catalog__results" aria-label="算法列表">
      <li v-for="(item, index) in matches" :key="item.slug">
        <RouterLink
          class="catalog__course"
          :data-lesson="item.slug"
          :title="item.name + ' · ' + item.inputMode"
          :to="workbenchLocation(item.category, item.slug)"
          @click="rememberLesson($event, item.slug)"
        >
          <CourseThumbnail v-if="item.learningMode === 'guided'" :slug="item.slug" />
          <span v-else class="catalog__icon"
            ><component :is="catIcon(item.category)" :size="19" aria-hidden="true"
          /></span>
          <div class="catalog__course-info">
            <p class="catalog__meta">
              <span v-if="keyword.trim() && !category">{{ item.categoryName }}</span>
              <span v-if="item.learningMode === 'guided'" class="catalog__guided"
                >逐步讲解 · 可预测</span
              >
              <span v-else-if="item.hasPrediction" class="catalog__mode">含预测练习</span>
              <span class="catalog__state" :data-state="item.state">{{ filters[item.state] }}</span>
            </p>
            <h2>{{ item.name }}</h2>
            <p
              v-if="item.progress || (item.practiced && item.state !== 'practiced')"
              class="catalog__progress"
            >
              <span v-if="item.progress"
                >{{ item.progress.finished && completed.has(item.slug) ? '回看' : '继续' }}
                {{ item.progress.stepLabel }}</span
              >
              <span v-if="item.practiced">已练习</span>
            </p>

            <p class="catalog__description" :title="item.desc">
              {{ item.shortDesc || item.desc }}
            </p>
          </div>
          <ChevronRight class="catalog__arrow" :size="16" aria-hidden="true" />
        </RouterLink>
        <RouterLink
          v-if="item.pending.length"
          class="catalog__retry"
          :data-lesson="'retry-' + item.slug"
          @click="rememberLesson($event, 'retry-' + item.slug)"
          :to="retryLocation(item, index)"
          :aria-label="item.name + '，待复习 ' + item.pending.length + ' 题，重做最近错题'"
        >
          待复习 {{ item.pending.length }} 题 <span>重做最近错题 →</span>
        </RouterLink>
      </li>
    </ul>
    <section v-else-if="!needsSummary" class="catalog__empty" aria-label="无搜索结果">
      <template v-if="status === 'retry' && !stats.pending.length">
        <h2>暂无待复习的错题</h2>
        <p>可以清空筛选，继续学习其他课程。</p>
      </template>
      <template v-else>
        <h2>没有找到匹配的算法</h2>
        <p>试试其他关键词，或清空分类和学习状态筛选。</p>
      </template>
      <button type="button" class="btn btn--ghost" @click="clearSearch(true)">清空筛选</button>
    </section>
    <nav
      v-if="!keyword && !category && status === 'all'"
      class="catalog__paths"
      aria-labelledby="catalog-paths-title"
    >
      <h2 id="catalog-paths-title">学习路径</h2>
      <RouterLink
        v-for="path in learningPaths"
        :key="path.name"
        :to="path.to"
        :data-lesson="`path-${path.to.params.slug}`"
        @click="rememberLesson($event, `path-${path.to.params.slug}`)"
        >{{ path.name }}</RouterLink
      >
    </nav>
  </div>
</template>

<style scoped>
.catalog {
  max-width: 1144px;
  padding: clamp(14px, 3vw, 32px) clamp(14px, 4vw, 30px) 46px;
}

.catalog :is(a, button, select):focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 3px;
}

.overview {
  display: grid;
  gap: 7px 24px;
  margin: 0 0 12px;
  font-size: 0.88rem;
  color: var(--text2);
}
.stats-toggle {
  border: 0;
  background: transparent;
  color: var(--text2);
  font: inherit;
  padding: 6px 0;
  justify-self: start;
  cursor: pointer;
}
.stats-toggle:hover,
.stats-toggle:focus-visible {
  color: var(--primary);
}
.stats-body {
  display: grid;
  gap: 7px;
}
.overview-line {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 1.1em;
  align-items: baseline;
}
.overview strong {
  color: var(--text1);
}
.overview progress {
  width: 100%;
  height: 7px;
  appearance: none;
  border: none;
  background: var(--bg2);
  border-radius: 6px;
  overflow: hidden;
  accent-color: var(--primary);
}
.overview progress::-webkit-progress-bar {
  background: var(--bg2);
}
.overview progress::-webkit-progress-value {
  background: var(--primary);
  border-radius: 6px;
}
.overview a {
  color: var(--primary);
  font-weight: 600;
  justify-self: start;
  line-height: 2;
}
@media (min-width: 760px) {
  .overview {
    grid-template-columns: 1fr auto;
  }
  .overview .stats-toggle {
    grid-column: 1/-1;
  }
  .overview > :is(a, span) {
    grid-area: 1/2/2/3;
    align-self: center;
  }
}
@media (max-width: 380px) {
  .overview {
    font-size: 0.8rem;
  }
  .overview-line {
    gap: 3px 9px;
  }
}
.catalog__intro {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18px;
  margin-bottom: 12px;
}

.catalog__intro h1 {
  margin: 0;
  font-size: clamp(1.8rem, 5vw, 2.6rem);
  line-height: 1.15;
  font-weight: 750;
}

.catalog__intro p {
  margin: 8px 0 0;
  color: var(--text2);
  font-size: 0.94rem;
}

.catalog__intro > div,
.catalog__continue,
.catalog__continue > span {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
}
.catalog__continue {
  color: var(--primary-deep);
  min-height: 36px;
  gap: 5px;
  font-size: 14px;
}
.catalog__continue small {
  color: var(--text2);
  font-size: 13px;
}
.catalog__continue:hover strong {
  text-decoration: underline;
}
.catalog__search input {
  scroll-margin-top: 72px;
}
.catalog__search {
  display: flex;
  gap: 10px;
  align-items: center;
  min-height: 50px;
  padding-inline: 13px 6px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--bg2);
  color: var(--primary-deep);
}

.catalog__search:focus-within {
  border-color: var(--primary);
  box-shadow: 0 0 0 2px var(--primary-soft);
}

.catalog__search input {
  flex: 1;
  min-width: 0;
  min-height: 48px;
  border: none;
  outline: none;
  color: var(--text1);
  background: transparent;
  font: 1rem var(--font-sans);
}

.catalog__search input::-webkit-search-cancel-button {
  appearance: none;
}
.catalog__search input::placeholder {
  color: var(--text2);
  opacity: 0.9;
}

.catalog__search button {
  display: grid;
  min-width: 38px;
  min-height: 38px;
  place-items: center;
  border-radius: var(--radius-xs);
  color: var(--text2);
}

.catalog__search button:hover {
  background: var(--hover);
}

.catalog__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.catalog__filters button {
  min-height: 38px;
  padding: 4px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-xs);
  color: var(--text2);
  font-size: 0.88rem;
  background: var(--bg2);
}

.catalog__filters button:hover {
  border-color: var(--primary);
}

.catalog__filters button[aria-pressed='true'] {
  border-color: var(--primary-line);
  background: var(--tab-on-bg);
  color: var(--tab-on-fg);
  font-weight: 650;
}

.catalog__count {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 10px 0 8px;
  color: var(--text2);
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
}

.catalog__count select,
.catalog__count button {
  min-height: 40px;
  padding: 0 10px;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border);
  background: var(--bg2);
  color: var(--text1);
  font: inherit;
  cursor: pointer;
}
.catalog__count select {
  margin-left: auto;
}
.catalog__count button,
.catalog__retry {
  background: rgba(var(--warning-rgb), 0.14);
  color: var(--text1);
}
.catalog__count button[aria-pressed='true'] {
  border-color: var(--warning);
}
.catalog__results li {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.catalog__retry {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  padding: 6px 13px;
  min-height: 44px;
  font-size: 0.84rem;
  border-radius: var(--radius-xs);
}
.catalog__retry:hover span {
  text-decoration: underline;
}
.catalog__progress {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 3px 0;
  color: var(--primary-deep);
  font-size: 0.8rem;
}
.catalog__state {
  margin-left: auto;
  white-space: nowrap;
}
.catalog__state:not([data-state='new'])::before {
  content: '';
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 4px;
  border-radius: 50%;
  background: var(--success);
}
.catalog__state[data-state='active']::before {
  background: var(--primary);
}
.catalog__results {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px 10px;
  padding: 0;
  margin: 0;
  list-style: none;
}

.catalog__course {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 11px;
  align-items: start;
  flex: 1;
  padding: 13px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--bg2);
  color: var(--text1);
}

.catalog__course:hover {
  border-color: var(--primary);
  background: var(--card-2);
}

.catalog__icon {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border-radius: var(--radius-xs);
  background: var(--primary-soft);
  color: var(--primary-deep);
}

.catalog__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  margin: 0;
  color: var(--text2);
  font-size: 0.76rem;
}

.catalog__mode {
  margin-inline-start: 7px;
}
.catalog__guided {
  color: var(--primary-deep);
}
.catalog__course h2 {
  margin: 3px 0;
  font-size: 1rem;
  line-height: 1.35;
}
.catalog__arrow {
  align-self: center;
  color: var(--text2);
}

.catalog__description {
  margin: 0;
  color: var(--text2);
  font-size: 0.82rem;
  line-height: 1.5;
}

.catalog__empty {
  padding: 24px;
  border: 1px dashed var(--border);
  border-radius: var(--radius);
  background: var(--bg2);
}

.catalog__empty h2 {
  margin: 0;
  font-size: 1rem;
}
.catalog__empty p {
  margin: 6px 0 12px;
  color: var(--text2);
}

.catalog__paths {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: 22px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
  font-size: 0.9rem;
}

.catalog__paths h2 {
  margin: 0;
  font-size: inherit;
}
.catalog__paths a {
  color: var(--primary-deep);
}
.catalog__paths a:hover {
  text-decoration: underline;
}

@media (max-width: 860px) {
  .catalog__results {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .catalog__intro p {
    display: none;
  }
  .catalog__intro {
    display: grid;
    gap: 12px;
    margin-bottom: 12px;
  }
  .catalog__continue {
    min-height: 36px;
  }
  .catalog__filters button {
    min-height: 36px;
    padding-inline: 9px;
  }
  .catalog__results {
    grid-template-columns: minmax(0, 1fr);
  }
}
.catalog__course-info {
  min-width: 0;
}
.catalog__description {
  overflow-wrap: anywhere;
}
.catalog__meta {
  gap: 6px;
}
.catalog__course {
  border: 0;
  border-bottom: 1px solid var(--border-soft);
  border-radius: 0;
  background: transparent;
  padding: 16px 8px;
}
.catalog__course:hover {
  background: var(--primary-soft);
  border-color: var(--primary-line);
}
.catalog__course-info {
  display: flex;
  flex-direction: column;
}
.catalog__course h2 {
  order: -1;
  margin: 0 0 4px;
}
.catalog__mode {
  margin: 0;
  color: var(--primary-deep);
}
.catalog__state[data-state='new'] {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.catalog__count .category-toggle {
  display: none;
}
.catalog__count .reset-filters {
  color: var(--primary-deep);
  border: none;
  background: none;
  padding-inline: 3px;
}
@media (max-width: 760px) {
  .catalog__filters:not(.is-expanded) {
    display: none;
  }
  .catalog__count .category-toggle {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    background: var(--bg2);
    color: var(--text1);
  }
  .catalog__count {
    gap: 6px;
  }
  .catalog__count button,
  .catalog__count select,
  .catalog__filters button,
  .catalog__search button {
    min-height: 44px;
  }
  .catalog__search button {
    min-width: 44px;
  }
  .catalog__count select {
    padding-inline: 4px;
  }
  .catalog__course {
    gap: 8px;
    padding: 11px;
  }
}
@media (min-width: 1000px) {
  .catalog__toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 12px 0;
  }
  .catalog__toolbar > div {
    margin: 0;
  }
  .catalog__count {
    margin-inline-start: auto;
  }
}
</style>
