<script setup>
/**
 * 练习与记录
 *   看板（4 个 KPI + 最近 7 天时长 + 分类分布）+ 明细表
 *   数据全部来自本地记录，不引图表库：柱状图和横条都是纯 CSS。
 */
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  Trash2, Timer, Flame, Layers, ChevronLeft, ChevronRight,
  CircleCheck, CircleDashed, TrendingUp, Sparkles,
} from 'lucide-vue-next'
import { categories } from '@/data/algorithms'
import { catIcon } from '@/lib/catIcons'
import { useRecordsStore } from '@/stores/records'

import { useBfsAnswerStore } from '@/practice/answerRecords'
import { bfsLinkQuery } from '@/algorithms/bfs-link'

const router = useRouter()
const store = useRecordsStore()
const answerStore = useBfsAnswerStore()

const catFilter = ref('all')
const statusFilter = ref('all')
const sortBy = ref('recent')
const page = ref(1)
const PAGE_SIZE = 6

onMounted(() => {
  store.load()
  answerStore.load()
})

function isDemo(record) {
  return record.demo === true || record.id.startsWith('seed')
}

const allRecords = computed(() => [...answerStore.records, ...store.records])
const activeRecords = computed(() => allRecords.value.filter((record) => !isDemo(record)))
const totalMinutes = computed(() => Math.round(activeRecords.value.reduce((sum, record) => sum + (record.seconds || 0), 0) / 60))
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
    const want = statusFilter.value === 'done'
    arr = arr.filter((r) => r.finished === want)
  }
  if (sortBy.value === 'recent') {
    arr = [...arr].sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1))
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

const doneRate = computed(() => {
  if (!activeRecords.value.length) return 0
  return Math.round((activeRecords.value.filter((r) => r.finished).length / activeRecords.value.length) * 100)
})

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
  const m = Math.round(sec / 60)
  return m ? `${m} 分` : `${sec} 秒`
}

function resetPage() {
  page.value = 1
}

function del(record) {
  if (record.kind === 'bfs-answer') answerStore.remove(record.id)
  else store.remove(record.id)
  if (page.value > totalPages.value) page.value = totalPages.value
}

function clearAll() {
  answerStore.clear()
  store.clear()
  resetPage()
}

function goAlgo(record) {
  const cat = categories.find((category) => category.name === record.categoryName)
  if (!cat) return
  const query = record.kind === 'bfs-answer' && record.input ? bfsLinkQuery({
    input: record.input,
    presetId: null,
    step: record.step,
  }) : {}
  router.push({ name: 'workbench', params: { category: cat.id, slug: record.algoKey }, query })
}
</script>

