import { appStorage } from '../lib/appStorage.js'
import { markRaw } from 'vue'
import { defineStore } from 'pinia'
import { buildSteps, hasDemo, demoMeta } from '@/data/algo'

/**
 * 播放器 store：共享状态的第一处（课程要求：至少一次共享状态管理）
 * 图形、代码高亮、步骤说明三处都从这里读同一份 frame，保证三者严格同步。
 */
const rateKey = 'tuzhan.playbackSpeed'
const rates = [0.5, 1, 1.5, 2]
function initialSpeed() {
  const rate = Number(appStorage.getItem(rateKey))
  return rates.includes(rate) ? rate : 0.5
}
export const usePlayerStore = defineStore('player', {
  state: () => ({
    algoKey: '',
    values: [10, 20, 30],
    detailed: false,
    frames: [],
    code: [],
    cursor: 0,
    playing: false,
    speed: initialSpeed(),
    timer: null,
    motionRequest: null,
  }),

  getters: {
    frame: (s) => s.frames[s.cursor] || null,
    total: (s) => s.frames.length,
    progress: (s) => (s.frames.length <= 1 ? 0 : s.cursor / (s.frames.length - 1)),
    atStart: (s) => s.cursor === 0,
    atEnd: (s) => s.cursor >= s.frames.length - 1,
    supported: (s) => hasDemo(s.algoKey),
    codeLines: (s) => s.code,
    currentLine: (s) => (s.frames[s.cursor] ? s.frames[s.cursor].line : -1),
    description: (s) => (s.frames[s.cursor] ? s.frames[s.cursor].desc : ''),
    canvasState: (s) => (s.frames[s.cursor] ? s.frames[s.cursor].state : null),
    vars: (s) => (s.frames[s.cursor] ? s.frames[s.cursor].vars : null),
  },

  actions: {
    // 快照只读，换课整体替换。离开页面时仅释放运行数据，保留倍速与持久化记录。
    release() {
      this.pause()
      this.frames = []
      this.code = []
      this.values = []
      this.cursor = 0
      this.algoKey = ''
      this.detailed = false
    },

    load(algoKey, values, detailed = algoKey === this.algoKey && this.detailed) {
      const meta = demoMeta(algoKey)
      const hasInput = Boolean(values?.length)
      const vals = hasInput ? values : meta?.def || []
      const { frames, code } = buildSteps(algoKey, vals, detailed)
      if (hasInput && !frames.length) return false

      this.pause()
      this.algoKey = algoKey
      this.detailed = detailed
      this.values = vals
      this.frames = markRaw(frames)
      this.code = code
      this.cursor = 0
      return true
    },

    /** 自定义代码：帧由解释器现算，直接灌进来 */
    loadFrames(frames, codeLines, key = '@custom', values = []) {
      this.pause()
      this.algoKey = key
      this.detailed = false
      this.values = values
      this.frames = Array.isArray(frames) ? markRaw(frames) : []
      this.code = Array.isArray(codeLines) ? codeLines : []
      this.cursor = 0
    },

    /* 手动切步时若正在播放，必须把待触发的定时器按新位置重排：
     * 否则连点「下一帧」会先跳一格、定时器到点再跳一格，视觉上像吞帧/多走一步。
     * 重排用 tick() 自己 clearTimeout 的语义，最终画面永远等于最新 cursor。 */
    stepForward() {
      if (this.atEnd) return
      this.cursor++
      this.motionRequest = { replay: false }
      if (this.atEnd) {
        clearTimeout(this.timer)
        this.timer = null
        this.playing = false
      } else if (this.playing) {
        this.tick()
      }
    },

    stepBack() {
      this.motionRequest = null
      if (this.cursor > 0) this.cursor--
      if (this.playing) this.tick()
    },

    replayFrame() {
      this.pause()
      if (!this.atStart) this.motionRequest = { replay: true }
    },

    /** 拖动或点击进度条：先暂停，落定后保持暂停（与 useStepPlayback 一致）。 */
    seek(i) {
      this.pause()
      this.cursor = Math.min(Math.max(0, i), Math.max(0, this.frames.length - 1))
    },

    toggle() {
      if (this.playing) this.pause()
      else this.play()
    },

    play() {
      if (this.frames.length < 2) return
      this.motionRequest = null
      if (this.atEnd) this.cursor = 0
      this.playing = true
      this.tick()
    },

    tick() {
      clearTimeout(this.timer)
      if (!this.playing) return
      this.timer = setTimeout(() => this.stepForward(), 1100 / this.speed)
    },

    pause() {
      this.playing = false
      this.motionRequest = null
      clearTimeout(this.timer)
      this.timer = null
    },

    // 仅用户主动选档时写偏好，临时教学示例仍可独立设速。
    chooseSpeed(v) {
      if (!rates.includes(v)) return
      appStorage.setItem(rateKey, String(v))
      this.setSpeed(v)
    },
    setSpeed(v) {
      this.speed = v
      if (this.playing) this.tick()
    },
  },
})
