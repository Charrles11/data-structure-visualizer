import { defineStore } from 'pinia'
import { isStoredRecord } from './recordSummary.js'

export const BFS_ANSWER_STORAGE_KEY = 'tuzhan.practice.bfs-answers.v1'
export const TRACK_ANSWER_STORAGE_KEY = 'tuzhan.practice.track-answers.v1'

const legacyKeys = [
  ['bfs-answer', BFS_ANSWER_STORAGE_KEY],
  ['track-answer', TRACK_ANSWER_STORAGE_KEY],
]
const recordPrefix = 'tuzhan.practice.answer.v2:'
const recordKey = (id) => recordPrefix + id

export function isPracticeAnswer(record) {
  return record?.kind === 'bfs-answer' || record?.kind === 'track-answer'
}

function validAnswer(record) {
  return isPracticeAnswer(record) && isStoredRecord(record) && typeof record.correct === 'boolean'
}

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function readLegacy() {
  return legacyKeys.flatMap(([kind, key]) => {
    const records = readJson(key)
    return Array.isArray(records)
      ? records.filter((record) => validAnswer(record) && record.kind === kind)
      : []
  })
}

function storedKeys() {
  return Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).filter(
    (key) => key?.startsWith(recordPrefix),
  )
}

function savedTime(record) {
  return Number.isFinite(record.savedAt)
    ? record.savedAt
    : Date.parse(record.date + 'T' + record.time) || 0
}

export function isAnswerStorageKey(key) {
  return (
    key == null || key.startsWith(recordPrefix) || legacyKeys.some(([, legacy]) => key === legacy)
  )
}

export const useAnswerStore = defineStore('practiceAnswerRecords', {
  state: () => ({
    records: [],
    temporary: [],
  }),

  actions: {
    load() {
      try {
        const records = new Map(readLegacy().map((record) => [record.id, record]))
        for (const key of storedKeys()) {
          const record = readJson(key)
          const id = key.slice(recordPrefix.length)
          // A deletion marker hides a legacy record without rewriting a shared list.
          if (record?.deleted === true) records.delete(id)
          else if (validAnswer(record) && record.id === id) records.set(id, record)
        }
        for (const record of this.temporary) records.set(record.id, record)
        this.records = [...records.values()].sort((a, b) => savedTime(b) - savedTime(a))
      } catch {
        // Keep records available in this tab if the browser blocks storage.
      }
    },

    add(record) {
      if (!isPracticeAnswer(record)) return null
      this.load()
      const existing = this.records.find(({ id }) => id === record.id)
      if (existing) return existing

      const now = new Date()
      const saved = {
        ...record,
        demo: false,
        date: dayKey(now),
        time: now.toTimeString().slice(0, 5),
        savedAt: Math.max(now.getTime(), savedTime(this.records[0] ?? {}) + 1),
      }
      // Different attempts use different keys, including simultaneous writes from other tabs.
      try {
        localStorage.setItem(recordKey(saved.id), JSON.stringify(saved))
      } catch {
        this.temporary.unshift(saved)
      }
      this.records.unshift(saved)
      return saved
    },

    remove(id) {
      try {
        const key = recordKey(id)
        if (readLegacy().some((record) => record.id === id)) {
          localStorage.setItem(key, JSON.stringify({ deleted: true }))
        } else {
          localStorage.removeItem(key)
        }
      } catch {
        // A blocked store still allows this tab to remove an in-memory answer.
      }
      this.temporary = this.temporary.filter((record) => record.id !== id)
      this.records = this.records.filter((record) => record.id !== id)
    },

    clear() {
      try {
        const keys = storedKeys()
        for (const [, key] of legacyKeys) localStorage.setItem(key, '[]')
        for (const key of keys) localStorage.removeItem(key)
      } catch {
        // A blocked store still allows this tab to clear in-memory answers.
      }
      this.temporary = []
      this.records = []
    },
  },
})

function dayKey(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
