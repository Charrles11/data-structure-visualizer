import { defineStore } from 'pinia'

/** 分工 E 的独立作答记录，不改写原有播放记录存储。 */
export const BFS_ANSWER_STORAGE_KEY = 'tuzhan.practice.bfs-answers.v1'

export const useBfsAnswerStore = defineStore('bfsAnswerRecords', {
  state: () => ({
    records: [],
    loaded: false,
  }),

  actions: {
    load() {
      if (this.loaded) return
      try {
        const raw = localStorage.getItem(BFS_ANSWER_STORAGE_KEY)
        const parsed = raw ? JSON.parse(raw) : []
        this.records = Array.isArray(parsed)
          ? parsed.filter((r) => r && typeof r.id === 'string' && r.kind === 'bfs-answer')
          : []
      } catch {
        this.records = []
      }
      this.loaded = true
    },

    persist() {
      try {
        localStorage.setItem(BFS_ANSWER_STORAGE_KEY, JSON.stringify(this.records))
      } catch {
        /* 浏览器禁用存储时保留当前页面状态。 */
      }
    },

    /** 同一次作答使用固定 id，重复提交只返回原记录。 */
    add(record) {
      this.load()
      const existing = this.records.find((r) => r.id === record.id)
      if (existing) return existing

      const now = new Date()
      const saved = {
        ...record,
        kind: 'bfs-answer',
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
