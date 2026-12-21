import { toPlayerFrames } from '../workbench/track.ts'
import {
  avlDefaultSample,
  avlPresets,
  createAvlSteps,
  parseAvlInput,
} from './avl.ts'
import type { AvlAnchor, AvlSnapshot, AvlStep } from './avl'

export { avlDefaultSample, avlPresets, parseAvlInput }

// 沿用基础演示 tree.js 的 C 源码清单，不修改原文件。
export const avlCode = [
  '// AVL：任一节点 |平衡因子| ≤ 1，超了就旋转',
  'int BF(BiTree T) { return Height(T->lchild) - Height(T->rchild); }',
  '',
  'BiTree Insert(BiTree T, int key) {',
  '    if (!T) return NewNode(key);          // 找到空位，建新节点',
  '    if (key < T->data) T->lchild = Insert(T->lchild, key);',
  '    else               T->rchild = Insert(T->rchild, key);',
  '    UpdateHeight(T);                      // 回溯时更新高度',
  '    return Rebalance(T);                  // 顺便修平衡',
  '}',
  '',
  'BiTree RotateLL(BiTree A) {               // 左孩子的左边太高',
  '    BiTree B = A->lchild;',
  '    A->lchild = B->rchild;',
  '    B->rchild = A;',
  '    UpdateHeight(A); UpdateHeight(B);',
  '    return B;                             // B 上位成为新根',
  '}',
  '',
  'BiTree RotateRR(BiTree A) {               // 镜像：右孩子的右边太高',
  '    BiTree B = A->rchild;',
  '    A->rchild = B->lchild;',
  '    B->lchild = A;',
  '    UpdateHeight(A); UpdateHeight(B);',
  '    return B;',
  '}',
  '',
  '// LR / RL：先转孩子，再转失衡节点',
  '',
  'BiTree RotateLR(BiTree T) {',
  '    T->lchild = RotateRR(T->lchild);',
  '    return RotateLL(T);',
  '}',
  '',
  'BiTree RotateRL(BiTree T) {',
  '    T->rchild = RotateLL(T->rchild);',
  '    return RotateRR(T);',
  '}',
  '',
  'BiTree Rebalance(BiTree T) {',
  '    if (BF(T) > 1)',
  '        return BF(T->lchild) >= 0 ? RotateLL(T) : RotateLR(T);',
  '    if (BF(T) < -1)',
  '        return BF(T->rchild) <= 0 ? RotateRR(T) : RotateRL(T);',
  '    return T;',
  '}',
] as const

export const avlAnchorLines = {
  'avl.init': 0,
  'avl.insertEnter': 3,
  'avl.goLeft': 5,
  'avl.goRight': 6,
  'avl.newNode': 4,
  'avl.updateHeight': 7,
  'avl.calcBF': 1,
  'avl.imbalanceLeft': 41,
  'avl.imbalanceRight': 43,
  'avl.llStep1': 13,
  'avl.llStep2': 14,
  'avl.llDone': 16,
  'avl.rrStep1': 21,
  'avl.rrStep2': 22,
  'avl.rrDone': 24,
  'avl.lrFirst': 30,
  'avl.lrSecond': 31,
  'avl.rlFirst': 35,
  'avl.rlSecond': 36,
  'avl.done': 0,
} as const satisfies Record<AvlAnchor, number>

function activeNodeId({ action, snapshot }: AvlStep): string | null {
  switch (action.kind) {
    case 'compare':
      return action.nodeId
    case 'createNode':
      return action.nodeId
    case 'updateHeight':
    case 'calcBalance':
      return action.nodeId
    case 'detectImbalance':
      return action.unbalancedId
    case 'rewritePointer':
      return action.fromId
    case 'rotateDone':
      return action.newSubtreeRootId
    default:
      return snapshot.backtrackNodeId
  }
}

function buildNote({ action, snapshot }: AvlStep): string {
  switch (action.kind) {
    case 'init':
      return '空树开始，等待插入'
    case 'startInsert':
      return `准备插入 ${action.key}`
    case 'compare':
      return `${action.key} ${action.direction === 'left' ? '<' : '>'} ${action.nodeValue}，走${action.direction === 'left' ? '左' : '右'}子树`
    case 'createNode':
      return `新建节点 ${action.value}`
    case 'updateHeight':
      return `回溯 ${action.value}：高度 → ${action.afterHeight}`
    case 'calcBalance':
      return `节点 ${action.value}：BF = ${action.bf}${action.balanced ? '（平衡）' : '（失衡）'}`
    case 'detectImbalance':
      return `${action.rotationType} 型失衡：节点 ${action.unbalancedValue}（BF=${action.unbalancedBf}）`
    case 'rewritePointer':
      return `${action.rotationType} 改指针：${action.pointer}`
    case 'rotateDone':
      return action.isFinal
        ? `${action.rotationType} 完成：子树新根 ${action.newSubtreeRootValue}`
        : `${action.rotationType} 第 1 步完成：${action.newSubtreeRootValue} 上移`
    case 'done':
      return `完成：${action.nodeCount} 节点，树高 ${action.treeHeight}，全部 |BF| ≤ 1`
    default:
      return snapshot.insertingKey !== null ? `插入 ${snapshot.insertingKey}` : ''
  }
}

