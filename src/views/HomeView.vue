<script setup>
import CourseThumbnail from '@/components/CourseThumbnail.vue'
import { useRecordsStore, isLessonStorageKey } from '@/stores/records'
import { useAnswerStore, isAnswerStorageKey } from '@/practice/answerRecords'
import { appStorage } from '../lib/appStorage.js'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { RouterLink, onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import {
  ArrowRight,
  ChevronRight,
  Search,
  X,
  BookOpen,
  SearchX,
  SlidersHorizontal,
  ChevronDown,
  RotateCcw,
  ChartNoAxesColumn,
} from 'lucide-vue-next'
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
const statsTrigger = ref(null)
const overview = ref(null)
function closeStats() {
  if (!showStats.value) return
  showStats.value = false
  statsTrigger.value?.focus({ preventScroll: true })
}
function dismissStats(event) {
  if (showStats.value && !overview.value?.contains(event.target)) showStats.value = false
}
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
const expandedFilters = ref(false)
const categoryTrigger = ref(null)
function collapseFilters() {
  if (!expandedFilters.value || !categoryTrigger.value?.offsetWidth) return
  expandedFilters.value = false
  categoryTrigger.value.focus({ preventScroll: true })
}
function chooseCategory(id) {
  category.value = id
  collapseFilters()
}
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

// 检索态保持结果的原始顺序，避免把命中项拆成许多只有一条的分组。
const hasFilters = computed(() => Boolean(category.value || status.value !== 'all'))
const filtered = computed(() => Boolean(keyword.value.trim() || hasFilters.value))
const groups = computed(() => {
  if (filtered.value) return [{ id: 'results', name: '搜索结果', items: matches.value }]
  const sections = [{ id: 'guided', name: '引导学习', guided: true }, ...categories]
  const bySection = new Map(
    sections.map(({ id, name, guided }) => [id, { id, name, guided, items: [] }]),
  )
  for (const item of matches.value)
    bySection.get(item.learningMode === 'guided' ? 'guided' : item.category).items.push(item)
  return [...bySection.values()]
})

function clearSearch(resetCategory = false) {
  keyword.value = ''
  if (resetCategory) {
    expandedFilters.value = false
    category.value = ''
    status.value = 'all'
  }
  searchField.value?.focus()
}

function toggleAllRetries() {
  expandedFilters.value = false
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
  document.addEventListener('pointerdown', dismissStats)
  document.addEventListener('focusin', dismissStats)
  const position = ui.catalogReturn
  if (!position) return
  const { q = '', cat = '', status: previousStatus = 'all' } = position.location.query
  if (q !== keyword.value || cat !== category.value || previousStatus !== status.value) {
    ui.catalogReturn = null
    return
  }
  if (position.lesson === 'recommend-guided') showStats.value = true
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
  document.removeEventListener('pointerdown', dismissStats)
  document.removeEventListener('focusin', dismissStats)
  cancelAnimationFrame(restoreFrame)
})
</script>

