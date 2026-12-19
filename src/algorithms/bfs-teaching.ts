import { BFS_NEXT_DEQUEUE_CHECKPOINT, createBfsSteps } from './bfs.ts'
import type { BfsInput } from './bfs'
import { bfsPresets } from './bfs-presets.ts'

/** 两道题使用固定输入。检查点及答案来自同一个可视化轨迹。 */
export function createBfsPracticeScenarios() {
  const guidedInput: BfsInput = { ...bfsPresets[0], order: 'asc' }
  const guidedSteps = createBfsSteps(guidedInput)
  const guidedIndex = guidedSteps.findIndex(
    (step) => step.checkpointId === BFS_NEXT_DEQUEUE_CHECKPOINT,
  )
  const nextStep = guidedSteps[guidedIndex + 1]
  if (guidedIndex < 0 || nextStep?.action.kind !== 'dequeue') {
    throw new Error('BFS guided practice is missing its dequeue event.')
  }

  const transferInput: BfsInput = { ...bfsPresets[2], order: 'asc' }
  const transferSteps = createBfsSteps(transferInput)
  const checkIndex = transferSteps.findIndex(
    ({ action }) => action.kind === 'check' && action.from === 'R' && action.node === 'X',
  )
  const skip = transferSteps[checkIndex + 1]
  const dequeueIndex = transferSteps.findIndex(
    ({ action }, index) => index > checkIndex && action.kind === 'dequeue',
  )
  const dequeue = transferSteps[dequeueIndex]
  if (
    checkIndex < 1 ||
    skip?.action.kind !== 'skip' ||
    skip.action.node !== 'X' ||
    dequeue?.action.kind !== 'dequeue' ||
    dequeue.action.node !== 'P'
  ) {
    throw new Error('BFS transfer practice is missing its skip or dequeue event.')
  }

  return {
    guided: {
      input: guidedInput,
      checkpoint: guidedIndex,
      revealAt: guidedIndex + 1,
      options: guidedSteps[guidedIndex].snapshot.queue,
      answer: nextStep.action.node,
      explanation: '队列按先进先出处理。B 先入队，因此下一次先从队首移出 B。',
    },
    transfer: {
      input: transferInput,
      checkpoint: checkIndex - 1,
      revealAt: checkIndex,
      initial: transferSteps[checkIndex - 1].snapshot,
      prompts: [
        { text: '检查 R–X 后', stepIndex: checkIndex + 1, queue: skip.snapshot.queue },
        { text: 'P 刚出队后', stepIndex: dequeueIndex, queue: dequeue.snapshot.queue },
      ],
      explanation:
        'L 首次发现 X 时已经把它标记并加入队尾，因此 R 检查到 X 时跳过。随后从队首移出 P，留下 X。',
    },
  }
}
