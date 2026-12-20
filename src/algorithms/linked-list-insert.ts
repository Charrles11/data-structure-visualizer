import type { AlgorithmStep } from './step'

export type LinkedInsertMode = 'correct' | 'wrong-order'
export type LinkedNodeId = `n${number}`

export interface LinkedInsertInput {
  readonly values: readonly number[]
  readonly index: number
  readonly value: number
}

type LinkedInsertDraft = Readonly<Record<keyof LinkedInsertInput, string>>
type LinkedInsertErrors = Partial<Record<keyof LinkedInsertInput, string>>
type LinkedInsertParseResult =
  { readonly input: LinkedInsertInput } | { readonly errors: LinkedInsertErrors }

export const linkedInsertSample: LinkedInsertInput = { values: [10, 20, 40], index: 2, value: 30 }
export const LINKED_WRONG_INSERT_CHECKPOINT = 'linked.wrong-before-self-loop'

const maxCount = 16
const minValue = -99
const maxValue = 99

function isNodeValue(value: number) {
  return Number.isInteger(value) && value >= minValue && value <= maxValue
}

function validateInput({ values, index, value }: LinkedInsertInput): LinkedInsertErrors {
  const errors: LinkedInsertErrors = {}
  if (!Array.isArray(values) || values.length > maxCount) {
    errors.values = `初始链表最多可输入 ${maxCount} 个整数。`
  } else {
    const position = Array.from(values).findIndex((item) => !isNodeValue(item))
    if (position !== -1) {
      errors.values = `第 ${position + 1} 个节点值必须是 ${minValue}…${maxValue} 之间的整数。`
    }
  }
  if (!Number.isInteger(index) || index < 0) {
    errors.index = '插入下标必须是非负整数。'
  } else if (!errors.values && index > values.length) {
    errors.index = `插入下标不能超过链表长度 ${values.length}。`
  }
  if (!isNodeValue(value)) errors.value = `新节点值必须是 ${minValue}…${maxValue} 之间的整数。`
  return errors
}

function parseInteger(text: string) {
  const token = text.trim()
  return /^-?\d+$/u.test(token) ? Number(token) + 0 : NaN
}

export function parseLinkedInsertInput(draft: LinkedInsertDraft): LinkedInsertParseResult {
  const list = draft.values.trim()
  const groups = list ? list.split(/[,，]/u).map((part) => part.trim()) : []
  const values = groups.flatMap((part) => part.split(/\s+/u).map(parseInteger))
  const input = { values, index: parseInteger(draft.index), value: parseInteger(draft.value) }
  const errors = validateInput(input)
  if (groups.includes('')) {
    errors.values = '逗号两侧都需要节点值。空表请留空。'
  }
  return Object.keys(errors).length ? { errors } : { input }
}

function resolveInput(mode: LinkedInsertMode, input: LinkedInsertInput | undefined) {
  if (!input) return linkedInsertSample
  if (mode === 'wrong-order') throw new RangeError('错误顺序演示使用固定样例。')
  const errors = Object.values(validateInput(input))
  if (errors.length) throw new RangeError(errors.join(' '))
  return input
}

export interface LinkedInsertNode {
  readonly id: LinkedNodeId
  readonly value: number
  readonly slot: number
  readonly next: LinkedNodeId | null
}

export interface LinkedInsertSnapshot {
  readonly nodes: readonly LinkedInsertNode[]
  readonly slotCount: number
  readonly headId: LinkedNodeId | null
  readonly predecessorId: LinkedNodeId | null
  readonly newNodeId: LinkedNodeId | null
  /** 从 head 出发，每个可达节点只记录一次。 */
  readonly reachableIds: readonly LinkedNodeId[]
  readonly cycleEntryId: LinkedNodeId | null
  readonly searchMoves: number
  readonly referenceWrites: number
}

export type LinkedInsertAction =
  | { readonly kind: 'init' }
  | { readonly kind: 'startSearch' | 'allocate'; readonly nodeId: LinkedNodeId }
  | { readonly kind: 'advanceSearch'; readonly fromId: LinkedNodeId; readonly toId: LinkedNodeId }
  | {
      readonly kind: 'writeNext'
      readonly sourceId: LinkedNodeId
      readonly before: LinkedNodeId | null
      readonly after: LinkedNodeId | null
    }
  | {
      readonly kind: 'writeHead'
      readonly before: LinkedNodeId | null
      readonly after: LinkedNodeId
    }

