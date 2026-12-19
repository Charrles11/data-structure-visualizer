import { defineStore } from 'pinia'
import { isStoredRecord } from '../practice/recordSummary.js'

export const RECORDS_STORAGE_KEY = 'tuzhan.practice.records'

/**
 * 练习记录：数据持久化（localStorage）——课程要求「至少实现一次数据持久化」
 * 记录里存算法、输入数据、时长，用于练习页的列表、筛选、排序、分页
 */
export const useRecordsStore = defineStore('records', {
  state: () => ({
    records: [],
    loaded: false,
  }),

  getters: {
    count: (s) => s.records.length,
    totalMinutes: (s) => Math.round(s.records.reduce((a, r) => a + (r.seconds || 0), 0) / 60),
    streakDays: (s) => {
      const days = new Set(s.records.map((r) => r.date))
      let n = 0
      const d = new Date()
      for (;;) {
        const key = dayKey(d)
        if (!days.has(key)) break
        n++
        d.setDate(d.getDate() - 1)
      }
      return n
    },
  },

  actions: {
    load() {
      if (this.loaded) return
      try {
        const raw = localStorage.getItem(RECORDS_STORAGE_KEY)
        const records = raw === null ? seedRecords() : JSON.parse(raw)
        this.records = Array.isArray(records) ? records.filter(isStoredRecord) : []
      } catch {
        this.records = []
      }
      this.loaded = true
    },

    persist() {
      try {
        localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(this.records))
      } catch {
        /* 隐私模式下忽略 */
      }
    },

    add({ algoKey, algoName, categoryName, values, seconds, finished }) {
      this.load()
      const now = new Date()
      this.records.unshift({
        id: 'r' + now.getTime(),
        date: dayKey(now),
        time: now.toTimeString().slice(0, 5),
        algoKey,
        algoName,
        categoryName,
        values: values.join(','),
        seconds: Math.max(1, Math.round(seconds)),
        finished: Boolean(finished),
      })
      this.persist()
    },

    remove(id) {
      this.records = this.records.filter((r) => r.id !== id)
      this.persist()
    },

    clear() {
      this.records = []
      this.loaded = true
      this.persist()
    },

    reset() {
      this.load()
      this.records = [
        ...this.records.filter((record) => !record.id.startsWith('seed')),
        ...seedRecords(),
      ]
      this.persist()
    },
  },
})

function dayKey(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function seedRecords() {
  const today = new Date()
  const mk = (offset, algoKey, algoName, categoryName, values, seconds, finished) => {
    const d = new Date(today)
    d.setDate(d.getDate() - offset)
    return {
      id: 'seed' + offset + algoKey,
      date: dayKey(d),
      time: ['09:12', '14:38', '20:05', '21:40'][offset % 4],
      algoKey,
      algoName,
      categoryName,
      values,
      seconds,
      finished,
    }
  }
  return [
    mk(0, 'quick-sort', '快速排序', '排序', '49,38,65,97,76,13,27', 342, true),
    mk(1, 'bfs', '广度优先搜索-BFS', '图结构', 'A', 268, true),
    mk(2, 'link-head-node', '单链表-带头结点', '线性表', '10,20,30', 415, false),
    mk(3, 'quick-sort', '快速排序', '排序', '5,3,8,1,9,2', 290, true),
    mk(5, 'link-head-node', '单链表-带头结点', '线性表', '1,2,3,4', 196, true),
    mk(6, 'bfs', '广度优先搜索-BFS', '图结构', 'A', 233, true),
  ]
}
