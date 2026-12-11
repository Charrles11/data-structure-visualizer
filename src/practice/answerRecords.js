import { defineStore } from 'pinia'
import { isStoredRecord } from './recordSummary.js'

/** 分工 E 的独立作答记录，不改写原有播放记录存储。 */
export const BFS_ANSWER_STORAGE_KEY = 'tuzhan.practice.bfs-answers.v1'
export const TRACK_ANSWER_STORAGE_KEY = 'tuzhan.practice.track-answers.v1'

const storageKeys = [
  ['bfs-answer', BFS_ANSWER_STORAGE_KEY],
  ['track-answer', TRACK_ANSWER_STORAGE_KEY],
]

export function isPracticeAnswer(record) {
  return record?.kind === 'bfs-answer' || record?.kind === 'track-answer'
}

function readAnswers(kind, key) {
  try {
    const records = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(records)
      ? records.filter((record) => isStoredRecord(record) && record.kind === kind && typeof record.correct === 'boolean')
      : []
  } catch {
    return []
  }
}

export const useAnswerStore = defineStore('practiceAnswerRecords', {
  state: () => ({
    records: [],
    loaded: false,
  }),

  actions: {
    load() {
      if (this.loaded) return
      // Keep the existing BFS data readable by earlier releases.
      this.records = storageKeys.flatMap(([kind, key]) => readAnswers(kind, key))
      this.loaded = true
    },

    persist() {
      for (const [kind, key] of storageKeys) {
        try {
          localStorage.setItem(key, JSON.stringify(this.records.filter((record) => record.kind === kind)))
        } catch {
          /* 浏览器禁用存储时保留当前页面状态。 */
        }
      }
    },

    /** 同一次作答使用固定 id，重复提交只返回原记录。 */
    add(record) {
      if (!isPracticeAnswer(record)) return null
      this.load()
      const existing = this.records.find((r) => r.id === record.id)
      if (existing) return existing

      const now = new Date()
      const saved = {
        ...record,
        demo: false,
        date: dayKey(now),
        time: now.toTimeString().slice(0, 5),
      }
      this.records.unshift(saved)
      this.persist()
      return saved
    },

    remove(id) {
      this.load()
      this.records = this.records.filter((r) => r.id !== id)
      this.persist()
    },

    clear() {
      this.records = []
      this.loaded = true
      this.persist()
    },
  },
})

function dayKey(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
