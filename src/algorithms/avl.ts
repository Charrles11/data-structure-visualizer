import type { AlgorithmStep } from './step'
import { splitIntegerInput } from './integer-input.ts'

/**
 * AVL 平衡二叉树插入与旋转的教学轨迹（纯函数，不依赖 DOM）。
 * 语义与基础演示 tree.js 的 avlCode 逐行一致：
 *   - 平衡因子 BF(T) = Height(T->lchild) - Height(T->rchild)；
 *   - BF > 1 且 BF(T->lchild) >= 0 -> LL，否则 LR；
 *   - BF < -1 且 BF(T->rchild) <= 0 -> RR，否则 RL；
 *   - 每个节点分配稳定 ID（n1, n2, …），旋转前后不变；
 *   - 旋转过程拆出每一次指针改写，展示指针重连的中间态。
 */

export const avlRules = {
  minCount: 1,
  maxCount: 8,
  minValue: -99,
  maxValue: 99,
} as const

export type AvlRotationType = 'LL' | 'RR' | 'LR' | 'RL'
export type AvlSubRotationKind = 'LL' | 'RR'

export interface AvlPreset {
  readonly id: string
  readonly label: string
  readonly description: string
  readonly values: readonly number[]
  readonly expectedRotations: readonly AvlRotationType[]
}

export const avlDefaultSample: readonly number[] = [30, 20, 10, 50, 70, 25, 5]

export const avlPresets: readonly AvlPreset[] = [
  {
    id: 'default',
    label: '经典混合（LL / RR / RL）',
    description: '默认序列，依次触发 LL（30）、RR（30）和 RL（20）三种旋转。',
    values: [30, 20, 10, 50, 70, 25, 5],
    expectedRotations: ['LL', 'RR', 'RL'],
  },
  {
    id: 'lr-classic',
    label: 'LR 双旋经典样例',
    description: '三节点最小样例，插入 20 时在 30 处触发 LR 双旋。',
    values: [30, 10, 20],
    expectedRotations: ['LR'],
  },
  {
    id: 'lr-subtree',
    label: '子树内 LR 双旋',
    description: '在非根子树节点 30 上触发 LR 双旋，展示旋转后接回父节点。',
    values: [50, 30, 70, 10, 20],
    expectedRotations: ['LR'],
  },
  {
    id: 'balanced-no-rotation',
    label: '天然平衡（无旋转）',
    description: '插入后始终保持 |BF| ≤ 1，不触发任何旋转。',
    values: [20, 10, 30],
    expectedRotations: [],
  },
] as const

export const avlAnchors = [
  'avl.init',
  'avl.insertEnter',
  'avl.goLeft',
  'avl.goRight',
  'avl.newNode',
  'avl.updateHeight',
  'avl.calcBF',
  'avl.imbalanceLeft',
  'avl.imbalanceRight',
  'avl.llStep1',
  'avl.llStep2',
  'avl.llDone',
  'avl.rrStep1',
  'avl.rrStep2',
  'avl.rrDone',
  'avl.lrFirst',
  'avl.lrSecond',
  'avl.rlFirst',
  'avl.rlSecond',
  'avl.done',
] as const

export type AvlAnchor = (typeof avlAnchors)[number]

export type AvlParseResult = { readonly values: number[] } | { readonly error: string }

/**
 * 解析 1–8 个互不相同的整数（范围 -99…99）。
 * 错误信息定位到具体项，绝不抛异常。
 */
