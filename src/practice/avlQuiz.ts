import { avlDefaultSample, avlPresets, parseAvlInput } from '../algorithms/avl.ts'
import type { AvlRotationType } from '../algorithms/avl'
import { avlWorkbenchDemo } from '../algorithms/avl-workbench.ts'
import type { AvlPlayerFrame } from '../algorithms/avl-workbench'

export type AvlQuizRecipe =
  | {
      readonly kind: 'avl-rotation-type-v1'
      readonly values: readonly number[]
      readonly rotationIndex?: number
    }
  | {
      readonly kind: 'avl-new-root-v1'
      readonly values: readonly number[]
      readonly rotationIndex?: number
    }

export interface AvlTrack {
  readonly frames: readonly AvlPlayerFrame[]
  readonly code: readonly string[]
}

export interface AvlCourseQuiz {
  readonly id: AvlQuizRecipe['kind']
  readonly category: 'tree'
  readonly categoryName: '树结构'
  readonly slug: 'tree-avl'
  readonly title: string
  readonly description: string
  readonly values: string
  readonly prompt: string
  readonly options: readonly string[]
  readonly answer: string
  readonly explanation: string
  readonly optionFeedback: Readonly<Record<string, string>>
  readonly reach: number
  readonly revealAt: number
  readonly frames: readonly AvlPlayerFrame[]
  readonly code: readonly string[]
  readonly recipe: AvlQuizRecipe
}

const ALL_ROTATION_TYPES: readonly AvlRotationType[] = ['LL', 'RR', 'LR', 'RL']

function resolveAvlTrack(
  values: readonly number[],
  providedTrack?: AvlTrack,
): { parsed: number[]; track: AvlTrack } | null {
  if (
    !Array.isArray(values) ||
    values.some((item) => typeof item !== 'number' || !Number.isFinite(item))
  ) {
    return null
  }
  const parsed = parseAvlInput(values.join(','))
  if ('error' in parsed) return null
  if (providedTrack) return { parsed: parsed.values, track: providedTrack }
  return {
    parsed: parsed.values,
    track: {
      frames: avlWorkbenchDemo.build(parsed.values),
      code: avlWorkbenchDemo.code,
    },
  }
}

/**
 * 检查点 1：插入后刚发现失衡（calcBalance 得出 |BF| > 1）时，预测旋转类型（LL / RR / LR / RL）。
 * 若输入全程不触发旋转，或指定 rotationIndex 超出实际旋转次数，则返回 null。
 */
export function makeAvlRotationTypeQuiz(
  values: readonly number[] = avlDefaultSample,
  providedTrack?: AvlTrack,
  rotationIndex = 0,
): AvlCourseQuiz | null {
  if (!Number.isInteger(rotationIndex) || rotationIndex < 0) return null
  const resolved = resolveAvlTrack(values, providedTrack)
  if (!resolved) return null
  const { parsed, track } = resolved

  const matches: number[] = []
  for (let idx = 0; idx < track.frames.length; idx += 1) {
    if (track.frames[idx].action.kind === 'detectImbalance') matches.push(idx)
  }
  const revealAt = matches[rotationIndex]
  const before = revealAt !== undefined ? track.frames[revealAt - 1] : undefined
  const reveal = revealAt !== undefined ? track.frames[revealAt] : undefined
  if (
    revealAt === undefined ||
    revealAt <= 0 ||
    !before ||
    reveal?.action.kind !== 'detectImbalance'
  ) {
    return null
  }

  const { unbalancedValue, unbalancedBf, childValue, childBf, rotationType } = reveal.action
  const answer: AvlRotationType = rotationType
  const leftHeavy = unbalancedBf > 1
  const optionFeedback: Record<string, string> = {}

  for (const option of ALL_ROTATION_TYPES) {
    if (option === answer) continue
    if (leftHeavy) {
      if (option === 'LL' || option === 'LR') {
        // 同侧另一型：强调必须看左孩子的平衡因子
        optionFeedback[option] =
          answer === 'LL'
            ? `不能只看失衡节点 ${unbalancedValue} 的 BF = ${unbalancedBf}，还要看左孩子 ${childValue} 的 BF = ${childBf} ≥ 0，属于 LL 单旋而非 LR。`
            : `不能只看失衡节点 ${unbalancedValue} 的 BF = ${unbalancedBf}，左孩子 ${childValue} 的 BF = ${childBf} < 0，说明失衡落在左子树的右侧，是 LR 双旋而非 LL。`
      } else {
        optionFeedback[option] =
          `失衡节点 ${unbalancedValue} 的 BF = ${unbalancedBf} > 1，过高的是左子树而非右子树，因此首字母应为 L，不是 ${option}。`
      }
    } else {
      if (option === 'RR' || option === 'RL') {
        // 同侧另一型：强调必须看右孩子的平衡因子
        optionFeedback[option] =
          answer === 'RR'
            ? `不能只看失衡节点 ${unbalancedValue} 的 BF = ${unbalancedBf}，还要看右孩子 ${childValue} 的 BF = ${childBf} ≤ 0，属于 RR 单旋而非 RL。`
            : `不能只看失衡节点 ${unbalancedValue} 的 BF = ${unbalancedBf}，右孩子 ${childValue} 的 BF = ${childBf} > 0，说明失衡落在右子树的左侧，是 RL 双旋而非 RR。`
      } else {
        optionFeedback[option] =
          `失衡节点 ${unbalancedValue} 的 BF = ${unbalancedBf} < -1，过高的是右子树而非左子树，因此首字母应为 R，不是 ${option}。`
      }
    }
  }

  const recipe: AvlQuizRecipe =
    rotationIndex > 0
      ? { kind: 'avl-rotation-type-v1', values: [...parsed], rotationIndex }
      : { kind: 'avl-rotation-type-v1', values: [...parsed] }

  return {
    id: 'avl-rotation-type-v1',
    category: 'tree',
    categoryName: '树结构',
    slug: 'tree-avl',
    title: 'AVL · 判定失衡旋转类型',
    description: '回溯刚发现节点 |BF| > 1。结合失衡节点与其较高孩子的平衡因子，预测所需旋转类型。',
    values: `[${parsed.join(', ')}]，失衡节点 ${unbalancedValue}`,
    prompt: `节点 ${unbalancedValue} 的 BF = ${unbalancedBf} 已失衡，其${leftHeavy ? '左' : '右'}孩子 ${childValue} 的 BF = ${childBf}。应执行哪种旋转？`,
    options: [...ALL_ROTATION_TYPES],
    answer,
    explanation: reveal.desc,
    optionFeedback,
    reach: revealAt - 1,
    revealAt,
    frames: track.frames,
    code: track.code,
    recipe,
  }
}

