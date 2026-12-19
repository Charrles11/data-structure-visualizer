import type { BfsInput } from './bfs'

export const bfsPresets = [
  {
    id: 'diamond',
    title: '菱形图',
    nodes: ['A', 'B', 'C', 'D'],
    edges: [
      ['A', 'B'],
      ['A', 'C'],
      ['B', 'D'],
      ['C', 'D'],
    ],
    start: 'A',
  },
  {
    id: 'disconnected',
    title: '包含不可达节点',
    nodes: ['A', 'B', 'C', 'D', 'E'],
    edges: [
      ['A', 'B'],
      ['A', 'C'],
      ['B', 'C'],
      ['D', 'E'],
    ],
    start: 'A',
  },
  {
    id: 'transfer',
    title: '队列推演图',
    nodes: ['S', 'L', 'R', 'P', 'X', 'T'],
    edges: [
      ['S', 'L'],
      ['S', 'R'],
      ['L', 'P'],
      ['L', 'X'],
      ['R', 'X'],
      ['P', 'T'],
      ['X', 'T'],
    ],
    start: 'S',
  },
] as const satisfies readonly (Omit<BfsInput, 'order'> & { id: string; title: string })[]
