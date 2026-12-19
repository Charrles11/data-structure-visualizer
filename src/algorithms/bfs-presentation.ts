import type { BfsAction, BfsStep } from './bfs'

export function bfsActionLabel(action: BfsAction): string {
  switch (action.kind) {
    case 'init':
      return '初始状态'
    case 'enqueue':
    case 'discover':
      return `${action.node} 入队`
    case 'dequeue':
      return `${action.node} 出队`
    case 'check':
      return `检查 ${action.from}–${action.node}`
    case 'skip':
      return `跳过 ${action.node}`
    case 'processed':
      return `${action.node} 处理完成`
    case 'finish':
      return '遍历完成'
  }
}

export function bfsPacing(step: BfsStep) {
  const kind = step.action.kind
  if (kind === 'init' || kind === 'finish') return { motion: 0, reading: 450 }
  if (kind === 'enqueue' || kind === 'dequeue' || kind === 'discover') {
    return { motion: 310, reading: step.milestone ? 650 : 430 }
  }
  return { motion: 180, reading: 370 }
}

export function bfsMilestones(steps: readonly BfsStep[]) {
  return steps.flatMap((step, index) =>
    step.milestone ? [{ index, label: step.milestone.label, action: step.action }] : [],
  )
}

export function bfsTimelineMarks(steps: readonly BfsStep[]) {
  const last = steps.length - 1
  const marks = bfsMilestones(steps)
  const selected: typeof marks = []
  // Keep enough distance between buttons even when several events are adjacent.
  function add(mark: (typeof marks)[number] | undefined) {
    if (!mark || selected.length >= 5) return
    if (selected.every(({ index }) => Math.abs(index - mark.index) / last >= 0.14)) {
      selected.push(mark)
    }
  }

  add(marks.find(({ action }) => action.kind === 'enqueue'))
  add(marks.find(({ action }) => action.kind === 'finish'))
  add(
    marks.find(
      ({ action, index }) =>
        action.kind === 'skip' && steps[index].snapshot.queue.includes(action.node),
    ),
  )
  for (const mark of marks) {
    if (mark.action.kind === 'dequeue') add(mark)
  }
  for (const mark of marks) {
    if (mark.action.kind === 'discover') add(mark)
  }
  return selected.sort((a, b) => a.index - b.index)
}