/**
 * 检查点 2：旋转前（detectImbalance 判定帧）预测该失衡子树的新根，揭示帧仍为 rotateDone(isFinal)。
 * 将 reach 停在任何 rewritePointer 之前，确保画布、说明与变量面板均不提前剧透新根；
 * 干扰项来自本次失衡涉及的三元组 { 失衡节点 A, 孩子节点 B, 孙节点 C }，
 * 针对「误选失衡节点 A 本身」与「孩子节点和孙节点弄反」提供定向反馈。
 */
export function makeAvlNewRootQuiz(
  values: readonly number[] = avlDefaultSample,
  providedTrack?: AvlTrack,
  rotationIndex = 0,
): AvlCourseQuiz | null {
  if (!Number.isInteger(rotationIndex) || rotationIndex < 0) return null
  const resolved = resolveAvlTrack(values, providedTrack)
  if (!resolved) return null
  const { parsed, track } = resolved

  const detects: number[] = []
  const finals: number[] = []
  for (let idx = 0; idx < track.frames.length; idx += 1) {
    const action = track.frames[idx].action
    if (action.kind === 'detectImbalance') detects.push(idx)
    else if (action.kind === 'rotateDone' && action.isFinal) finals.push(idx)
  }
  const reach = detects[rotationIndex]
  const revealAt = finals[rotationIndex]
  const before = reach !== undefined ? track.frames[reach] : undefined
  const reveal = revealAt !== undefined ? track.frames[revealAt] : undefined
  if (
    reach === undefined ||
    revealAt === undefined ||
    reach < 0 ||
    reach >= revealAt ||
    before?.action.kind !== 'detectImbalance' ||
    reveal?.action.kind !== 'rotateDone' ||
    !reveal.action.isFinal ||
    before.action.unbalancedId !== reveal.action.unbalancedId ||
    before.action.rotationType !== reveal.action.rotationType
  ) {
    return null
  }

  const {
    rotationType,
    unbalancedId,
    childId,
    grandchildId,
    newSubtreeRootId,
    newSubtreeRootValue,
  } = reveal.action

  const nodeMap = new Map(reveal.state.nodes.map((node) => [node.id, Number(node.val)]))
  const aVal = nodeMap.get(unbalancedId)
  const bVal = nodeMap.get(childId)
  const cVal = nodeMap.get(grandchildId)
  const rootVal = nodeMap.get(newSubtreeRootId)
  if (
    aVal === undefined ||
    bVal === undefined ||
    cVal === undefined ||
    rootVal !== newSubtreeRootValue
  )
    return null

  const labelOf = (val: number) => `节点 ${val}`
  const answer = labelOf(newSubtreeRootValue)
  const isDouble = rotationType === 'LR' || rotationType === 'RL'

  const optionFeedback: Record<string, string> = {}
  const aOption = labelOf(aVal)
  const bOption = labelOf(bVal)
  const cOption = labelOf(cVal)

  optionFeedback[aOption] =
    `失衡节点 ${aVal} 在 ${rotationType} 旋转中会下沉为新根的孩子，不会继续担任该子树的新根。`

  if (isDouble) {
    // 双旋：新根是孙节点 C，干扰项是原孩子 B
    optionFeedback[bOption] =
      `${rotationType} 是双旋：先转孩子 ${bVal} 把孙节点 ${cVal} 提上来，再转 ${aVal}，最终上位成为新根的是孙节点 ${cVal}，不是原孩子 ${bVal}。`
  } else {
    // 单旋：新根是孩子节点 B，干扰项是孙节点 C
    optionFeedback[cOption] =
      `${rotationType} 是单旋，直接由孩子节点 ${bVal} 上位成为新根；孙节点 ${cVal} 上位是双旋（LR / RL）的结果，不要把孩子和孙节点弄反。`
  }

  // 删除可能因防御性覆盖而存在的答案键，确保只对错误选项提供反馈
  delete optionFeedback[answer]

  const candidates = [
    { id: unbalancedId, value: aVal, label: aOption },
    { id: childId, value: bVal, label: bOption },
    { id: grandchildId, value: cVal, label: cOption },
  ].sort((left, right) => left.value - right.value)

  const options = candidates.map((item) => item.label)
  if (new Set(options).size !== 3 || !options.includes(answer)) return null

  const recipe: AvlQuizRecipe =
    rotationIndex > 0
      ? { kind: 'avl-new-root-v1', values: [...parsed], rotationIndex }
      : { kind: 'avl-new-root-v1', values: [...parsed] }

  return {
    id: 'avl-new-root-v1',
    category: 'tree',
    categoryName: '树结构',
    slug: 'tree-avl',
    title: 'AVL · 预测旋转后的子树新根',
    description:
      '刚判定旋转类型，尚未改写任何指针。观察失衡节点 A、孩子 B 与孙节点 C 的相对位置，预测旋转完成后谁上位成为子树新根。',
    values: `[${parsed.join(', ')}]，${rotationType} 旋转（失衡节点 ${aVal}）`,
    prompt: `即将对失衡节点 ${aVal} 做 ${rotationType} 旋转，完成后这棵子树的新根是哪个节点？`,
    options,
    answer,
    explanation: reveal.desc,
    optionFeedback,
    reach,
    revealAt,
    frames: track.frames,
    code: track.code,
    recipe,
  }
}

