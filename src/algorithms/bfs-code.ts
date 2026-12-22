import annotatedCpp from '../../examples/bfs.cpp?raw'
import type { BfsInput } from './bfs'

const cppMarker = /\s+\/\/ @(bfs\.\w+)$/

export const bfsCppLines = annotatedCpp
  .trimEnd()
  .split(/\r?\n/)
  .map((source) => ({
    text: source.replace(cppMarker, ''),
    anchor: source.match(cppMarker)?.[1],
  }))

export const bfsCppSource = bfsCppLines.map(({ text }) => text).join('\n') + '\n'

export const bfsPseudocode = [
  { anchor: 'bfs.init', text: 'queue, distance, parent = 空' },
  { anchor: 'bfs.enqueue', text: 'distance[start] = 0' },
  { anchor: 'bfs.enqueue', text: 'queue.push(start)' },
  { anchor: 'bfs.dequeue', text: '  u = queue.pop_front()' },
  { anchor: 'bfs.check', text: '  依次检查 u 的邻居 v' },
  { anchor: 'bfs.skip', text: '    如果 v 已发现，跳过' },
  { anchor: 'bfs.discover', text: '    distance[v] = distance[u] + 1' },
  { anchor: 'bfs.discover', text: '    parent[v] = u' },
  { anchor: 'bfs.discover', text: '    queue.push(v)' },
  { anchor: 'bfs.processed', text: '  u 处理完毕，队列非空则继续' },
  { anchor: 'bfs.finish', text: '返回遍历结果' },
]

export function bfsCommandArguments(input: BfsInput): string {
  return [
    input.order,
    input.start,
    ...input.nodes,
    '--',
    ...input.edges.map((edge) => edge.join('-')),
  ].join(' ')
}
