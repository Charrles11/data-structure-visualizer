import { allAlgorithms } from '../data/algorithms.js'

// 从 BFS 入门，再按教材顺序。跳过已看完的课程，走到末尾时补上前面遗漏的课。
export const guided = allAlgorithms
  .filter((item) => item.learningMode === 'guided')
  .sort((a, b) => Number(b.slug === 'bfs') - Number(a.slug === 'bfs'))

export function finishedSlugs(records) {
  return new Set(records.filter((r) => r.finished).map((r) => r.algoKey))
}

export function nextGuided(completed, current) {
  const start = guided.findIndex((item) => item.slug === current) + 1
  return [...guided.slice(start), ...guided.slice(0, start)].find(
    (item) => item.slug !== current && !completed.has(item.slug),
  )
}