function toState(step: AvlStep) {
  const { action, snapshot } = step
  const active = activeNodeId(step)
  const rotIds = new Set<string>()
  if (snapshot.unbalancedNodeId) rotIds.add(snapshot.unbalancedNodeId)
  if (action.kind === 'rewritePointer') {
    rotIds.add(action.pivotId)
    rotIds.add(action.childId)
  }

  const nodes = snapshot.nodes.map((node) => {
    let tone = ''
    if (action.kind === 'createNode' && node.id === action.nodeId) {
      tone = 'new'
    } else if (rotIds.has(node.id)) {
      tone = 'rot'
    }
    return {
      id: node.id,
      val: String(node.value),
      left: node.leftId,
      right: node.rightId,
      ...(tone ? { tone } : {}),
      height: node.height,
      bf: node.bf,
    }
  })

  return {
    // 兼容现有 CvTree.vue 读取的字段
    kind: 'tree' as const,
    nodes,
    root: snapshot.rootId,
    active,
    path: [...snapshot.searchPath],
    visited: action.kind === 'done' ? snapshot.nodes.map((node) => node.id) : [],
    hint: snapshot.nodes.map((node) => ({ id: node.id, text: `BF=${node.bf}` })),
    note: buildNote(step),

    // 扩展教学轨迹字段（供后续画布增强消费）
    nodeIds: snapshot.nodes.map((node) => node.id),
    insertingKey: snapshot.insertingKey,
    backtrackNodeId: snapshot.backtrackNodeId,
    unbalancedNodeId: snapshot.unbalancedNodeId,
    rotationType: snapshot.rotationType,
    changedPointers: snapshot.changedPointers.map((item) => ({ ...item })),
    rotationCount: snapshot.rotationCount,
    singleRotationCount: snapshot.singleRotationCount,
  }
}

function toVars(snapshot: AvlSnapshot) {
  const byId = new Map(snapshot.nodes.map((node) => [node.id, node]))
  const rootNode = snapshot.rootId ? byId.get(snapshot.rootId) : null
  const backtrackNode = snapshot.backtrackNodeId ? byId.get(snapshot.backtrackNodeId) : null
  const unbalancedNode = snapshot.unbalancedNodeId ? byId.get(snapshot.unbalancedNodeId) : null

  const vars: { k: string; v: string | number }[] = [
    { k: '节点数', v: snapshot.insertedCount },
    { k: '树高', v: rootNode ? rootNode.height : 0 },
    { k: '根', v: rootNode ? rootNode.value : '—' },
    { k: '当前插入', v: snapshot.insertingKey ?? '—' },
    { k: '回溯节点', v: backtrackNode ? `${backtrackNode.value} (BF=${backtrackNode.bf})` : '—' },
    { k: '旋转类型', v: snapshot.rotationType ?? '—' },
  ]
  if (unbalancedNode) {
    vars.push({ k: '失衡节点 A', v: unbalancedNode.value })
  }
  if (snapshot.changedPointers.length) {
    vars.push({ k: '改写指针', v: snapshot.changedPointers.map((item) => item.pointer).join(', ') })
  }
  return vars
}

function build(values: readonly number[] = avlDefaultSample) {
  const numbers = Array.from(values)
  if (numbers.some((value) => typeof value !== 'number' || !Number.isFinite(value))) {
    throw new RangeError('请输入整数数组。')
  }
  const parsed = parseAvlInput(numbers.join(','))
  if ('error' in parsed) throw new RangeError(parsed.error)
  return toPlayerFrames(createAvlSteps(parsed.values), {
    anchorLines: avlAnchorLines,
    toState,
    toVars: (step) => toVars(step.snapshot),
  })
}

export type AvlPlayerFrame = ReturnType<typeof build>[number]

export const avlWorkbenchDemo = {
  code: [...avlCode],
  def: [...avlDefaultSample],
  input: avlDefaultSample.join(','),
  presets: avlPresets,
  parseInput: parseAvlInput,
  build,
}