function parseAvlRecipe(
  raw: unknown,
  expectedKind: AvlQuizRecipe['kind'],
): { values: number[]; rotationIndex: number } | null {
  let parsed: unknown = raw
  if (typeof raw === 'string') {
    if (raw.length === 0 || raw.length > 240) return null
    try {
      parsed = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const record = parsed as Record<string, unknown>
  if (record.kind !== expectedKind) return null
  if (!Array.isArray(record.values) || record.values.length < 1 || record.values.length > 8)
    return null
  if (!record.values.every((item) => typeof item === 'number' && Number.isSafeInteger(item)))
    return null

  const rotationIndex = record.rotationIndex === undefined ? 0 : record.rotationIndex
  if (
    typeof rotationIndex !== 'number' ||
    !Number.isInteger(rotationIndex) ||
    rotationIndex < 0 ||
    rotationIndex > 16
  ) {
    return null
  }
  return { values: record.values as number[], rotationIndex }
}

export function restoreAvlRotationTypeQuiz(raw: unknown): AvlCourseQuiz | null {
  const recipe = parseAvlRecipe(raw, 'avl-rotation-type-v1')
  if (!recipe) return null
  return makeAvlRotationTypeQuiz(recipe.values, undefined, recipe.rotationIndex)
}

export function restoreAvlNewRootQuiz(raw: unknown): AvlCourseQuiz | null {
  const recipe = parseAvlRecipe(raw, 'avl-new-root-v1')
  if (!recipe) return null
  return makeAvlNewRootQuiz(recipe.values, undefined, recipe.rotationIndex)
}

export function restoreAvlQuiz(id: unknown, raw: unknown): AvlCourseQuiz | null {
  if (id === 'avl-rotation-type-v1') return restoreAvlRotationTypeQuiz(raw)
  if (id === 'avl-new-root-v1') return restoreAvlNewRootQuiz(raw)
  return null
}

const defaultTypeQuiz = makeAvlRotationTypeQuiz(avlDefaultSample)
const defaultNewRootQuiz = makeAvlNewRootQuiz(avlDefaultSample)
const lrTypeQuiz = makeAvlRotationTypeQuiz(avlPresets[1].values)
const lrNewRootQuiz = makeAvlNewRootQuiz(avlPresets[1].values)

if (!defaultTypeQuiz || !defaultNewRootQuiz || !lrTypeQuiz || !lrNewRootQuiz) {
  throw new Error('Default and LR AVL presets must produce valid prediction quizzes.')
}

export const avlQuizzes: readonly AvlCourseQuiz[] = [defaultTypeQuiz, defaultNewRootQuiz]
export const avlLrQuizzes: readonly AvlCourseQuiz[] = [lrTypeQuiz, lrNewRootQuiz]
