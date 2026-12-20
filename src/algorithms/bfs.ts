import type { AlgorithmStep } from './step'

export const BFS_NEXT_DEQUEUE_CHECKPOINT = 'bfs.next-dequeue'

export type NeighborOrder = 'asc' | 'desc'
export type Edge = readonly [from: string, to: string]

export interface BfsInput {
  readonly nodes: readonly string[]
  readonly edges: readonly Edge[]
  readonly start: string
  readonly order: NeighborOrder
}

export interface BfsSnapshot {
  readonly queue: readonly string[]
  readonly current: string | null
  readonly processed: readonly string[]
  readonly distance: ReadonlyMap<string, number>
  readonly parent: ReadonlyMap<string, string | null>
}

export type BfsAction =
  | { readonly kind: 'init' | 'finish' }
  | { readonly kind: 'enqueue' | 'dequeue' | 'processed'; readonly node: string }
  | { readonly kind: 'check' | 'discover' | 'skip'; readonly node: string; readonly from: string }

export type BfsStep = AlgorithmStep<BfsSnapshot, BfsAction>

interface BfsDraft {
  nodes: string
  edges: string
  start: string
}

export type BfsInputErrors = Partial<Record<keyof BfsDraft, string>>
type ParseResult = { input: BfsInput } | { errors: BfsInputErrors }

const label = /^[A-Za-z][A-Za-z0-9_]{0,5}$/

export function parseBfsInput(draft: BfsDraft, order: NeighborOrder): ParseResult {
  const nodes = draft.nodes
    .trim()
    .split(/[\s,，]+/u)
    .filter(Boolean)
  const edgeTokens = draft.edges
    .trim()
    .split(/[\s,，]+/u)
    .filter(Boolean)
  const start = draft.start.trim()
  const errors: BfsInputErrors = {}
  const labels = new Set(nodes)
  const edges: Edge[] = []
  const seen = new Set<string>()

  if (nodes.length < 1 || nodes.length > 8) {
    errors.nodes = '请输入 1–8 个节点。'
  } else if (!nodes.every((node) => label.test(node))) {
    errors.nodes = '节点名以英文字母开头，最多 6 个字母、数字或下划线。'
  } else if (labels.size !== nodes.length) {
    errors.nodes = '节点名不能重复。'
  }

  if (!labels.has(start)) errors.start = '起点必须是已填写的节点。'
  if (edgeTokens.length > 12) errors.edges = '最多可输入 12 条边。'

  if (!errors.nodes && !errors.edges) {
    for (const token of edgeTokens) {
      const endpoints = token.split('-')
      const [from, to] = endpoints
      if (endpoints.length !== 2 || !from || !to) {
        errors.edges = `「${token}」应写成 A-B 的形式。`
        break
      }
      const unknown = [from, to].find((node) => !labels.has(node))
      if (unknown) {
        errors.edges = `边 ${token} 引用了不存在的节点 ${unknown}。`
        break
      }
      if (from === to) {
        errors.edges = `边 ${token} 是自环，请删除它。`
        break
      }
      const key = [from, to].sort().join('-')
      if (seen.has(key)) {
        errors.edges = `边 ${token} 重复。无向边的两种写法表示同一条边。`
        break
      }
      seen.add(key)
      edges.push([from, to])
    }
  }

  return Object.keys(errors).length ? { errors } : { input: { nodes, edges, start, order } }
}

export function adjacencyList(input: BfsInput): ReadonlyMap<string, readonly string[]> {
  const adjacency = new Map(input.nodes.map((node) => [node, [] as string[]]))
  for (const [from, to] of input.edges) {
    adjacency.get(from)!.push(to)
    adjacency.get(to)!.push(from)
  }
  for (const neighbors of adjacency.values()) {
    neighbors.sort()
    if (input.order === 'desc') neighbors.reverse()
  }
  return adjacency
}

/** 预设和经 parseBfsInput 校验的输入共用这一条执行路径。 */
export function createBfsSteps(input: BfsInput): readonly BfsStep[] {
  const adjacency = adjacencyList(input)
  const queue: string[] = []
  let head = 0
  const processed: string[] = []
  const distance = new Map<string, number>()
  const parent = new Map<string, string | null>()
  const steps: BfsStep[] = []
  let current: string | null = null

  function emit(
    action: BfsAction,
    explanation: string,
    milestone?: BfsStep['milestone'],
    checkpointId?: string,
  ) {
    steps.push({
      snapshot: {
        queue: queue.slice(head),
        processed: [...processed],
        distance: new Map(distance),
        parent: new Map(parent),
        current,
      },
      codeAnchors: [`bfs.${action.kind}`],
      explanation,
      action,
      milestone,
      checkpointId,
    })
  }

  emit({ kind: 'init' }, `从 ${input.start} 开始。距离是从起点走过的最少边数，沿父节点可回到起点。`)
  distance.set(input.start, 0)
  parent.set(input.start, null)
  queue.push(input.start)
  emit(
    { kind: 'enqueue', node: input.start },
    `起点 ${input.start} 到自身不经过边，距离为 0。入队时就标记，避免沿边返回时重复入队。`,
    {
      label: `${input.start} 入队`,
    },
  )

  let lastLayer = 0
  while (head < queue.length) {
    const node = queue[head++]
    const layer = distance.get(node)!
    current = node
    const newLayer = layer > lastLayer
    lastLayer = layer
    emit(
      { kind: 'dequeue', node },
      `队列先进先出，取出队首 ${node}。它距起点 ${layer} 条边，接下来检查它的邻居。`,
      newLayer ? { label: `进入距离 ${layer} 的层` } : undefined,
    )

    for (const neighbor of adjacency.get(node)!) {
      emit(
        { kind: 'check', node: neighbor, from: node },
        `检查边 ${node}–${neighbor}。先看 ${neighbor} 是否已有距离，只有首次发现才入队。`,
      )
      if (distance.has(neighbor)) {
        emit(
          { kind: 'skip', node: neighbor, from: node },
          `${neighbor} 已有距离 ${distance.get(neighbor)}。经 ${node} 走 ${layer + 1} 条边不会更短，${neighbor === input.start ? '起点无需再次入队' : '保留原父节点，不重复入队'}。`,
          {
            label: `沿 ${node}–${neighbor} 跳过 ${neighbor}`,
          },
        )
        continue
      }
      distance.set(neighbor, layer + 1)
      parent.set(neighbor, node)
      queue.push(neighbor)
      emit(
        { kind: 'discover', node: neighbor, from: node },
        `从 ${node} 首次发现 ${neighbor}，多走一条边，距离为 ${layer} + 1 = ${layer + 1}。父节点记为 ${node}。`,
        { label: `${neighbor} 首次入队` },
      )
    }

    processed.push(node)
    current = null
    const checkpointId =
      processed.length === 1 && queue.length - head >= 2 ? BFS_NEXT_DEQUEUE_CHECKPOINT : undefined
    emit(
      { kind: 'processed', node },
      `${node} 的邻居已全部检查。队列按层处理，所以首次发现时的距离就是最短距离。`,
      undefined,
      checkpointId,
    )
  }

  const unreachable = input.nodes.filter((node) => !distance.has(node))
  const summary = unreachable.length
    ? ` 不可达节点：${unreachable.join('、')}。队列已空，这些节点始终未被发现。`
    : ' 队列已空，所有节点均已处理。'
  emit({ kind: 'finish' }, `遍历完成。出队顺序为 ${processed.join(' → ')}。${summary}`, {
    label: '遍历完成',
  })
  return steps
}
