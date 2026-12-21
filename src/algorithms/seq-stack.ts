import type { AlgorithmStep } from './step.ts'

/**
 * 顺序栈的教学轨迹（纯函数，不依赖 DOM）。
 * 语义与 sqStackCode 一致：
 * - 空栈 top = -1，容量 MAXSIZE（默认 8）；
 * - Push 先判满 (S.top == MAXSIZE - 1)，满则返回 false；否则 S.data[++S.top] = x；
 * - Pop 先判空 (S.top == -1)，空则返回 false；否则 x = S.data[S.top--]，底层槽位旧值不擦除。
 *
 * 约定：第 0 步是完整初始状态，之后每一步都是动作完成后的独立快照。
 * 底层数组容量固定，每个槽位使用稳定 ID（slot0、slot1…），从头到尾槽位 ID 集合不变。
 */

export const SEQ_STACK_MAX_SIZE = 8

export const seqStackRules = {
  minCapacity: 1,
  maxCapacity: SEQ_STACK_MAX_SIZE,
  minOps: 1,
  maxOps: 24,
  minValue: -99,
  maxValue: 99,
} as const

export type SeqStackOp = { readonly op: 'push'; readonly value: number } | { readonly op: 'pop' }

export interface SeqStackInput {
  readonly capacity: number
  readonly ops: readonly SeqStackOp[]
}

/** 默认样例：连续 4 次 push 后执行 1 次 pop，清晰展示出栈后底层数组旧值残留。 */
export const seqStackDefaultSample: SeqStackInput = {
  capacity: SEQ_STACK_MAX_SIZE,
  ops: [
    { op: 'push', value: 10 },
    { op: 'push', value: 20 },
    { op: 'push', value: 30 },
    { op: 'push', value: 40 },
    { op: 'pop' },
  ],
}

/** 小容量预设（容量 3）：填满后继续 Push，演示栈满返回 false。 */
export const seqStackOverflowSample: SeqStackInput = {
  capacity: 3,
  ops: [
    { op: 'push', value: 10 },
    { op: 'push', value: 20 },
    { op: 'push', value: 30 },
    { op: 'push', value: 40 },
  ],
}

/** 栈空出栈预设：入栈一次、出栈清空后再出栈，演示空栈 Pop 返回 false。 */
export const seqStackUnderflowSample: SeqStackInput = {
  capacity: 4,
  ops: [{ op: 'push', value: 10 }, { op: 'pop' }, { op: 'pop' }],
}

export const STACK_POP_RETENTION_CHECKPOINT = 'stack.before-first-pop'
export const STACK_PUSH_FULL_CHECKPOINT = 'stack.before-full-push'

/** 每一步 codeAnchors 只取这里的语义 ID。 */
export const seqStackAnchors = [
  'stack.init',
  'stack.pushCheck',
  'stack.pushOk',
  'stack.pushFail',
  'stack.popCheck',
  'stack.popOk',
  'stack.popFail',
] as const

export type SeqStackAnchor = (typeof seqStackAnchors)[number]

export type SeqStackParseResult =
  { readonly capacity: number; readonly ops: SeqStackOp[] } | { readonly error: string }

function validateCapacity(capacity: unknown): string | null {
  if (typeof capacity !== 'number' || !Number.isInteger(capacity)) {
    return `栈容量必须是 ${seqStackRules.minCapacity}–${seqStackRules.maxCapacity} 之间的整数。`
  }
  if (capacity < seqStackRules.minCapacity || capacity > seqStackRules.maxCapacity) {
    return `栈容量 ${capacity} 超出范围，需在 ${seqStackRules.minCapacity}–${seqStackRules.maxCapacity} 之间。`
  }
  return null
}