export function parseAvlInput(text: string): AvlParseResult {
  if (typeof text !== 'string') return { error: '请输入以逗号或空格分隔的整数序列。' }
  const tokens = splitIntegerInput(text)
  if (!tokens) return { error: '分隔符两侧都需要整数。' }

  const values: number[] = []
  const seen = new Set<number>()
  for (const [index, token] of tokens.entries()) {
    const position = index + 1
    if (!/^[+-]?\d+$/u.test(token)) {
      return { error: `第 ${position} 个数「${token}」不是整数。` }
    }
    const value = Number(token) + 0
    if (!Number.isSafeInteger(value) || value < avlRules.minValue || value > avlRules.maxValue) {
      return {
        error: `第 ${position} 个数 ${token} 超出范围，需在 ${avlRules.minValue}…${avlRules.maxValue} 之间。`,
      }
    }
    if (seen.has(value)) {
      return { error: `第 ${position} 个数 ${value} 与前面的关键字重复，AVL 树不允许重复值。` }
    }
    seen.add(value)
    values.push(value)
  }

  if (values.length < avlRules.minCount || values.length > avlRules.maxCount) {
    return {
      error: `请输入 ${avlRules.minCount}–${avlRules.maxCount} 个互不相同的整数，当前识别到 ${values.length} 个。`,
    }
  }

  return { values }
}

export interface AvlTreeNode {
  readonly id: string
  readonly value: number
  readonly leftId: string | null
  readonly rightId: string | null
  readonly height: number
  readonly bf: number
}

export interface AvlPointerChange {
  /** 代码层面的指针表达式，例如 "A->lchild"、"B->rchild"、"root"。 */
  readonly pointer: string
  readonly fromId: string | null
  readonly toId: string | null
  readonly beforeTargetId: string | null
}

export interface AvlSnapshot {
  readonly nodes: readonly AvlTreeNode[]
  readonly rootId: string | null
  /** 当前正在插入的键。 */
  readonly insertingKey: number | null
  /** 当前向下查找经过的节点 ID 序列。 */
  readonly searchPath: readonly string[]
  /** 当前回溯到的节点 ID。 */
  readonly backtrackNodeId: string | null
  /** 当前失衡节点 A 的 ID。 */
  readonly unbalancedNodeId: string | null
  /** 当前判定的旋转类型（LL / RR / LR / RL）。 */
  readonly rotationType: AvlRotationType | null
  /** 本步改写的指针列表。 */
  readonly changedPointers: readonly AvlPointerChange[]
  /** 截至本步已插入节点总数。 */
  readonly insertedCount: number
  /** 截至本步已完成的失衡修复次数。 */
  readonly rotationCount: number
  /** 截至本步已执行的单旋次数（LR / RL 各计 2 次）。 */
  readonly singleRotationCount: number
}

export type AvlAction =
  | { readonly kind: 'init'; readonly keys: readonly number[] }
  | { readonly kind: 'startInsert'; readonly key: number; readonly index: number }
  | {
      readonly kind: 'compare'
      readonly key: number
      readonly nodeId: string
      readonly nodeValue: number
      readonly direction: 'left' | 'right'
    }
  | {
      readonly kind: 'createNode'
      readonly nodeId: string
      readonly value: number
      readonly parentId: string | null
      readonly side: 'root' | 'left' | 'right'
    }
  | {
      readonly kind: 'updateHeight'
      readonly nodeId: string
      readonly value: number
      readonly beforeHeight: number
      readonly afterHeight: number
    }
  | {
      readonly kind: 'calcBalance'
      readonly nodeId: string
      readonly value: number
      readonly leftHeight: number
      readonly rightHeight: number
      readonly bf: number
      readonly balanced: boolean
    }
  | {
      readonly kind: 'detectImbalance'
      readonly unbalancedId: string
      readonly unbalancedValue: number
      readonly unbalancedBf: number
      readonly childId: string
      readonly childValue: number
      readonly childBf: number
      readonly grandchildId: string
      readonly grandchildValue: number
      readonly rotationType: AvlRotationType
    }
  | {
      readonly kind: 'rewritePointer'
      readonly rotationType: AvlRotationType
      readonly subRotation: AvlSubRotationKind
      readonly stage: 1 | 2
      readonly totalStages: 1 | 2
      readonly stepIndex: 1 | 2
      readonly pivotId: string
      readonly childId: string
      readonly pointer: string
      readonly fromId: string
      readonly beforeTargetId: string | null
      readonly afterTargetId: string | null
    }
  | {
      readonly kind: 'rotateDone'
      readonly rotationType: AvlRotationType
      readonly subRotation: AvlSubRotationKind
      readonly stage: 1 | 2
      readonly totalStages: 1 | 2
      readonly isFinal: boolean
      readonly unbalancedId: string
      readonly childId: string
      readonly grandchildId: string
      readonly pivotId: string
      readonly newSubtreeRootId: string
      readonly newSubtreeRootValue: number
    }
  | {
      readonly kind: 'done'
      readonly nodeCount: number
      readonly treeHeight: number
      readonly rotationCount: number
    }