<template>
  <div ref="catalogRoot" class="catalog container" :class="{ 'catalog--still': ui.reduceMotion }">
    <header class="catalog__intro">
      <h1>算法目录</h1>
      <RouterLink
        v-if="lastLearning"
        class="catalog__continue"
        data-lesson="continue-guided"
        :to="learningTarget"
        @click="rememberLesson($event, 'continue-guided')"
      >
        <strong v-if="lastLearning.finished && completed.has(lastLearning.slug)"
          >回看 {{ lastLearning.title }} 演示</strong
        >
        <strong v-else>继续学习 {{ lastLearning.title }}</strong>
        <span id="resume-step" :title="lastLearning.inputLabel"
          >{{
            lastLearning.order
              ? lastLearning.order === 'desc'
                ? '邻居降序 · '
                : '邻居升序 · '
              : ''
          }}{{ lastLearning.stepLabel }}</span
        >
        <ArrowRight :size="16" aria-hidden="true" />
      </RouterLink>
      <div class="catalog__search" role="search">
        <Search :size="18" aria-hidden="true" />
        <input
          ref="searchField"
          id="catalog-search"
          v-model="keyword"
          type="search"
          aria-label="搜索算法"
          placeholder="搜索算法或关键词"
          @keydown.esc.prevent="!$event.isComposing && clearSearch()"
        />
        <button v-if="keyword" type="button" aria-label="清空搜索" @click="clearSearch()">
          <X :size="17" aria-hidden="true" />
        </button>
      </div>
      <section class="overview" ref="overview" aria-label="学习进度" @keydown.esc.stop="closeStats">
        <button
          ref="statsTrigger"
          type="button"
          class="stats-toggle"
          :aria-expanded="showStats"
          aria-controls="course-details"
          @click="showStats = !showStats"
        >
          <ChartNoAxesColumn :size="18" aria-hidden="true" />
          学习进度 <ChevronDown :size="15" aria-hidden="true" />
        </button>
        <div id="course-stats" v-show="finishedCount || showStats">
          <progress
            aria-label="课程完成进度"
            :value="finishedCount"
            :max="catalog.length"
          ></progress>
          <div id="course-details" v-show="showStats">
            <strong>已看完 {{ finishedCount }} / {{ catalog.length }} 门</strong>
            <div class="overview-line">
              <span>引导课 {{ guidedCount }} / {{ featured.length }}</span>
              <span>已练习 {{ stats.practiced.size }} 门</span>
            </div>
            <RouterLink
              v-if="recommended && lastLearning && recommended.slug !== lastLearning.slug"
              :to="workbenchLocation(recommended.category, recommended.slug)"
              data-lesson="recommend-guided"
              @click="rememberLesson($event, 'recommend-guided')"
              >下一课 · {{ recommended.name }} <ArrowRight :size="16" aria-hidden="true"
            /></RouterLink>
            <span v-else-if="!recommended">引导课已全部看完</span>
          </div>
        </div>
      </section>
    </header>

    <div class="catalog__toolbar" @keydown.esc="collapseFilters">
      <button
        ref="categoryTrigger"
        class="category-toggle"
        :aria-label="(expandedFilters ? '收起分类' : '展开分类') + '，当前' + categoryLabel"
        type="button"
        aria-controls="category-options"
        :aria-expanded="expandedFilters"
        @click="expandedFilters = !expandedFilters"
      >
        <SlidersHorizontal :size="16" aria-hidden="true" />
        {{ category ? categoryLabel : '全部分类' }}
      </button>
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
          @click="chooseCategory(item.id)"
        >
          {{ item.name }}
        </button>
      </div>
      <div class="catalog__count">
        <span v-if="matches.length" role="status"
          >{{ filtered ? '找到' : '共' }} {{ matches.length }} 门</span
        >
        <StatusPicker ref="statusFilter" v-model="status" :options="filters" />
      </div>
    </div>

    <div class="catalog__actions" v-if="(hasFilters && matches.length) || stats.pending.length">
      <button
        v-if="stats.pending.length"
        type="button"
        class="retry-filter"
        :aria-pressed="status === 'retry' && !keyword && !category"
        @click="toggleAllRetries"
      >
        <RotateCcw :size="15" aria-hidden="true" /> 待复习 {{ stats.pending.length }} 题
      </button>
      <button
        v-if="matches.length && hasFilters"
        type="button"
        class="reset-filters"
        @click="clearSearch(true)"
      >
        <X :size="15" aria-hidden="true" /> 清空筛选
      </button>
    </div>
    <p v-if="needsSummary" role="status">
      <template v-if="summaryFailed"
        >作答记录暂时无法显示。<button class="btn btn--ghost" @click="reloadSummary">
          重试
        </button></template
      >
      <template v-else>正在读取作答记录…</template>
    </p>
    <div v-if="matches.length" class="catalog__results">
      <section
        v-for="group in groups"
        :key="group.id"
        class="catalog__group"
        :class="{ 'catalog__group--guided': group.guided }"
        :aria-label="group.name"
      >
        <div v-if="!filtered" class="catalog__heading">
          <component
            :is="group.guided ? BookOpen : catIcon(group.id)"
            :size="19"
            :stroke-width="1.8"
            aria-hidden="true"
          />
          <h2>{{ group.name }}</h2>
          <span v-if="group.guided" aria-hidden="true">逐步讲解 · 可预测</span>
        </div>
        <ul :aria-label="group.name">
          <li v-for="item in group.items" :key="item.slug">
            <RouterLink
              class="catalog__course"
              :data-lesson="item.slug"
              :title="item.desc"
              :aria-describedby="
                group.guided && item.slug === lastLearning?.slug ? 'resume-step' : undefined
              "
              :to="workbenchLocation(item.category, item.slug)"
              @click="rememberLesson($event, item.slug)"
            >
              <div class="catalog__course-info">
                <component
                  :is="filtered ? 'h2' : 'h3'"
                  class="catalog__course-title"
                  :aria-label="item.name"
                  >{{ item.name.replaceAll('-', ' · ') }}</component
                >
                <p class="catalog__description">{{ item.shortDesc || item.desc }}</p>
                <div class="catalog__meta">
                  <span v-if="item.learningMode === 'guided'" :class="{ 'sr-only': group.guided }"
                    >逐步讲解 · 可预测</span
                  >
                  <span v-else-if="item.hasPrediction" class="catalog__mode">含预测练习</span>
                  <span
                    class="catalog__state"
                    :class="{
                      'sr-only': item.state === 'new' || (item.progress && item.state === 'active'),
                    }"
                    :data-state="item.state"
                    >{{ filters[item.state] }}</span
                  >
                  <span
                    v-if="item.progress"
                    v-show="!group.guided || item.slug !== lastLearning?.slug"
                    class="catalog__progress"
                    >{{ item.progress.stepLabel }}</span
                  >
                  <span v-if="item.practiced && item.state !== 'practiced'">已练习</span>
                </div>
              </div>
              <CourseThumbnail v-if="group.guided" :slug="item.slug" />
              <ChevronRight v-else class="catalog__arrow" :size="17" aria-hidden="true" />
            </RouterLink>
            <RouterLink
              v-if="item.pending.length"
              class="catalog__retry"
              :data-lesson="'retry-' + item.slug"
              @click="rememberLesson($event, 'retry-' + item.slug)"
              :to="retryLocation(item, matches.indexOf(item))"
              :aria-label="item.name + '，待复习 ' + item.pending.length + ' 题，重做最近错题'"
            >
              待复习 {{ item.pending.length }} 题 <span>重做最近错题 →</span>
            </RouterLink>
          </li>
        </ul>
      </section>
    </div>
    <section v-else-if="!needsSummary" class="catalog__empty" aria-label="无搜索结果" role="status">
      <SearchX :size="32" :stroke-width="1.6" aria-hidden="true" />
      <h2>
        {{
          status === 'retry' && !stats.pending.length ? '暂无待复习的错题' : '没有找到匹配的算法'
        }}
      </h2>
      <button type="button" class="btn btn--ghost" @click="clearSearch(true)">清空筛选</button>
    </section>
    <nav v-if="!filtered" class="catalog__paths" aria-labelledby="catalog-paths-title">
      <h2 id="catalog-paths-title">学习路径</h2>
      <RouterLink
        v-for="path in learningPaths"
        :key="path.name"
        :to="path.to"
        :data-lesson="`path-${path.to.params.slug}`"
        @click="rememberLesson($event, `path-${path.to.params.slug}`)"
        >{{ path.name }} <ArrowRight :size="15" aria-hidden="true"
      /></RouterLink>
    </nav>
  </div>