export type LinkedInsertStep = AlgorithmStep<LinkedInsertSnapshot, LinkedInsertAction>

const anchors = {
  init: 'linked.init',
  startSearch: 'linked.startSearch',
  advanceSearch: 'linked.advanceSearch',
  allocate: 'linked.allocate',
  linkNew: 'linked.linkNew',
  linkPredecessor: 'linked.linkPredecessor',
  updateHead: 'linked.updateHead',
} as const

type LinkedCodeAnchor = (typeof anchors)[keyof typeof anchors]

export function getLinkedInsertCode(mode: LinkedInsertMode, input?: LinkedInsertInput) {
  const { index, value } = resolveInput(mode, input)
  const code: { anchor: LinkedCodeAnchor; text: string }[] = [
    { anchor: anchors.init, text: `// 在下标 ${index} 插入 ${value}` },
  ]
  if (index > 0) code.push({ anchor: anchors.startSearch, text: 'Node* prev = head;' })
  if (index > 1) {
    const advance =
      index === 2 ? 'prev = prev->next;' : `for (int i = 1; i < ${index}; ++i) prev = prev->next;`
    code.push({ anchor: anchors.advanceSearch, text: advance })
  }
  code.push({ anchor: anchors.allocate, text: `Node* node = new Node{${value}, nullptr};` })
  const linkNew = {
    anchor: anchors.linkNew,
    text: index === 0 ? 'node->next = head;' : 'node->next = prev->next;',
  }
  const linkPredecessor = { anchor: anchors.linkPredecessor, text: 'prev->next = node;' }
  if (index === 0) return [...code, linkNew, { anchor: anchors.updateHead, text: 'head = node;' }]
  return mode === 'correct'
    ? [...code, linkNew, linkPredecessor]
    : [...code, linkPredecessor, linkNew]
}

type LiveNode = Omit<LinkedInsertNode, 'next'> & { next: LiveNode | null }

