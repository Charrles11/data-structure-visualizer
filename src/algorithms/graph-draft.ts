import { shallowRef } from 'vue'
import type { BfsInput, NeighborOrder } from './bfs'
import { parseBfsInput } from './bfs'

// 每个标签页只共享明确应用过的图，课程进度与预测题仍各自独立。
export const appliedGraphs = shallowRef<Partial<Record<'dfs' | 'bfs', BfsInput>>>({})
export function rememberGraph(course: 'dfs' | 'bfs', graph: BfsInput) {
  appliedGraphs.value = { ...appliedGraphs.value, [course]: graph }
}
export function graphDraft(input: BfsInput) {
  return {
    nodes: input.nodes.join(' '),
    edges: input.edges.map((e) => e.join('-')).join(', '),
    start: input.start,
    order: input.order,
  }
}
export function parseGraphDraft(draft: {
  nodes: string
  edges: string
  start: string
  order: NeighborOrder
}) {
  return parseBfsInput(draft, draft.order)
}
