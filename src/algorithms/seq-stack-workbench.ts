import { arrState } from '../data/algo/_util.js'
import { toPlayerFrames } from '../workbench/track.ts'
import {
  SEQ_STACK_MAX_SIZE,
  createSeqStackSteps,
  formatSeqStackOps,
  parseSeqStackInput,
  seqStackDefaultSample,
  validateSeqStackInput,
} from './seq-stack.ts'
import type {
  SeqStackAnchor,
  SeqStackInput,
  SeqStackOp,
  SeqStackStep,
} from './seq-stack.ts'

export { parseSeqStackInput }

/** 生成与 sqStackCode 结构逐行一致的 C/C++ 代码清单（默认 MAXSIZE 8）。 */
export function makeSeqStackCode(capacity = SEQ_STACK_MAX_SIZE): string[] {
  return [
    `#define MAXSIZE ${capacity}`,
    'typedef struct {',
    '    ElemType data[MAXSIZE];',
    '    int top;                 // 栈顶下标，空栈是 -1',
    '} SqStack;',
    '',
    'bool Push(SqStack &S, ElemType x) {',
    '    if (S.top == MAXSIZE - 1) return false;   // 栈满',
    '    S.data[++S.top] = x;                      // 先加 top 再存',
    '    return true;',
    '}',
    '',
    'bool Pop(SqStack &S, ElemType &x) {',
    '    if (S.top == -1) return false;            // 栈空',
    '    x = S.data[S.top--];                      // 先取值再减 top',
    '    return true;',
    '}',
  ]
}

const code = makeSeqStackCode(SEQ_STACK_MAX_SIZE)

export const seqStackAnchorLines = {
  'stack.init': 3,
  'stack.pushCheck': 7,
  'stack.pushOk': 8,
  'stack.pushFail': 7,
  'stack.popCheck': 13,
  'stack.popOk': 14,
  'stack.popFail': 13,
} as const satisfies Record<SeqStackAnchor, number>

function toState(step: SeqStackStep) {
  const { action, snapshot } = step
  const { capacity, slots, top, size, readValue, lastOk, completedOps } = snapshot
  const arr = slots.map((slot) => slot.value)
  const ids = slots.map((slot) => slot.id)
  const empty = slots.flatMap((slot) => (slot.value === null ? [slot.index] : []))
  // Pop 只移动 top 边界，淡化留在底层数组中的栈外旧值。
  const excluded = slots.flatMap((slot) => (!slot.inStack && slot.value !== null ? [slot.index] : []))

  let highlight: number[] = top >= 0 ? [top] : []
  let compare: number[] = []
  if (action.kind === 'pushFail') {
    highlight = []
    compare = top >= 0 ? [top] : []
  } else if (action.kind === 'popFail') {
    highlight = []
  }

  let note = `top = ${top}，容量 ${capacity}`
  if (action.kind === 'pushCheck') {
    note = action.isFull
      ? `Push(${action.value}) 判满：top == ${capacity - 1}，已满`
      : `Push(${action.value}) 判满通过，准备写入 data[${top + 1}]`
  } else if (action.kind === 'pushOk') {
    note = `top = ${top}，栈顶为 ${action.value}`
  } else if (action.kind === 'pushFail') {
    note = `栈满，Push(${action.value}) 返回 false`
  } else if (action.kind === 'popCheck') {
    note = action.isEmpty
      ? 'Pop 判空：top == -1，栈空'
      : `Pop 判空通过，准备弹出 data[${top}] = ${slots[top].value}`
  } else if (action.kind === 'popOk') {
    note = `x = ${action.value}，top = ${top}，淡色格 data[${action.previousTop}] 已出栈`
  } else if (action.kind === 'popFail') {
    note = '栈空，Pop 返回 false'
  }

  return {
    ...arrState(arr, {
      note,
      highlight,
      compare,
      empty,
      excluded,
      stackTop: top >= 0 ? top : null,
    }),
    kind: 'array' as const,
    bars: false,
    ids,
    elementIds: ids,
    capacity,
    top,
    size,
    readValue,
    lastOk,
    completedOps,
    inStack: slots.map((slot) => slot.inStack),
  }
}

const RESULT_ACTIONS: ReadonlySet<SeqStackStep['action']['kind']> = new Set([
  'pushOk',
  'pushFail',
  'popOk',
  'popFail',
])

function toVars(step: SeqStackStep) {
  const { action, snapshot } = step
  const topValue = snapshot.top >= 0 ? snapshot.slots[snapshot.top].value : '—'
  const showReturn = RESULT_ACTIONS.has(action.kind) && snapshot.lastOk !== null
  return [
    { k: 'top', v: snapshot.top },
    { k: '元素个数', v: snapshot.size },
    { k: '容量', v: snapshot.capacity },
    { k: '栈顶', v: topValue ?? '—' },
    { k: 'x (读出)', v: snapshot.readValue ?? '—' },
    { k: '返回值', v: showReturn ? String(snapshot.lastOk) : '—' },
  ]
}

function resolveInput(
  input: SeqStackInput | readonly SeqStackOp[] | string,
  capacity = SEQ_STACK_MAX_SIZE,
): SeqStackInput {
  if (typeof input === 'string') {
    const parsed = parseSeqStackInput(input, capacity)
    if ('error' in parsed) throw new Error(parsed.error)
    return parsed
  }
  if (Array.isArray(input)) {
    const candidate: SeqStackInput = { capacity, ops: Array.from(input) }
    const error = validateSeqStackInput(candidate)
    if (error) throw new Error(error)
    return candidate
  }
  const error = validateSeqStackInput(input)
  if (error) throw new Error(error)
  return input as SeqStackInput
}

export function buildSeqStackTrack(
  input: SeqStackInput | readonly SeqStackOp[] | string = seqStackDefaultSample,
  capacity = SEQ_STACK_MAX_SIZE,
) {
  const resolved = resolveInput(input, capacity)
  const listing = makeSeqStackCode(resolved.capacity)
  const frames = toPlayerFrames(createSeqStackSteps(resolved), {
    anchorLines: seqStackAnchorLines,
    toState,
    toVars,
  })
  return { code: listing, frames, input: resolved }
}

export function buildSeqStackFrames(
  input: SeqStackInput | readonly SeqStackOp[] | string = seqStackDefaultSample,
  capacity = SEQ_STACK_MAX_SIZE,
) {
  return buildSeqStackTrack(input, capacity).frames
}

export const seqStackWorkbenchDemo = {
  code,
  def: seqStackDefaultSample.ops.map((item) => ({ ...item })),
  input: formatSeqStackOps(seqStackDefaultSample.ops),
  parseInput: parseSeqStackInput,
  build: buildSeqStackFrames,
}
