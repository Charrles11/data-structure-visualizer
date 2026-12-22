import { buildSteps, demoMeta } from '../data/algo/index.js'

const tracks = [
  { key: 'bubble-sort', name: '冒泡排序', comparisons: '比较', swaps: '交换' },
  { key: 'quick-sort-lomuto', name: 'Lomuto 快排', comparisons: '比较次数', swaps: '交换次数' },
]

export function compareSorts(source) {
  // Both lessons must accept every value, in exactly the order the learner entered it.
  const candidates = tracks.map((track) => demoMeta(track.key).parseInput(source))
  for (const result of candidates) {
    if (result.error) return { error: result.error }
  }
  const values = candidates[0].values
  const runs = tracks.map((track) => {
    const { frames, code } = buildSteps(track.key, values)
    return { ...track, frames, code }
  })
  if (runs.some((run) => !run.frames.length)) return { error: '无法生成这组数据的对比。' }
  return { values, runs }
}

export function sortCounts(run, index) {
  const vars = run.frames[index]?.vars ?? []
  const get = (name) => {
    const value = vars.find((v) => v.k === name)?.v
    return value == null ? '—' : Number(value)
  }
  return { comparisons: get(run.comparisons), swaps: get(run.swaps) }
}
