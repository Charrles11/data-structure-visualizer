import { appStorage } from '../lib/appStorage.js'
import { defineStore } from 'pinia'
import { isStoredRecord } from '../practice/recordSummary.js'

export const RECORDS_STORAGE_KEY = 'tuzhan.practice.records'
const startedPrefix = 'tuzhan.started.v1:'
export function markStarted(slug) {
  const key = startedPrefix + slug
  if (!appStorage.getItem(key)) appStorage.setItem(key, '1')
}
const lessonPrefix = 'tuzhan.practice.lesson.v1:'
export const isLessonStorageKey = (key) =>
  key == null ||
  key === RECORDS_STORAGE_KEY ||
  key.startsWith(startedPrefix) ||
  key.startsWith(lessonPrefix)

function lessonKeys() {
  return appStorage.keys().filter((key) => key?.startsWith(lessonPrefix))
}

function readLegacy() {
  try {
    const raw = appStorage.getItem(RECORDS_STORAGE_KEY)
    const records = raw === null ? seedRecords() : JSON.parse(raw)
    return Array.isArray(records) ? records.filter(isStoredRecord) : []
  } catch {
    return []
  }
}

/**
 * 练习记录：数据持久化（localStorage）——课程要求「至少实现一次数据持久化」
 * 记录里存算法、输入数据、时长，用于练习页的列表、筛选、排序、分页
 */
export const useRecordsStore = defineStore('records', {
  state: () => ({
    records: [],
    started: new Set(),
  }),

  getters: {
    actual: (s) => s.records.filter((r) => !r.id.startsWith('seed') && r.demo !== true),
    count: (s) => s.actual.length,
    totalMinutes: (s) => Math.round(s.actual.reduce((a, r) => a + (r.seconds || 0), 0) / 60),
    streakDays: (s) => {
      const days = new Set(s.actual.map((r) => r.date))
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
      const rows = []
      const started = new Set()
      for (const key of appStorage.keys()) {
        if (key?.startsWith(startedPrefix) && appStorage.getItem(key) === '1')
          started.add(key.slice(startedPrefix.length))
        if (!key?.startsWith(lessonPrefix)) continue
        try {
          const record = JSON.parse(appStorage.getItem(key))
          if (isStoredRecord(record) && lessonPrefix + record.id === key) rows.push(record)
        } catch {
          // 单条损坏不影响其他演示。
        }
      }
      this.started = started
      this.records = [...rows.sort((a, b) => b.savedAt - a.savedAt), ...readLegacy()]
    },

    // 每次演示独立存储，避免两个标签页完成不同课程时相互覆盖。
    add({ algoKey, algoName, categoryName, values, seconds }) {
      const now = new Date()
      const record = {
        id: 'lesson-' + now.getTime() + '-' + Math.random().toString(36).slice(2),
        savedAt: now.getTime(),
        date: dayKey(now),
        time: now.toTimeString().slice(0, 5),
        algoKey,
        algoName,
        categoryName,
        values: Array.isArray(values) ? values.join(',') : values,
        seconds: Math.max(1, Math.round(seconds)),
        finished: true,
      }
      appStorage.setItem(lessonPrefix + record.id, JSON.stringify(record))
      this.load()
    },

    remove(id) {
      const key = lessonPrefix + id
      if (appStorage.getItem(key) !== null) appStorage.removeItem(key)
      else
        appStorage.setItem(
          RECORDS_STORAGE_KEY,
          JSON.stringify(readLegacy().filter((r) => r.id !== id)),
        )
      this.load()
    },

    clear() {
      for (const key of appStorage.keys())
        if (key?.startsWith(startedPrefix)) appStorage.removeItem(key)
      for (const key of lessonKeys()) appStorage.removeItem(key)
      appStorage.setItem(RECORDS_STORAGE_KEY, '[]')
      this.started.clear()
      this.records = []
    },

    reset() {
      const legacy = readLegacy().filter((record) => !record.id.startsWith('seed'))
      appStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify([...legacy, ...seedRecords()]))
      this.load()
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
