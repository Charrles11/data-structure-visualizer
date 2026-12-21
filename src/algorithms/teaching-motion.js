import { describeFrameChange, pointerChanges } from './frame-change.js'

// 仅投影已有快照，不改变算法步号、变量或学习记录。
export const motionLessons = new Set([
  'binary-search',
  'string-kmp',
  'prim',
  'dijkstra',
  'bellman',
  'matrix-symmetric',
  'matrix-triangle',
  'matrix-tridiagonal',
])

export function teachingChange(slug, before, after) {
  if (!before || !after || before.kind !== after.kind) return null
  if (slug === 'binary-search' && (before.low !== after.low || before.high !== after.high)) {
    const pointers = pointerChanges(before, after)
    return pointers
      ? { range: { low: before.low, high: before.high }, pointers }
      : { range: { low: before.low, high: before.high } }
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
  if (motionLessons.has(slug) && after.kind === 'matrix') {
    // 按行序配对，不按值查找。镜像位置可以指向同一槽，带外零没有槽。
    const sources = after.cells.flatMap((row, r) =>
      row.flatMap((cell, c) => (cell.state === 'on' ? [{ r, c, value: cell.v }] : [])),
    )
    const targets = after.linear.flatMap((v, slot) => (v.on ? [{ slot, index: v.i }] : []))
    if (!sources.length || (targets.length !== 1 && targets.length !== sources.length)) return null
    return {
      transfers: sources.map((source, i) => ({
        ...source,
        ...targets[targets.length === 1 ? 0 : i],
        reverse: !!after.reverseMapping,
      })),
    }
  }
  if (slug === 'string-kmp' && after.fail && before.ti === after.ti && before.pi > after.pi) {
    return { shift: before.pi - after.pi }
  }
  if (after.kind === 'array' && !describeFrameChange(before, after)) {
    const pointers = pointerChanges(before, after)
    if (pointers) return { pointers }
  }
  return null
}
