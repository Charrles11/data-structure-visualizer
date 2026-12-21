import { parseBfsInput } from './bfs.ts'
import type { BfsInput } from './bfs'
import { bfsPresets } from './bfs-presets.ts'

export interface BfsPosition {
  readonly input: BfsInput
  readonly presetId: string | null
  readonly step: number
}

export function bfsLinkQuery({ input, presetId, step }: BfsPosition): Record<string, string> {
  const common = { step: String(step), order: input.order }
  if (presetId) return { ...common, preset: presetId }
  return {
    ...common,
    nodes: input.nodes.join(' '),
    edges: input.edges.map((edge) => edge.join('-')).join(' '),
    start: input.start,
  }
}

export function readBfsLink(query: Readonly<Record<string, unknown>>): BfsPosition | null {
  const { step, order, preset, nodes, edges, start } = query
  const index =
    step === undefined ? 0 : typeof step === 'string' && /^\d+$/.test(step) ? Number(step) : -1
  if (
    !Number.isSafeInteger(index) ||
    index < 0 ||
    (order !== undefined && order !== 'asc' && order !== 'desc')
  )
    return null
  const neighborOrder = order ?? 'asc'

  if (nodes !== undefined || edges !== undefined || start !== undefined) {
    if (
      preset !== undefined ||
      typeof nodes !== 'string' ||
      typeof edges !== 'string' ||
      typeof start !== 'string' ||
      nodes.length > 80 ||
      edges.length > 180 ||
      start.length > 6
    )
      return null
    const parsed = parseBfsInput({ nodes, edges, start }, neighborOrder)
    return 'input' in parsed ? { input: parsed.input, presetId: null, step: index } : null
  }

  const example = preset === undefined ? bfsPresets[0] : bfsPresets.find(({ id }) => id === preset)
  if (!example) return null
  return { input: { ...example, order: neighborOrder }, presetId: example.id, step: index }
}

export function hasBfsLink(query: Readonly<Record<string, unknown>>): boolean {
  return ['step', 'order', 'preset', 'nodes', 'edges', 'start'].some((key) =>
    Object.hasOwn(query, key),
  )
}
