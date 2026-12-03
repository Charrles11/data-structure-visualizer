<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Trash2, Timer, Flame, Layers, ChevronLeft, ChevronRight, CircleCheck, CircleDashed } from 'lucide-vue-next'
import { categories } from '@/data/algorithms'
import { useRecordsStore } from '@/stores/records'

const router = useRouter()
const store = useRecordsStore()

const catFilter = ref('all')
const statusFilter = ref('all')
const sortBy = ref('recent')
const page = ref(1)
const PAGE_SIZE = 6

onMounted(() => store.load())

const filtered = computed(() => {
  let arr = store.records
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

function fmt(sec) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m ? `${m} 分 ${s} 秒` : `${s} 秒`
}

function resetPage() {
  page.value = 1
}

function del(id) {
  store.remove(id)
  if (page.value > totalPages.value) page.value = totalPages.value
}

function goAlgo(r) {
  const cat = categories.find((c) => c.name === r.categoryName)
  if (!cat) return
  router.push({ name: 'workbench', params: { category: cat.id, slug: r.algoKey } })
}
</script>

<template>
  <div class="pv container">
    <header class="pv__head">
      <div>
        <h1 class="pv__title">练习与记录</h1>
        <p class="pv__sub">每跑完一次演示记一条，数据存在本机浏览器里，换设备不会同步</p>
      </div>
      <button class="btn btn--ghost btn--sm" @click="store.reset()">恢复示例数据</button>
    </header>

    <div class="pv__stats">
      <div class="sbox">
        <Layers :size="16" />
        <div><strong>{{ store.count }}</strong><span>条记录</span></div>
      </div>
      <div class="sbox">
        <Timer :size="16" />
        <div><strong>{{ store.totalMinutes }}</strong><span>分钟总时长</span></div>
      </div>
      <div class="sbox">
        <Flame :size="16" />
        <div><strong>{{ store.streakDays }}</strong><span>天连续练习</span></div>
      </div>
    </div>

    <div class="pv__filters">
      <div class="pv__group">
        <span class="pv__label">分类</span>
        <select v-model="catFilter" class="field pv__select" @change="resetPage">
          <option value="all">全部</option>
          <option v-for="n in catNames.slice(1)" :key="n" :value="n">{{ n }}</option>
        </select>
      </div>
      <div class="pv__group">
        <span class="pv__label">状态</span>
        <select v-model="statusFilter" class="field pv__select" @change="resetPage">
          <option value="all">全部</option>
          <option value="done">已完成</option>
          <option value="doing">未完成</option>
        </select>
      </div>
      <div class="pv__group">
        <span class="pv__label">排序</span>
        <select v-model="sortBy" class="field pv__select" @change="resetPage">
          <option value="recent">最近优先</option>
          <option value="long">耗时最长</option>
          <option value="algo">按算法名</option>
        </select>
      </div>
      <button class="pv__clear" @click="store.clear()">
        <Trash2 :size="13" />
        清空全部
      </button>
    </div>

    <div v-if="paged.length" class="table">
      <div class="table__head">
        <span>算法</span>
        <span>输入数据</span>
        <span>耗时</span>
        <span>时间</span>
        <span>状态</span>
        <span />
      </div>
      <div v-for="r in paged" :key="r.id" class="row" @click="goAlgo(r)">
        <div class="row__algo">
          <strong>{{ r.algoName }}</strong>
          <span>{{ r.categoryName }}</span>
        </div>
        <code class="row__vals">{{ r.values }}</code>
        <span class="row__dur">{{ fmt(r.seconds) }}</span>
        <span class="row__time">{{ r.date }} {{ r.time }}</span>
        <span class="row__status" :class="{ 'is-done': r.finished }">
          <CircleCheck v-if="r.finished" :size="13" />
          <CircleDashed v-else :size="13" />
          {{ r.finished ? '已完成' : '未完成' }}
        </span>
        <button class="row__del" title="删除这条记录" @click.stop="del(r.id)">
          <Trash2 :size="13" />
        </button>
      </div>
    </div>

    <div v-else class="pv__empty">
      <p>没有符合条件的记录</p>
      <button class="btn btn--primary btn--sm" @click="router.push('/')">去算法目录挑一个</button>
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
  </div>
</template>

<style scoped>
.pv {
  padding: 32px 20px 60px;
}

.pv__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.pv__title {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
}

.pv__sub {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--text3);
}

.pv__stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin: 24px 0 20px;
}

.sbox {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg1);
  color: var(--primary);
}

.sbox strong {
  display: block;
  font-size: 22px;
  font-weight: 700;
  color: var(--text1);
  font-variant-numeric: tabular-nums;
}

.sbox span {
  font-size: 12px;
  color: var(--text3);
}

.pv__filters {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius) var(--radius) 0 0;
  background: var(--bg2);
  border-bottom: none;
}

.pv__group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.pv__label {
  font-size: 12px;
  color: var(--text3);
}

.pv__select {
  height: 30px;
  background: var(--bg1);
}

.pv__clear {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  font-size: 12px;
  color: var(--text3);
  transition: color 0.2s ease;
}

.pv__clear:hover {
  color: var(--error);
}

.table {
  border: 1px solid var(--border);
  border-radius: 0 0 var(--radius) var(--radius);
  overflow: hidden;
}

.table__head,
.row {
  display: grid;
  grid-template-columns: 1.5fr 1.4fr 0.7fr 1.1fr 0.8fr 32px;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
}

.table__head {
  height: 38px;
  font-size: 11.5px;
  color: var(--text3);
  background: var(--bg1);
  border-bottom: 1px solid var(--border);
}

.row {
  min-height: 58px;
  border-bottom: 1px solid var(--border);
  background: var(--bg1);
  cursor: pointer;
  transition: background-color 0.18s ease;
}

.row:last-child {
  border-bottom: none;
}

.row:hover {
  background: rgba(var(--primary-rgb), 0.04);
}

.row__algo strong {
  display: block;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text1);
}

.row__algo span {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--text3);
}

.row__vals {
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row__dur,
.row__time {
  font-size: 12px;
  color: var(--text3);
  font-variant-numeric: tabular-nums;
}

.row__status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  color: var(--text3);
}

.row__status.is-done {
  color: var(--primary);
}

.row__del {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 4px;
  color: var(--text3);
  transition: all 0.2s ease;
}

.row__del:hover {
  color: var(--error);
  background: var(--bg3);
}

.pv__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 60px 0;
  border: 1px dashed var(--border);
  border-radius: 0 0 var(--radius) var(--radius);
  color: var(--text3);
  font-size: 13px;
}

.pv__empty p {
  margin: 0;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 18px;
}

.pager__btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--border);
  border-radius: 4px;
  color: var(--text1);
}

.pager__btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.pager__text {
  font-size: 12px;
  color: var(--text3);
  font-variant-numeric: tabular-nums;
}

@media (max-width: 860px) {
  .pv__stats {
    grid-template-columns: 1fr;
  }

  .table__head {
    display: none;
  }

  .row {
    grid-template-columns: 1fr auto;
    grid-template-areas:
      'algo del'
      'vals vals'
      'meta meta';
    row-gap: 6px;
    padding: 12px 14px;
  }

  .row__algo { grid-area: algo; }
  .row__del { grid-area: del; }
  .row__vals { grid-area: vals; }
  .row__dur { grid-area: meta; }
  .row__time { display: none; }
  .row__status { display: none; }
}
</style>