/** 校验已结构化的顺序栈输入，返回中文错误或 null。 */
export function validateSeqStackInput(input: unknown): string | null {
  if (!input || typeof input !== 'object') return '顺序栈输入格式无效。'
  const { capacity, ops } = input as { capacity?: unknown; ops?: unknown }
  const capError = validateCapacity(capacity)
  if (capError) return capError
  if (!Array.isArray(ops)) return '操作序列格式无效。'
  if (ops.length < seqStackRules.minOps || ops.length > seqStackRules.maxOps) {
    return `请输入 ${seqStackRules.minOps}–${seqStackRules.maxOps} 条栈操作，当前识别到 ${ops.length} 条。`
  }
  for (let index = 0; index < ops.length; index += 1) {
    const item = ops[index] as { op?: unknown; value?: unknown } | null
    const position = index + 1
    if (!item || typeof item !== 'object') {
      return `第 ${position} 条操作格式无效。`
    }
    if (item.op === 'pop') continue
    if (item.op === 'push') {
      if (typeof item.value !== 'number' || !Number.isInteger(item.value)) {
        return `第 ${position} 条 push 操作的值不是整数。`
      }
      if (item.value < seqStackRules.minValue || item.value > seqStackRules.maxValue) {
        return `第 ${position} 条操作的值 ${item.value} 超出范围，需在 ${seqStackRules.minValue}…${seqStackRules.maxValue} 之间。`
      }
      continue
    }
    return `第 ${position} 条操作「${String(item.op)}」不支持，仅支持 push <整数> 或 pop。`
  }
  return null
}

/**
 * 解析顺序栈操作序列：如「push 10, push 20, pop, push 30」。
 * 支持英文/中文逗号、分号、顿号或换行分隔；操作名大小写不敏感。不抛异常。
 */
export function parseSeqStackInput(
  text: string,
  capacity = SEQ_STACK_MAX_SIZE,
): SeqStackParseResult {
  const capError = validateCapacity(capacity)
  if (capError) return { error: capError }
  if (typeof text !== 'string') return { error: '请输入文本格式的栈操作序列。' }

  const source = text.trim()
  if (!source) {
    return { error: '请输入至少 1 条栈操作（例如：push 10, push 20, pop）。' }
  }

  const rawParts = source.split(/[,，;；、\r\n]+/u)
  // 检测头尾多余分隔符或连续空项（例如 "push 10,,pop" 或 "push 10,"）
  const strictParts = source.split(/[,，;；、\n]/u).map((part) => part.trim())
  if (strictParts.includes('') || rawParts.length !== strictParts.length) {
    return { error: '分隔符两侧都需要有效的栈操作，例如：push 10, push 20, pop。' }
  }

  const ops: SeqStackOp[] = []
  for (let index = 0; index < strictParts.length; index += 1) {
    const raw = strictParts[index]
    const position = index + 1
    const tokens = raw.split(/\s+/u)
    const cmd = tokens[0].toLowerCase()

    if (cmd === 'pop') {
      if (tokens.length > 1) {
        return { error: `第 ${position} 条操作「${raw}」不接受参数，直接写 pop 即可。` }
      }
      ops.push({ op: 'pop' })
      continue
    }

    if (cmd === 'push') {
      if (tokens.length < 2) {
        return { error: `第 ${position} 条操作「${raw}」缺少整数参数，写法应为 push <整数>。` }
      }
      if (tokens.length > 2) {
        return { error: `第 ${position} 条操作「${raw}」参数过多，写法应为 push <整数>。` }
      }
      const valueToken = tokens[1]
      if (!/^[+-]?\d+$/u.test(valueToken)) {
        return { error: `第 ${position} 条操作的值「${valueToken}」不是整数。` }
      }
      const value = Number(valueToken) + 0
      if (value < seqStackRules.minValue || value > seqStackRules.maxValue) {
        return {
          error: `第 ${position} 条操作的值 ${valueToken} 超出范围，需在 ${seqStackRules.minValue}…${seqStackRules.maxValue} 之间。`,
        }
      }
      ops.push({ op: 'push', value })
      continue
    }

    return { error: `第 ${position} 条操作「${tokens[0]}」不支持，仅支持 push <整数> 或 pop。` }
  }

  if (ops.length > seqStackRules.maxOps) {
    return { error: `最多支持 ${seqStackRules.maxOps} 条栈操作，当前识别到 ${ops.length} 条。` }
  }

  return { capacity, ops }
}

