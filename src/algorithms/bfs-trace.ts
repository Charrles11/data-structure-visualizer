import { createBfsSteps } from './bfs.ts'
import type { BfsInput, BfsStep, NeighborOrder } from './bfs'

export function nodeEvents(steps: readonly BfsStep[], node: string) {
  let skipped = 0
  return steps.flatMap(({ action, snapshot }, index) => {
    if (!('node' in action) || action.node !== node || action.kind === 'check') return []
    const kind = action.kind === 'discover' || action.kind === 'enqueue' ? 'arrival' : action.kind
    const occurrence = action.kind === 'skip' ? ++skipped : 1
    const label =
      action.kind === 'skip'
        ? action.from + ' 跳过'
        : action.kind === 'discover'
          ? action.from + ' 发现'
          : action.kind === 'dequeue'
            ? '出队'
            : action.kind === 'processed'
              ? '处理完毕'
              : '起点入队'
    return [
      {
        index,
        label,
        kind,
        occurrence,
        parent: snapshot.parent.get(node),
        distance: snapshot.distance.get(node),
        beforeQueue: steps[index - 1]?.snapshot.queue ?? [],
        queue: snapshot.queue,
      },
    ]
  })
}

export type BfsNodeEvent = ReturnType<typeof nodeEvents>[number]

export function eventName(event: BfsNodeEvent) {
  switch (event.kind) {
    case 'arrival':
      return '首次入队'
    case 'dequeue':
      return '出队'
    case 'processed':
      return '处理完毕'
    case 'skip':
      return '第 ' + event.occurrence + ' 次被跳过'
  }
}

// A node can be skipped several times, by different neighbors in different runs.
export function compareNodeEvent(input: BfsInput, node: string, event: BfsNodeEvent | undefined) {
  const orders: NeighborOrder[] = ['asc', 'desc']
  return orders.map((order) => {
    const events = nodeEvents(createBfsSteps({ ...input, order }), node)
    const match = events.find(
      (candidate) =>
        candidate.kind === (event?.kind ?? 'arrival') &&
        candidate.occurrence === (event?.occurrence ?? 1),
    )
    return { order, event: match }
  })
}
