import type { AlgorithmStep } from './step'

export type LinkedInsertMode = 'correct' | 'wrong-order'
export type LinkedNodeId = 'n0' | 'n1' | 'n2' | 'n3'

export interface LinkedInsertNode {
  readonly id: LinkedNodeId
  readonly value: number
  readonly slot: number
  readonly next: LinkedNodeId | null
}

export interface LinkedInsertSnapshot {
  readonly nodes: readonly LinkedInsertNode[]
  readonly headId: LinkedNodeId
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

export type LinkedInsertStep = AlgorithmStep<LinkedInsertSnapshot, LinkedInsertAction>

const initialCode = [
  { anchor: 'linked.init', text: '// 在下标 2 插入 30' },
  { anchor: 'linked.startSearch', text: 'Node* prev = head;' },
  { anchor: 'linked.advanceSearch', text: 'prev = prev->next;' },
  { anchor: 'linked.allocate', text: 'Node* node = new Node{30, nullptr};' },
] as const
const linkNew = { anchor: 'linked.linkNew', text: 'node->next = prev->next;' } as const
const linkPredecessor = { anchor: 'linked.linkPredecessor', text: 'prev->next = node;' } as const

type LinkedCodeAnchor = (typeof initialCode)[number]['anchor']
  | typeof linkNew.anchor | typeof linkPredecessor.anchor

export function getLinkedInsertCode(mode: LinkedInsertMode) {
  return mode === 'correct'
    ? [...initialCode, linkNew, linkPredecessor]
    : [...initialCode, linkPredecessor, linkNew]
}

type LiveNode = Omit<LinkedInsertNode, 'next'> & { next: LiveNode | null }

export function createLinkedInsertSteps(mode: LinkedInsertMode): LinkedInsertStep[] {
  const successor: LiveNode = { id: 'n2', value: 40, slot: 3, next: null }
  const second: LiveNode = { id: 'n1', value: 20, slot: 1, next: successor }
  const head = { id: 'n0', value: 10, slot: 0, next: second } satisfies LiveNode
  const nodes: LiveNode[] = [head, second, successor]
  const steps: LinkedInsertStep[] = []
  let predecessor: LiveNode | null = null
  let newNode: LiveNode | null = null
  let searchMoves = 0
  let referenceWrites = 0

  function record(action: LinkedInsertAction, anchor: LinkedCodeAnchor, explanation: string, label?: string) {
    const reachable = new Set<LinkedNodeId>()
    let current: LiveNode | null = head
    while (current && !reachable.has(current.id)) {
      reachable.add(current.id)
      current = current.next
    }

    steps.push({
      snapshot: {
        nodes: nodes.map(node => ({
          id: node.id, value: node.value, slot: node.slot, next: node.next?.id ?? null,
        })),
        headId: head.id,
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
    })
  }

  function writeNext(source: LiveNode, target: LiveNode | null, anchor: LinkedCodeAnchor, explanation: string, label: string) {
    const before = source.next?.id ?? null
    source.next = target
    referenceWrites++
    record({ kind: 'writeNext', sourceId: source.id, before, after: target?.id ?? null }, anchor, explanation, label)
  }

  record({ kind: 'init' }, 'linked.init', '从 head 可依次访问 10、20、40。接下来在下标 2 插入 30。')
  predecessor = head
  record({ kind: 'startSearch', nodeId: head.id }, 'linked.startSearch', '先让前驱指针指向首节点 10。')
  predecessor = head.next
  searchMoves++
  record({ kind: 'advanceSearch', fromId: head.id, toId: predecessor.id }, 'linked.advanceSearch',
    '沿一条 next 到达 20。它是下标 2 的前驱。', '找到前驱 20')
  newNode = { id: 'n3', value: 30, slot: 2, next: null }
  nodes.push(newNode)
  record({ kind: 'allocate', nodeId: newNode.id }, 'linked.allocate', '创建 30，next 初始化为 null，此时 30 还未接入主链。')

  if (mode === 'correct') {
    writeNext(newNode, predecessor.next, 'linked.linkNew',
      '让 30 指向 20 的原后继 40。20 仍然指向 40，从 head 暂时访问不到 30。', '保留后继 40')
    writeNext(predecessor, newNode, 'linked.linkPredecessor',
      '让 20 指向 30。现在从 head 依次访问 10、20、30、40，插入完成。', '接入新节点 30')
  } else {
    writeNext(predecessor, newNode, 'linked.linkPredecessor',
      '没保存旧后继就让 20 指向 30。现在从 head 已经到不了 40。', '40 脱离主链')
    writeNext(newNode, predecessor.next, 'linked.linkNew',
      '再次读取 20.next 得到的是 30。赋值后 30 指向自己，形成自环。', '30 形成自环')
  }

  return steps
}