export type AvlStep = AlgorithmStep<AvlSnapshot, AvlAction>

interface LiveAvlNode {
  readonly id: string
  readonly value: number
  left: LiveAvlNode | null
  right: LiveAvlNode | null
  height: number
}

function validateValues(values: readonly number[]): number[] {
  if (!Array.isArray(values)) throw new RangeError('请输入整数数组。')
  if (values.some((item) => typeof item !== 'number' || !Number.isFinite(item))) {
    throw new RangeError('请输入有效整数序列。')
  }
  const parsed = parseAvlInput(values.join(','))
  if ('error' in parsed) throw new RangeError(parsed.error)
  return parsed.values
}

export function createAvlSteps(values: readonly number[] = avlDefaultSample): AvlStep[] {
  const keys = validateValues(values)
  const allNodes: LiveAvlNode[] = []
  let seq = 0
  let root: LiveAvlNode | null = null

  let insertingKey: number | null = null
  let searchPath: string[] = []
  let backtrackNodeId: string | null = null
  let unbalancedNodeId: string | null = null
  let rotationType: AvlRotationType | null = null
  let changedPointers: AvlPointerChange[] = []
  let rotationCount = 0
  let singleRotationCount = 0

  const steps: AvlStep[] = []

  const H = (node: LiveAvlNode | null): number => (node ? node.height : 0)
  const BF = (node: LiveAvlNode | null): number => (node ? H(node.left) - H(node.right) : 0)
  const updateHeightValue = (node: LiveAvlNode) => {
    node.height = 1 + Math.max(H(node.left), H(node.right))
  }

  function snapshot(): AvlSnapshot {
    return {
      nodes: allNodes.map((node) => ({
        id: node.id,
        value: node.value,
        leftId: node.left?.id ?? null,
        rightId: node.right?.id ?? null,
        height: node.height,
        bf: BF(node),
      })),
      rootId: root?.id ?? null,
      insertingKey,
      searchPath: [...searchPath],
      backtrackNodeId,
      unbalancedNodeId,
      rotationType,
      changedPointers: changedPointers.map((item) => ({ ...item })),
      insertedCount: allNodes.length,
      rotationCount,
      singleRotationCount,
    }
  }

  function emit(
    action: AvlAction,
    codeAnchors: readonly AvlAnchor[],
    explanation: string,
    milestone?: { readonly label: string; readonly group?: string },
  ) {
    steps.push({
      snapshot: snapshot(),
      codeAnchors: [...codeAnchors],
      explanation,
      action,
      ...(milestone ? { milestone } : {}),
    })
  }

  function executeSingleRotation(
    pivot: LiveAvlNode,
    subRotation: AvlSubRotationKind,
    fullType: AvlRotationType,
    stage: 1 | 2,
    totalStages: 1 | 2,
    attach: (next: LiveAvlNode) => AvlPointerChange,
    originUnbalanced: LiveAvlNode,
    originChild: LiveAvlNode,
    originGrandchild: LiveAvlNode,
  ): LiveAvlNode {
    const isLL = subRotation === 'LL'
    const lifted = isLL ? pivot.left! : pivot.right!
    const movedSubtree = isLL ? lifted.right : lifted.left
    const isFinal = stage === totalStages
    const moveName = isLL ? '右旋（RotateLL）' : '左旋（RotateRR）'
    const stagePrefix =
      totalStages === 2
        ? `${fullType} 第 ${stage}/2 步（${moveName}）：`
        : `${fullType} 单旋（${moveName}）：`

    // 指针改写 1：A->lchild = B->rchild 或 A->rchild = B->lchild
    const pointer1 = isLL ? 'A->lchild' : 'A->rchild'
    const before1 = isLL ? (pivot.left?.id ?? null) : (pivot.right?.id ?? null)
    if (isLL) pivot.left = movedSubtree
    else pivot.right = movedSubtree
    changedPointers = [
      {
        pointer: pointer1,
        fromId: pivot.id,
        toId: movedSubtree?.id ?? null,
        beforeTargetId: before1,
      },
    ]
    emit(
      {
        kind: 'rewritePointer',
        rotationType: fullType,
        subRotation,
        stage,
        totalStages,
        stepIndex: 1,
        pivotId: pivot.id,
        childId: lifted.id,
        pointer: pointer1,
        fromId: pivot.id,
        beforeTargetId: before1,
        afterTargetId: movedSubtree?.id ?? null,
      },
      [isLL ? 'avl.llStep1' : 'avl.rrStep1'],
      `${stagePrefix}先改写 ${pointer1}，让 ${pivot.value} 的${isLL ? '左' : '右'}指针接管 ${lifted.value} 的${isLL ? '右' : '左'}子树${movedSubtree ? `（${movedSubtree.value}）` : '（NULL）'}。`,
    )

    // 指针改写 2：B->rchild = A 或 B->lchild = A
    const pointer2 = isLL ? 'B->rchild' : 'B->lchild'
    const before2 = isLL ? (lifted.right?.id ?? null) : (lifted.left?.id ?? null)
    if (isLL) lifted.right = pivot
    else lifted.left = pivot
    changedPointers = [
      { pointer: pointer2, fromId: lifted.id, toId: pivot.id, beforeTargetId: before2 },
    ]
    emit(
      {
        kind: 'rewritePointer',
        rotationType: fullType,
        subRotation,
        stage,
        totalStages,
        stepIndex: 2,
        pivotId: pivot.id,
        childId: lifted.id,
        pointer: pointer2,
        fromId: lifted.id,
        beforeTargetId: before2,
        afterTargetId: pivot.id,
      },
      [isLL ? 'avl.llStep2' : 'avl.rrStep2'],
      `${stagePrefix}再改写 ${pointer2}，让 ${lifted.value} 的${isLL ? '右' : '左'}指针指向 ${pivot.value}。`,
    )

    // 更新高度并接回父指针，完成本阶段旋转
    updateHeightValue(pivot)
    updateHeightValue(lifted)
    singleRotationCount += 1
    if (isFinal) rotationCount += 1
    const attachChange = attach(lifted)
    changedPointers = [attachChange]
    backtrackNodeId = lifted.id
    if (isFinal) {
      unbalancedNodeId = null
    }

    const doneAnchor: AvlAnchor =
      totalStages === 1
        ? isLL
          ? 'avl.llDone'
          : 'avl.rrDone'
        : fullType === 'LR'
          ? stage === 1
            ? 'avl.lrFirst'
            : 'avl.lrSecond'
          : stage === 1
            ? 'avl.rlFirst'
            : 'avl.rlSecond'

    const doneDesc = isFinal
      ? `${fullType} 旋转完成：更新 ${pivot.value} 与 ${lifted.value} 的高度，${lifted.value} 上位成为该子树的新根。`
      : `${fullType} 第 1/2 步完成：${lifted.value} 接替 ${pivot.value} 挂到 ${originUnbalanced.value} 下方，树形转为 ${fullType === 'LR' ? 'LL' : 'RR'}。`

    emit(
      {
        kind: 'rotateDone',
        rotationType: fullType,
        subRotation,
        stage,
        totalStages,
        isFinal,
        unbalancedId: originUnbalanced.id,
        childId: originChild.id,
        grandchildId: originGrandchild.id,
        pivotId: pivot.id,
        newSubtreeRootId: lifted.id,
        newSubtreeRootValue: lifted.value,
      },
      [doneAnchor],
      doneDesc,
      isFinal
        ? { label: `${fullType} 旋转完成：新子树根 ${lifted.value}`, group: 'rotation' }
        : { label: `${fullType} 第 1 步完成：${lifted.value} 升至子位置`, group: 'rotation' },
    )

    if (isFinal) {
      rotationType = null
    }
    changedPointers = []
    return lifted
  }

  function insertNode(
    current: LiveAvlNode | null,
    key: number,
    parent: LiveAvlNode | null,
    side: 'root' | 'left' | 'right',
    attach: (next: LiveAvlNode) => AvlPointerChange,
  ) {
    if (!current) {
      seq += 1
      const fresh: LiveAvlNode = { id: `n${seq}`, value: key, left: null, right: null, height: 1 }
      allNodes.push(fresh)
      const change = attach(fresh)
      searchPath = [...searchPath, fresh.id]
      backtrackNodeId = fresh.id
      changedPointers = [change]
      emit(
        { kind: 'createNode', nodeId: fresh.id, value: key, parentId: parent?.id ?? null, side },
        ['avl.newNode'],
        side === 'root'
          ? `空树插入新节点 ${key}（${fresh.id}）作为根，高度 1，平衡因子 0。`
          : `到达空位，新建节点 ${key}（${fresh.id}）挂为 ${parent!.value} 的${side === 'left' ? '左' : '右'}孩子，高度 1。`,
      )
      changedPointers = []
      return
    }

    searchPath = [...searchPath, current.id]
    const direction: 'left' | 'right' = key < current.value ? 'left' : 'right'
    backtrackNodeId = null
    changedPointers = []
    emit(
      { kind: 'compare', key, nodeId: current.id, nodeValue: current.value, direction },
      [direction === 'left' ? 'avl.goLeft' : 'avl.goRight'],
      direction === 'left'
        ? `比较 ${key} < ${current.value}，向左子树递归查找插入位置。`
        : `比较 ${key} > ${current.value}，向右子树递归查找插入位置。`,
    )

    if (direction === 'left') {
      insertNode(current.left, key, current, 'left', (child) => {
        const before = current.left?.id ?? null
        current.left = child
        return { pointer: 'T->lchild', fromId: current.id, toId: child.id, beforeTargetId: before }
      })
    } else {
      insertNode(current.right, key, current, 'right', (child) => {
        const before = current.right?.id ?? null
        current.right = child
        return { pointer: 'T->rchild', fromId: current.id, toId: child.id, beforeTargetId: before }
      })
    }

    // 回溯阶段：更新高度
    const beforeHeight = current.height
    updateHeightValue(current)
    backtrackNodeId = current.id
    changedPointers = []
    emit(
      {
        kind: 'updateHeight',
        nodeId: current.id,
        value: current.value,
        beforeHeight,
        afterHeight: current.height,
      },
      ['avl.updateHeight'],
      `回溯到节点 ${current.value}，更新高度：${beforeHeight} → ${current.height}。`,
    )

    // 计算平衡因子
    const leftHeight = H(current.left)
    const rightHeight = H(current.right)
    const bf = leftHeight - rightHeight
    const balanced = Math.abs(bf) <= 1
    emit(
      {
        kind: 'calcBalance',
        nodeId: current.id,
        value: current.value,
        leftHeight,
        rightHeight,
        bf,
        balanced,
      },
      ['avl.calcBF'],
      balanced
        ? `计算节点 ${current.value} 的平衡因子 BF = ${leftHeight} − ${rightHeight} = ${bf}，满足 |BF| ≤ 1，保持平衡。`
        : `计算节点 ${current.value} 的平衡因子 BF = ${leftHeight} − ${rightHeight} = ${bf}，|BF| > 1，发生失衡！`,
    )

    if (balanced) return

    // 判定失衡类型：严格遵循 avlCode 的 Rebalance 规则
    const leftHeavy = bf > 1
    const heavyChild = leftHeavy ? current.left! : current.right!
    const childBf = BF(heavyChild)
    const detectedType: AvlRotationType = leftHeavy
      ? childBf >= 0
        ? 'LL'
        : 'LR'
      : childBf <= 0
        ? 'RR'
        : 'RL'
    const grandchild =
      detectedType === 'LL'
        ? (heavyChild.left ?? heavyChild.right)!
        : detectedType === 'RR'
          ? (heavyChild.right ?? heavyChild.left)!
          : detectedType === 'LR'
            ? heavyChild.right!
            : heavyChild.left!

    unbalancedNodeId = current.id
    rotationType = detectedType
    emit(
      {
        kind: 'detectImbalance',
        unbalancedId: current.id,
        unbalancedValue: current.value,
        unbalancedBf: bf,
        childId: heavyChild.id,
        childValue: heavyChild.value,
        childBf,
        grandchildId: grandchild.id,
        grandchildValue: grandchild.value,
        rotationType: detectedType,
      },
      [leftHeavy ? 'avl.imbalanceLeft' : 'avl.imbalanceRight'],
      `失衡节点 ${current.value}（BF = ${bf}）的${leftHeavy ? '左' : '右'}孩子 ${heavyChild.value} 的 BF = ${childBf}，判定为 ${detectedType} 型失衡。`,
      { label: `发现 ${detectedType} 型失衡（节点 ${current.value}）`, group: 'imbalance' },
    )

    if (detectedType === 'LL' || detectedType === 'RR') {
      executeSingleRotation(
        current,
        detectedType,
        detectedType,
        1,
        1,
        attach,
        current,
        heavyChild,
        grandchild,
      )
      return
    }

    // 双旋：LR = 先对左孩子 RotateRR，再对 T RotateLL；RL = 先对右孩子 RotateLL，再对 T RotateRR
    if (detectedType === 'LR') {
      executeSingleRotation(
        heavyChild,
        'RR',
        'LR',
        1,
        2,
        (nextChild) => {
          const before = current.left?.id ?? null
          current.left = nextChild
          return {
            pointer: 'T->lchild',
            fromId: current.id,
            toId: nextChild.id,
            beforeTargetId: before,
          }
        },
        current,
        heavyChild,
        grandchild,
      )
      executeSingleRotation(current, 'LL', 'LR', 2, 2, attach, current, heavyChild, grandchild)
    } else {
      executeSingleRotation(
        heavyChild,
        'LL',
        'RL',
        1,
        2,
        (nextChild) => {
          const before = current.right?.id ?? null
          current.right = nextChild
          return {
            pointer: 'T->rchild',
            fromId: current.id,
            toId: nextChild.id,
            beforeTargetId: before,
          }
        },
        current,
        heavyChild,
        grandchild,
      )
      executeSingleRotation(current, 'RR', 'RL', 2, 2, attach, current, heavyChild, grandchild)
    }
  }

  // 第 0 步：完整初始状态（空树）
  emit(
    { kind: 'init', keys: [...keys] },
    ['avl.init'],
    `从空树开始，依次插入 [${keys.join(', ')}]。每次回溯检查 BF = 左高 − 右高，超限时按 LL / RR / LR / RL 旋转恢复平衡。`,
  )

  for (const [index, key] of keys.entries()) {
    insertingKey = key
    searchPath = []
    backtrackNodeId = null
    unbalancedNodeId = null
    rotationType = null
    changedPointers = []
    emit(
      { kind: 'startInsert', key, index },
      ['avl.insertEnter'],
      `开始插入第 ${index + 1} 个关键字 ${key}。`,
    )
    insertNode(root, key, null, 'root', (next) => {
      const before = root?.id ?? null
      root = next
      return { pointer: 'root', fromId: null, toId: next.id, beforeTargetId: before }
    })
  }

  insertingKey = null
  searchPath = []
  backtrackNodeId = null
  unbalancedNodeId = null
  rotationType = null
  changedPointers = []
  const finalHeight = H(root)
  emit(
    { kind: 'done', nodeCount: allNodes.length, treeHeight: finalHeight, rotationCount },
    ['avl.done'],
    `全部 ${allNodes.length} 个关键字插入完成，树高 ${finalHeight}，共修复 ${rotationCount} 次失衡（执行 ${singleRotationCount} 次单旋），所有节点满足 |BF| ≤ 1。`,
    { label: `建树完成（${allNodes.length} 节点，树高 ${finalHeight}）`, group: 'result' },
  )

  return steps
}
