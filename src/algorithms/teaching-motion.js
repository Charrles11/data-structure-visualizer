// 仅投影已有快照，不改变算法步号、变量或学习记录。
export const motionLessons = new Set(['binary-search', 'prim', 'dijkstra', 'bellman'])

export function teachingChange(slug, before, after) {
  if (!before || !after || before.kind !== after.kind) return null
  if (slug === 'binary-search' && (before.low !== after.low || before.high !== after.high)) {
    return { range: { low: before.low, high: before.high } }
  }
  if (slug === 'prim' && after.visited.length === before.visited.length + 1) {
    const to = after.visited.at(-1)
    const edge = after.edges.find((e) => e.state === 'tree' && (e.u === to || e.v === to))
    if (edge) return { edge: { from: edge.u === to ? edge.v : edge.u, to } }
  }
  if (slug === 'dijkstra' || slug === 'bellman') {
    const edge = after.edges.find((e) => e.state === 'hot')
    if (!edge) return null
    const from = after.directed ? edge.u : after.current
    const to = from === edge.u ? edge.v : edge.u
    const distance = (state) => state.labels.find((label) => label.id === to)?.text
    return { edge: { from, to, updated: distance(before) !== distance(after) } }
  }
  return null
}