export function formatSeqStackOps(ops: readonly SeqStackOp[]): string {
  return ops.map((item) => (item.op === 'push' ? `push ${item.value}` : 'pop')).join(', ')
}

export interface SeqStackSlot {
  readonly id: string
  readonly index: number
  readonly value: number | null
  /** index <= top 时属于栈内；top 以上（含已出栈旧值与空槽）均算栈外。 */
  readonly inStack: boolean
}

export interface SeqStackSnapshot {
  readonly capacity: number
  readonly slots: readonly SeqStackSlot[]
  readonly top: number
  readonly size: number
  /** 本步读出的元素值（仅 Pop 成功时有值，其余步为 null）。 */
  readonly readValue: number | null
  /** 本步操作的返回值（仅 pushOk / pushFail / popOk / popFail 为 true/false，init 与判定帧为 null）。 */
  readonly lastOk: boolean | null
  readonly completedOps: number
}

export type SeqStackAction =
  | { readonly kind: 'init'; readonly capacity: number }
  | {
      readonly kind: 'pushCheck'
      readonly opIndex: number
      readonly value: number
      readonly top: number
      readonly capacity: number
      readonly isFull: boolean
    }
  | {
      readonly kind: 'pushOk'
      readonly opIndex: number
      readonly value: number
      readonly previousTop: number
      readonly top: number
      readonly slotId: string
      readonly overwroteStale: boolean
    }
  | {
      readonly kind: 'pushFail'
      readonly opIndex: number
      readonly value: number
      readonly top: number
      readonly capacity: number
      readonly returned: false
    }
  | {
      readonly kind: 'popCheck'
      readonly opIndex: number
      readonly top: number
      readonly isEmpty: boolean
    }
  | {
      readonly kind: 'popOk'
      readonly opIndex: number
      readonly value: number
      readonly previousTop: number
      readonly top: number
      readonly slotId: string
      readonly retainedValue: number
    }
  | {
      readonly kind: 'popFail'
      readonly opIndex: number
      readonly top: number
      readonly returned: false
    }

export type SeqStackStep = AlgorithmStep<SeqStackSnapshot, SeqStackAction>