</template>

<style scoped>
:global(.app:has(.catalog)) {
  background: var(--directory-bg);
}
.catalog {
  max-width: var(--directory-width);
  padding: 34px var(--directory-edge) 60px;
  --accent: var(--primary-deep);
  --quiet: var(--directory-sub);
  --line: var(--directory-line);
  --fast: 140ms cubic-bezier(0.2, 0.72, 0.24, 1);
  font-variant-numeric: tabular-nums;
}
.catalog :is(a, button):focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}
.catalog :is(a, button, input) {
  -webkit-tap-highlight-color: transparent;
}
.catalog :is(h1, h2, h3, p, ul) {
  margin: 0;
  padding: 0;
}
.catalog :is(a, button) {
  touch-action: manipulation;
  scroll-margin-block: 76px;
}
.sr-only {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.catalog__intro {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) clamp(288px, 30vw, 365px) auto;
  gap: 12px 24px;
  align-items: center;
}
.catalog h1 {
  font-size: 1.875rem;
  font-weight: 680;
  line-height: 1.25;
  letter-spacing: -0.025em;
}
.catalog__continue {
  max-width: 100%;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 9px;
  font-size: 0.875rem;
  color: var(--accent);
  min-height: 44px;
  justify-self: start;
}
.catalog__continue strong {
  font-weight: 600;
}
.catalog__continue span {
  font-size: 0.8125rem;
  color: var(--quiet);
}
.catalog__continue svg,
.catalog__arrow,
.catalog__paths svg {
  transition: transform var(--fast);
}
.catalog__search {
  grid-column: 3;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  color: var(--quiet);
  background: var(--directory-field);
  padding-inline-start: 14px;
  gap: 10px;
  transition:
    box-shadow var(--fast),
    color var(--fast);
}
.catalog__search:focus-within {
  color: var(--accent);
  box-shadow: inset 0 0 0 1.5px var(--accent);
}
.catalog__search input {
  appearance: none;
  border: 0;
  outline: none;
  background: none;
  flex: 1;
  width: 0;
  min-width: 0;
  caret-color: var(--accent);
  font: inherit;
  font-size: 0.9375rem;
  color: var(--text1);
  height: 100%;
  padding: 0 8px 0 0;
}
.catalog__search input::placeholder {
  color: var(--quiet);
  opacity: 1;
}
.catalog__search input::-webkit-search-cancel-button {
  display: none;
}
.catalog__search button {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border-radius: 10px;
}
.overview {
  height: 44px;
  justify-self: end;
  font-size: 0.875rem;
  color: var(--quiet);
}
.stats-toggle,
.category-toggle,
.catalog__actions button {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 0;
  min-height: 44px;
  font-size: inherit;
  white-space: nowrap;
  transition: color var(--fast);
}
.stats-toggle svg:last-child {
  transition: transform var(--fast);
}
.stats-toggle[aria-expanded='true'] svg:last-child {
  transform: rotate(180deg);
}
.stats-toggle[aria-expanded='true'] {
  color: var(--accent);
}
#course-stats {
  width: 100%;
}
.overview progress {
  display: block;
  appearance: none;
  width: 100%;
  height: 3px;
  border: 0;
  border-radius: 3px;
  overflow: hidden;
  background: var(--line);
  accent-color: var(--primary);
}
.overview progress::-webkit-progress-bar {
  background: var(--line);
}
.overview progress::-webkit-progress-value {
  background: var(--primary);
}
#course-details {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 8;
  padding: 18px;
  display: grid;
  gap: 12px;
  width: min(288px, calc(100vw - 32px));
  border: 1px solid var(--line);
  background: var(--bg2);
  border-radius: 14px;
  box-shadow: var(--shadow-lg);
  max-height: min(53dvh, 230px);
  overflow: auto;
}
#course-details strong {
  color: var(--text1);
  font-size: 1rem;
}
.overview-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
#course-details a {
  border-top: 1px solid var(--line);
  display: flex;
  gap: 4px;
  align-items: center;
  padding-top: 10px;
  min-height: 42px;
  color: var(--accent);
}
.catalog__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--line);
  gap: 0 12px;
  margin-top: 20px;
  font-size: 0.9375rem;
}
.catalog__filters {
  display: flex;
  gap: clamp(15px, 2vw, 32px);
  align-items: center;
}
.catalog__filters button {
  position: relative;
  min-height: 48px;
  color: var(--quiet);
  font: inherit;
  padding: 0 2px;
  transition: color var(--fast);
}
.catalog__filters button::after {
  content: '';
  position: absolute;
  inset: auto 0 -1px;
  height: 2px;
  background: var(--accent);
  border-radius: 2px;
  transform: scaleX(0.4);
  opacity: 0;
  transition:
    opacity var(--fast),
    transform var(--fast);
}
.catalog__filters button[aria-pressed='true'] {
  color: var(--accent);
  font-weight: 630;
}
.catalog__filters button[aria-pressed='true']::after {
  transform: scaleX(1);
  opacity: 1;
}
.category-toggle {
  display: none;
}
.catalog__count {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 0.875rem;
  white-space: nowrap;
  margin-left: auto;
}
.catalog__count [role='status'] {
  color: var(--quiet);
  font-size: 0.8125rem;
}
.catalog__count :deep(.picker) {
  font: inherit;
  padding: 0 0 0 12px;
  min-height: 44px;
  border-radius: 8px;
  background: none;
  position: relative;
  transition: color var(--fast);
}
.catalog__count [role='status'] + :deep(.picker)::before {
  content: '';
  position: absolute;
  left: 0;
  top: calc(50% - 7px);
  width: 1px;
  height: 14px;
  background: var(--line);
}
.catalog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 20px;
  font-size: 0.875rem;
  color: var(--quiet);
}
.retry-filter {
  color: var(--accent);
  margin-right: auto;
}
.catalog__heading {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 27px 0 4px;
}
.catalog__heading svg {
  color: var(--accent);
}
.catalog__group:not(.catalog__group--guided) .catalog__heading h2 {
  font-weight: 680;
}
.catalog h2 {
  font-size: 1.125rem;
  line-height: 1.5;
  font-weight: 650;
}
.catalog__heading span {
  color: var(--quiet);
  font-size: 0.8125rem;
  margin-left: 4px;
}
.catalog__group ul {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 48px;
}
.catalog__group li {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-bottom: 1px solid var(--line);
}
.catalog__course {
  flex: 1;
  display: flex;
  min-width: 0;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  min-height: 74px;
  padding: 12px 4px;
  position: relative;
  transition:
    background-color var(--fast),
    color var(--fast);
}
.catalog .catalog__course-title {
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
  text-wrap: pretty;
}
.catalog__course-info {
  min-width: 0;
  flex: 1;
}
.catalog__course .catalog__description {
  margin-top: 4px;
  line-height: 1.5;
  color: var(--quiet);
  font-size: 0.875rem;
  overflow-wrap: anywhere;
  text-wrap: pretty;
}
.catalog__arrow {
  flex: none;
  color: var(--quiet);
  opacity: 0.66;
}
.catalog__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 12px;
  font-size: 0.8125rem;
  color: var(--accent);
}
.catalog__meta > :not(.sr-only) {
  margin-top: 6px;
}
.catalog__retry {
  display: flex;
  min-height: 44px;
  align-items: center;
  justify-content: space-between;
  color: var(--accent);
  font-size: 0.875rem;
}
.catalog__group--guided .catalog__heading {
  margin: 22px 0 13px;
}
.catalog__group--guided ul {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}
.catalog__group--guided li {
  border: 0;
}
.catalog__group--guided .catalog__course {
  --tint: #5c48d4;
  --ink: var(--tint);
  --wash: color-mix(in srgb, var(--tint) 10%, var(--directory-bg));
  background: var(--wash);
  border-radius: 14px;
  padding: 16px 20px;
  min-height: 122px;
  gap: 8px;
}
.catalog__group--guided [data-lesson='linked-list-insert'] {
  --tint: #05746c;
}
.catalog__group--guided [data-lesson='quick-sort-lomuto'] {
  --tint: #aa5021;
}
[data-theme='dark'] .catalog__group--guided .catalog__course {
  --tint: #ae9cff;
  --wash: color-mix(in srgb, var(--tint) 13%, var(--directory-bg));
}
[data-theme='dark'] .catalog__group--guided [data-lesson='linked-list-insert'] {
  --tint: #65d9c1;
}
[data-theme='dark'] .catalog__group--guided [data-lesson='quick-sort-lomuto'] {
  --tint: #ffb477;
}
.catalog__group--guided .catalog__course-title {
  font-size: 1.125rem;
  font-weight: 650;
}
.catalog__group--guided .catalog__description {
  color: color-mix(in srgb, var(--text1) 74%, var(--tint) 26%);
  margin-top: 8px;
  text-wrap: balance;
}
.catalog__group--guided .catalog__meta {
  color: var(--text1);
}
.catalog__empty {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 16px;
  min-height: 240px;
}
.catalog__empty svg {
  color: var(--quiet);
}
.catalog__paths {
  display: flex;
  align-items: center;
  gap: 10px 26px;
  flex-wrap: wrap;
  margin-top: 36px;
}
.catalog__paths a {
  display: flex;
  align-items: center;
  color: var(--accent);
  gap: 8px;
  font-size: 0.875rem;
  min-height: 44px;
}
@media (hover: hover) {
  .catalog :is(button, .catalog__course):hover {
    color: var(--accent);
  }
  .catalog__course:hover .catalog__arrow,
  .catalog__paths a:hover svg,
  .catalog__continue:hover svg {
    transform: translateX(3px);
  }
  .catalog__group--guided .catalog__course:hover {
    color: var(--ink);
    background: color-mix(in srgb, var(--tint) 6%, var(--wash));
  }
  .catalog__retry:hover span {
    text-decoration: underline;
  }
}
.catalog__course:active {
  color: var(--accent);
  background: var(--directory-field);
}
.catalog button:active {
  color: var(--accent);
}
@media (max-width: 1080px) {
  .catalog__intro {
    gap: 10px 16px;
  }
  .catalog__group--guided ul {
    gap: 12px;
  }
  .catalog__group--guided .catalog__course {
    padding: 15px;
  }
  .catalog__group--guided .catalog__course-title {
    font-size: 1rem;
  }
  .catalog__group--guided .catalog__course .course-art {
    width: 34%;
  }
}
@media (max-width: 900px) {
  .catalog {
    padding-top: 20px;
  }
  .catalog__intro {
    grid-template-columns: auto minmax(0, 1fr) auto;
  }
  .catalog__search {
    grid-column: 2;
    max-width: 360px;
    width: 100%;
    justify-self: end;
  }
  .catalog__search input {
    font-size: 1rem;
  }
  .catalog__continue {
    grid-area: 2/1 / auto/-1;
    min-height: 36px;
  }
  .catalog h1 {
    font-size: 1.5rem;
  }
  .catalog__toolbar {
    margin-top: 10px;
    flex-wrap: wrap;
    font-size: 0.875rem;
  }
  .catalog__filters {
    display: none;
    flex-basis: 100%;
    order: 3;
  }
  .catalog__filters.is-expanded {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 2px;
    padding: 6px 0 10px;
  }
  .catalog__filters button {
    border-radius: 8px;
    min-height: 44px;
  }
  .catalog__filters button[aria-pressed='true'] {
    background: var(--primary-soft);
  }
  .catalog__filters button::after {
    display: none;
  }
  .category-toggle {
    display: inline-flex;
    color: var(--text1);
  }
  .catalog__group ul {
    column-gap: 24px;
  }
  .catalog__group--guided ul {
    gap: 10px;
  }
  .catalog__group--guided .catalog__course {
    padding: 14px;
    gap: 6px;
  }
  .catalog__group--guided .catalog__description {
    font-size: 0.8125rem;
  }
  .catalog__group--guided .catalog__course .course-art {
    width: 29%;
  }
  .catalog__heading,
  .catalog__group--guided .catalog__heading {
    margin: 20px 0 10px;
  }
}
@media (max-width: 720px) {
  .catalog {
    padding-top: 14px;
    padding-bottom: 28px;
  }
  .catalog__intro {
    grid-template-columns: 1fr auto;
    gap: 8px 10px;
  }
  .catalog__search {
    grid-area: 3/1/4/-1;
    max-width: none;
  }
  .catalog__intro:not(:has(.catalog__continue)) .catalog__search {
    grid-row: 2;
  }
  .overview {
    grid-area: 1/2;
  }
  .catalog__continue {
    gap: 2px 8px;
    min-height: 38px;
  }
  .catalog__toolbar {
    margin-top: 5px;
  }
  .catalog__count {
    gap: 10px;
  }
  .catalog__filters.is-expanded {
    grid-template-columns: repeat(3, 1fr);
  }
  .catalog__group ul {
    grid-template-columns: 1fr;
  }
  .catalog__heading {
    margin: 22px 0 0;
  }
  .catalog__group--guided .catalog__heading {
    margin: 14px 0 10px;
  }
  .catalog h2 {
    font-size: 1.0625rem;
  }
  .catalog__course {
    padding: 12px 0;
    min-height: 74px;
  }
  .catalog__group--guided .catalog__course {
    min-height: 80px;
    padding: 12px 14px;
    gap: 8px;
    border-radius: 12px;
  }
  .catalog__group--guided .catalog__course .course-art {
    width: 24%;
    max-width: 86px;
  }
  .catalog__group--guided .catalog__description {
    margin-top: 4px;
  }
  .catalog__paths {
    flex-direction: column;
    gap: 0;
    align-items: stretch;
  }
  .catalog__paths h2 {
    margin-bottom: 6px;
  }
  .catalog__paths a {
    justify-content: space-between;
  }
}
@media (max-width: 370px) {
  .catalog {
    padding-top: 9px;
  }
  .catalog__intro {
    gap: 5px 8px;
  }
  .catalog__group--guided .catalog__course .course-art {
    width: 22%;
  }

  .catalog__count {
    font-size: 0.8125rem;
    gap: 8px;
  }
  .catalog__count :deep(.picker) {
    padding-left: 8px;
  }
  .catalog__toolbar {
    gap: 0 4px;
  }
  .catalog__group--guided .catalog__course {
    padding: 10px 12px;
    min-height: 74px;
  }
  .catalog__group--guided ul {
    gap: 8px;
  }
}
@media (max-height: 500px) and (min-width: 721px) and (max-width: 900px) {
  .catalog {
    padding-top: 10px;
  }
  .catalog__toolbar {
    margin-top: 4px;
  }
  .catalog__group--guided .catalog__heading {
    margin: 12px 0 8px;
  }
  .catalog__group--guided .catalog__course {
    min-height: 110px;
  }
}
/* 横屏还要为底部四个导航留位。搜索和进度回到同一行。 */
@media (min-width: 511px) and (max-width: 720px) and (max-height: 500px) {
  :global(.app:has(.catalog)) {
    --header-h: 48px;
  }
  .catalog {
    padding-top: 4px;
  }
  .catalog__intro {
    grid-template-columns: auto minmax(0, 1fr) auto;
    row-gap: 0;
  }
  .catalog__intro .catalog__search,
  .catalog__intro:not(:has(.catalog__continue)) .catalog__search {
    grid-area: 1/2;
  }
  .overview {
    grid-area: 1/3;
  }
  .catalog__toolbar {
    margin-top: 0;
  }
  .catalog__group--guided .catalog__heading {
    margin: 9px 0 6px;
  }
  .catalog__group--guided .catalog__course {
    min-height: 64px;
    padding: 7px 14px;
  }
  .catalog__group--guided .catalog__course .course-art {
    max-width: 58px;
  }
  .catalog__filters.is-expanded {
    grid-template-columns: repeat(5, 1fr);
  }
}
@media (min-width: 901px) and (max-height: 500px) {
  .catalog__group--guided .catalog__heading {
    margin: 14px 0 8px;
  }
  .catalog__group--guided .catalog__course {
    min-height: 110px;
    padding-block: 10px;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .catalog:not(.catalog--still) #course-details,
  .catalog:not(.catalog--still) .catalog__filters.is-expanded {
    transition:
      opacity var(--fast),
      transform var(--fast);
  }
  @starting-style {
    .catalog:not(.catalog--still) #course-details,
    .catalog:not(.catalog--still) .catalog__filters.is-expanded {
      opacity: 0;
      transform: translateY(-4px);
    }
  }
}
@media (prefers-reduced-motion: reduce) {
  .catalog :is(a, button) svg {
    transform: none !important;
  }
}
.catalog--still :is(a, button, svg, .catalog__search),
.catalog--still button::after {
  transition: none;
}
.catalog--still :is(a, button) svg {
  transform: none !important;
}
</style>