export function createLinkedInsertSteps(
  mode: LinkedInsertMode,
  input?: LinkedInsertInput,
): LinkedInsertStep[] {
  const { values, index, value } = resolveInput(mode, input)
  const nodes = values.map<LiveNode>((item, i) => ({
    id: `n${i}`,
    value: item,
    slot: i < index ? i : i + 1,
    next: null,
  }))
  nodes.forEach((node, i) => {
    node.next = nodes[i + 1] ?? null
  })
  let head: LiveNode | null = nodes[0] ?? null
  let predecessor: LiveNode | null = null
  let newNode: LiveNode | null = null
  let searchMoves = 0
  let referenceWrites = 0
  const steps: LinkedInsertStep[] = []
  const slotCount = values.length + 1

  function record(
    action: LinkedInsertAction,
    anchor: LinkedCodeAnchor,
    explanation: string,
    label?: string,
    checkpointId?: string,
  ) {
    const reachable = new Set<LinkedNodeId>()
    let current = head
    while (current && !reachable.has(current.id)) {
      reachable.add(current.id)
      current = current.next
    }
    steps.push({
      snapshot: {
        nodes: nodes.map((node) => ({
          id: node.id,
          value: node.value,
          slot: node.slot,
          next: node.next?.id ?? null,
        })),
        slotCount,
        headId: head?.id ?? null,
        predecessorId: predecessor?.id ?? null,
        newNodeId: newNode?.id ?? null,
        reachableIds: [...reachable],
        cycleEntryId: current?.id ?? null,
        searchMoves,
        referenceWrites,
      },
      codeAnchors: [anchor],
      explanation,
      action,
      ...(label ? { milestone: { label } } : {}),
      ...(checkpointId ? { checkpointId } : {}),
    })
  }

  function writeNext(
    source: LiveNode,
    target: LiveNode | null,
    anchor: LinkedCodeAnchor,
    explanation: string,
    label: string,
    checkpointId?: string,
  ) {
    const before = source.next?.id ?? null
    source.next = target
    referenceWrites++
    record(
      { kind: 'writeNext', sourceId: source.id, before, after: target?.id ?? null },
      anchor,
      explanation,
      label,
      checkpointId,
    )
  }

  const repeated = new Set([...values, value]).size !== values.length + 1
  const original = (i: number) => (repeated ? `原下标 ${i} 的节点 ${values[i]}` : String(values[i]))
  const inserted = repeated ? `新节点 ${value}` : String(value)
  const initial = values.length
    ? `从 head 可依次访问 ${values.join('、')}。`
    : '初始链表为空，head 指向 null。'
  record({ kind: 'init' }, anchors.init, `${initial}接下来在下标 ${index} 插入 ${value}。`)
  if (index > 0) {
    predecessor = nodes[0]
    const foundHead = index === 1 ? `它是下标 ${index} 的前驱。` : ''
    record(
      { kind: 'startSearch', nodeId: predecessor.id },
      anchors.startSearch,
      `要修改下标 ${index - 1} 的 next，先从首节点 ${predecessor.value} 开始找。${foundHead}`,
      index === 1 ? `找到前驱 ${predecessor.value}` : undefined,
    )
    for (let i = 1; i < index; i++) {
      const fromId = predecessor.id
      predecessor = nodes[i]
      searchMoves++
      const found = i === index - 1
      record(
        { kind: 'advanceSearch', fromId, toId: predecessor.id },
        anchors.advanceSearch,
        `沿 next 到下标 ${i} 的节点 ${predecessor.value}。${found ? `它是下标 ${index} 的前驱，在这里停下。` : `还要走 ${index - 1 - i} 步才到前驱。`}`,
        found ? `找到前驱 ${predecessor.value}` : undefined,
      )
    }
  }

  newNode = { id: `n${values.length}`, value, slot: index, next: null }
  nodes.push(newNode)
  record(
    { kind: 'allocate', nodeId: newNode.id },
    anchors.allocate,
    `创建 ${value}，next 初始化为 null，此时 ${value} 还未接入主链。`,
  )

  if (predecessor === null) {
    const before = head?.id ?? null
    writeNext(
      newNode,
      head,
      anchors.linkNew,
      head
        ? `先让 ${inserted} 指向原首节点 ${head.value}（原下标 0），这样移动 head 后仍能访问原链。`
        : `空链表没有后继，新节点 ${value} 也是尾节点，next 保持 null。`,
      '接住原 head',
    )
    head = newNode
    referenceWrites++
    record(
      { kind: 'writeHead', before, after: newNode.id },
      anchors.updateHead,
      `头插没有前驱，直接让 head 指向 ${inserted}，插入完成。`,
      `接入新首节点 ${value}`,
    )
  } else if (mode === 'correct') {
    const successor = predecessor.next
    writeNext(
      newNode,
      successor,
      anchors.linkNew,
      successor
        ? repeated
          ? `让 ${inserted} 指向${original(index)}，保留后半段。前驱（原下标 ${index - 1}）仍指向它。`
          : `让 ${value} 指向 ${predecessor.value} 的原后继 ${successor.value}。先保存这条连接，才不会在改写前驱的 next 时丢掉后半段。`
        : `前驱 ${original(index - 1)} 是原尾节点，没有后继。新尾节点 ${value} 的 next 保持 null。`,
      successor ? `保留后继 ${successor.value}` : '保留空后继',
    )
    const result = [...values.slice(0, index), value, ...values.slice(index)]
    writeNext(
      predecessor,
      newNode,
      anchors.linkPredecessor,
      `${successor ? '后继已接好' : '新节点的 next 已是 null'}，让 ${original(index - 1)} 指向 ${inserted}。从 head 依次访问 ${result.join('、')}，插入完成。`,
      `接入新节点 ${value}`,
    )
  } else {
    writeNext(
      predecessor,
      newNode,
      anchors.linkPredecessor,
      '先让 20 指向 30，覆盖了通往 40 的连接。从 head 已经到不了 40。',
      '40 脱离主链',
      LINKED_WRONG_INSERT_CHECKPOINT,
    )
    writeNext(
      newNode,
      predecessor.next,
      anchors.linkNew,
      '再次读取 20.next 得到的是 30，赋值后 30 指向自己形成自环；因前一步未保存原后继，40 已脱离主链不可达。',
      '30 形成自环',
    )
  }

  return steps
}