<template>
  <div class="pv container">
    <header class="pv__head">
      <div>
        <span class="pv__eyebrow">
          <TrendingUp :size="13" />
          本地记录 · 不联网
        </span>
        <h1 class="pv__title">练习与记录</h1>
        <p class="pv__sub">演示和作答保存在这台设备。统计采用真实记录，示例单独标注。</p>
      </div>
      <div class="pv__actions">
        <RouterLink class="btn btn--primary" :to="{ name: 'workbench', params: { category: 'graph', slug: 'bfs' }, query: { practice: '1' } }">
          做一道 BFS 出队预测
        </RouterLink>
        <button class="pv__reset" @click="store.reset()">
          <Sparkles :size="13" />
          恢复示例数据
        </button>
      </div>
    </header>

    <!-- KPI -->
    <div class="pv__kpis">
      <div class="kpi">
        <span class="kpi__ico"><Layers :size="16" /></span>
        <strong>{{ activeRecords.length }}</strong>
        <span class="kpi__label">条记录</span>
      </div>
      <div class="kpi">
        <span class="kpi__ico"><Timer :size="16" /></span>
        <strong>{{ totalMinutes }}</strong>
        <span class="kpi__label">分钟总时长</span>
      </div>
      <div class="kpi">
        <span class="kpi__ico"><Flame :size="16" /></span>
        <strong>{{ streakDays }}</strong>
        <span class="kpi__label">天连续练习</span>
      </div>
      <div class="kpi">
        <span class="kpi__ico"><CircleCheck :size="16" /></span>
        <strong>{{ doneRate }}<i>%</i></strong>
        <span class="kpi__label">完成率</span>
      </div>
    </div>

    <!-- 图表 -->
    <div class="pv__charts">
      <section class="card chart">
        <header class="card__head">
          <h2>最近 7 天</h2>
          <span class="card__hint">共 {{ fmtShort(week.total) }}</span>
        </header>
        <div class="bars">
          <div v-for="d in week.days" :key="d.key" class="bars__col" :class="{ 'is-today': d.isToday }">
            <span class="bars__val">{{ d.seconds ? fmtShort(d.seconds) : '' }}</span>
            <div class="bars__track">
              <div
                class="bars__fill"
                :class="{ 'is-empty': !d.seconds }"
                :style="{ height: d.seconds ? Math.max(10, (d.seconds / week.max) * 100) + '%' : '3px' }"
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

    <!-- 明细 -->
    <section class="card list">
      <header class="card__head list__head">
        <h2>全部记录</h2>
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
              <option value="done">已完成</option>
              <option value="doing">未完成</option>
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
          <button class="pv__clear" @click="clearAll">
            <Trash2 :size="13" />
            清空全部
          </button>
        </div>
      </header>

      <div v-if="paged.length" class="rows">
        <div v-for="r in paged" :key="r.id" class="row" @click="goAlgo(r)">
          <span class="row__ico">
            <component :is="catIcon(catIdOf.get(r.categoryName))" :size="15" />
          </span>
          <div class="row__algo">
            <strong>{{ r.algoName }}</strong>
            <span>{{ r.categoryName }}<template v-if="isDemo(r)"> · 示例</template><template v-else-if="r.kind === 'bfs-answer'"> · {{ r.correct ? '答对' : '答错' }}</template></span>
          </div>
          <code class="row__vals">{{ r.values }}</code>
          <span class="row__dur">{{ fmt(r.seconds) }}</span>
          <span class="row__time">{{ r.date }}<i>{{ r.time }}</i></span>
          <span class="row__status" :class="{ 'is-done': r.finished }">
            <CircleCheck v-if="r.finished" :size="13" />
            <CircleDashed v-else :size="13" />
            {{ r.finished ? '已完成' : '未完成' }}
          </span>
          <button class="row__del" title="删除这条记录" @click.stop="del(r)">
            <Trash2 :size="13" />
          </button>
        </div>
      </div>

      <div v-else class="pv__empty">
        <span class="pv__empty-ico"><Layers :size="22" /></span>
        <p>{{ allRecords.length ? '没有符合筛选条件的记录' : '还没有练习记录' }}</p>
        <button class="pv__empty-btn" @click="router.push('/')">去算法目录挑一个</button>
      </div>

      <div v-if="filtered.length > PAGE_SIZE" class="pager">
        <button class="pager__btn" :disabled="page <= 1" @click="page--">
          <ChevronLeft :size="14" />
        </button>
        <span class="pager__text">{{ Math.min(page, totalPages) }} / {{ totalPages }}</span>
        <button class="pager__btn" :disabled="page >= totalPages" @click="page++">
          <ChevronRight :size="14" />
        </button>
      </div>
    </section>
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

.pv__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 99px;
  background: var(--primary-soft);
  font-size: 11.5px;
  color: var(--primary);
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
  color: var(--text3);
}

.pv__actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }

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
  transition: border-color 0.2s ease, color 0.2s ease;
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

.kpi strong i {
  font-size: 13px;
  font-style: normal;
  margin-left: 1px;
  color: var(--text3);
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
  background: linear-gradient(180deg, rgba(var(--primary-rgb), 0.42), rgba(var(--primary-rgb), 0.62));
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
  transition: color 0.2s ease, background-color 0.2s ease;
}

.pv__clear:hover {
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
  cursor: pointer;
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
  transition: opacity 0.16s ease, color 0.16s ease, background-color 0.16s ease;
}

.row:hover .row__del {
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
  width: 26px;
  height: 26px;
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

  .pv__charts {
    grid-template-columns: 1fr;
  }

  .row {
    grid-template-columns: 26px 1fr auto;
    grid-template-areas:
      'ico algo status'
      'ico vals dur';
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

  .row__time,
  .row__del {
    display: none;
  }

  .list__head {
    padding: 0 14px;
  }
}
</style>
