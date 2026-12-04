import { createBfsSteps } from './bfs'
import type { BfsInput, BfsStep } from './bfs'
import { bfsPseudocode } from './bfs-code'
import { bfsPresets } from './bfs-presets'

interface GraphOptions {
  readonly diamond?: boolean
  readonly compact?: boolean
  readonly showQueue?: boolean
}

const diamondLocations = [[.12, .5], [.5, .1], [.5, .9], [.88, .5]]

export function bfsGraphFrame(input: BfsInput, step: BfsStep, options: GraphOptions = {}) {
  const { snapshot, action } = step
  const nodes = input.nodes.map((id, index) => {
    if (input.nodes.length === 1) return { id, x: .5, y: .5 }
    const angle = 2 * Math.PI * index / input.nodes.length - Math.PI / 2
    const [x, y] = options.diamond && input.nodes.length === 4
      ? diamondLocations[index]
      : [.5 + Math.cos(angle) * .43, .5 + Math.sin(angle) * .4]
    return { id, x, y }
  })
  const edges = input.edges.map(([u, v]) => {
    const active = 'from' in action
      && ((action.from === u && action.node === v) || (action.from === v && action.node === u))
    const treeEdge = snapshot.parent.get(v) === u || snapshot.parent.get(u) === v
    return { u, v, state: active ? 'hot' : treeEdge ? 'tree' : '' }
  })

  return {
    kind: 'graph',
    compact: options.compact ?? false,
    nodes,
    edges,
    directed: false,
    current: snapshot.current,
    visited: snapshot.processed,
    discovered: [...snapshot.distance.keys()],
    scanning: 'from' in action ? [action.node] : [],
    queue: options.showQueue === false ? [] : snapshot.queue,
    labels: [...snapshot.distance.entries()].map(([id, distance]) => ({
      id, text: `d=${distance}`, tone: 'cyan',
    })),
  }
}

/** Keep the common algorithm catalogue pointed at the same trace as the BFS lesson. */
export const bfsCatalogueDemo = {
  code: bfsPseudocode.map((line) => line.text),
  def: [],
  input: '',
  noInput: true,
  build() {
    const input: BfsInput = { ...bfsPresets[0], order: 'asc' }
    return createBfsSteps(input).map((step) => ({
      line: bfsPseudocode.findIndex((line) => step.codeAnchors.includes(line.anchor)),
      desc: step.explanation,
      state: bfsGraphFrame(input, step, { diamond: true }),
      vars: [
        { k: '当前节点', v: step.snapshot.current ?? '—' },
        { k: '队列', v: step.snapshot.queue.join('、') || '空' },
      ],
    }))
  },
}