export function createSeqStackSteps(input: SeqStackInput = seqStackDefaultSample): SeqStackStep[] {
  const error = validateSeqStackInput(input)
  if (error) throw new RangeError(error)

  const { capacity, ops } = input
  const data: (number | null)[] = Array.from({ length: capacity }, () => null)
  const slotIds = Array.from({ length: capacity }, (_, index) => `slot${index}`)
  const steps: SeqStackStep[] = []

  let top = -1
  let readValue: number | null = null
  let lastOk: boolean | null = null
  let completedOps = 0
  let firstPopMarked = false
  let firstFullPushMarked = false

  function snapshot(): SeqStackSnapshot {
    return {
      capacity,
      slots: data.map((value, index) => ({
        id: slotIds[index],
        index,
        value,
        inStack: index <= top,
      })),
      top,
      size: top + 1,
      readValue,
      lastOk,
      completedOps,
    }
  }

  function emit(
    action: SeqStackAction,
    codeAnchors: readonly SeqStackAnchor[],
    explanation: string,
    milestone?: { readonly label: string; readonly group?: string },
    checkpointId?: string,
  ) {
    steps.push({
      snapshot: snapshot(),
      codeAnchors,
      explanation,
      action,
      ...(milestone ? { milestone } : {}),
      ...(checkpointId ? { checkpointId } : {}),
    })
  }

  emit(
    { kind: 'init', capacity },
    ['stack.init'],
    `初始化空顺序栈：容量 MAXSIZE = ${capacity}，栈顶下标 top = -1。`,
  )

  for (let opIndex = 0; opIndex < ops.length; opIndex += 1) {
    const item = ops[opIndex]
    readValue = null
    lastOk = null

    if (item.op === 'push') {
      const x = item.value + 0
      const isFull = top === capacity - 1
      const checkpointId = isFull && !firstFullPushMarked ? STACK_PUSH_FULL_CHECKPOINT : undefined
      if (checkpointId) firstFullPushMarked = true

      emit(
        { kind: 'pushCheck', opIndex, value: x, top, capacity, isFull },
        ['stack.pushCheck'],
        isFull
          ? `Push(${x}) 判满：top = ${top} 等于 MAXSIZE - 1（${capacity - 1}），栈已满。`
          : `Push(${x}) 判满：top = ${top} 小于 MAXSIZE - 1（${capacity - 1}），可以入栈。`,
        undefined,
        checkpointId,
      )

      if (isFull) {
        lastOk = false
        completedOps += 1
        emit(
          { kind: 'pushFail', opIndex, value: x, top, capacity, returned: false },
          ['stack.pushFail'],
          `栈满，Push(${x}) 返回 false；top 保持 ${top}，底层数组不变。`,
          { label: `Push(${x}) 失败：栈满` },
        )
      } else {
        const previousTop = top
        top += 1
        const overwroteStale = data[top] !== null
        const oldVal = data[top]
        data[top] = x
        lastOk = true
        completedOps += 1
        const slotId = slotIds[top]
        emit(
          { kind: 'pushOk', opIndex, value: x, previousTop, top, slotId, overwroteStale },
          ['stack.pushOk'],
          overwroteStale
            ? `先执行 ++top 使 top 变为 ${top}，再写入 data[${top}] = ${x}（覆盖原栈外旧值 ${oldVal}），返回 true。`
            : `先执行 ++top 使 top 变为 ${top}，再写入 data[${top}] = ${x}，返回 true。`,
          top === capacity - 1
            ? { label: `入栈 ${x}，栈已满（top = ${top}）` }
            : overwroteStale
              ? { label: `入栈 ${x}，覆盖 data[${top}] 旧值` }
              : undefined,
        )
      }
    } else {
      const isEmpty = top === -1
      const checkpointId = !isEmpty && !firstPopMarked ? STACK_POP_RETENTION_CHECKPOINT : undefined
      if (checkpointId) firstPopMarked = true

      emit(
        { kind: 'popCheck', opIndex, top, isEmpty },
        ['stack.popCheck'],
        isEmpty
          ? 'Pop 判空：top == -1，栈为空，无法出栈。'
          : `Pop 判空：top = ${top} ≠ -1，栈非空，准备读出 data[${top}] = ${data[top]}。`,
        undefined,
        checkpointId,
      )

      if (isEmpty) {
        lastOk = false
        completedOps += 1
        emit(
          { kind: 'popFail', opIndex, top, returned: false },
          ['stack.popFail'],
          '栈空，Pop 返回 false；top 保持 -1。',
          { label: 'Pop 失败：栈空' },
        )
      } else {
        const previousTop = top
        const popped = data[previousTop]!
        const slotId = slotIds[previousTop]
        top -= 1
        readValue = popped
        lastOk = true
        completedOps += 1
        emit(
          {
            kind: 'popOk',
            opIndex,
            value: popped,
            previousTop,
            top,
            slotId,
            retainedValue: popped,
          },
          ['stack.popOk'],
          `先读出 data[${previousTop}] = ${popped} 赋给 x，再将 top 减为 ${top}；data[${previousTop}] 的值未被擦除，但已不属于栈。`,
          { label: `Pop 出栈 ${popped}（top → ${top}）` },
        )
      }
    }
  }

  return steps
}
