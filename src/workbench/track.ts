import type { AlgorithmStep } from '../algorithms/step'

interface TrackProjection<Snapshot, Action, State, Vars> {
  readonly anchorLines: Readonly<Partial<Record<string, number>>>
  /** 每次投影返回该步独立的画布状态。 */
  readonly toState: (step: AlgorithmStep<Snapshot, Action>) => State
  readonly toVars: (step: AlgorithmStep<Snapshot, Action>, state: State) => Vars
}

/** 保持轨迹一对一的 0 基步号，给旧工作台补齐帧字段。 */
export function toPlayerFrames<Snapshot, Action, State, Vars>(
  steps: readonly AlgorithmStep<Snapshot, Action>[],
  { anchorLines, toState, toVars }: TrackProjection<Snapshot, Action, State, Vars>,
) {
  return steps.map((step, index) => {
    if (!step.codeAnchors.length) throw new Error(`第 ${index} 步没有代码锚点。`)
    const lines = step.codeAnchors.map((anchor) => {
      const line = anchorLines[anchor]
      if (
        !Object.hasOwn(anchorLines, anchor) ||
        line === undefined ||
        !Number.isSafeInteger(line) ||
        line < 0
      ) {
        throw new Error(`第 ${index} 步的代码锚点 ${anchor} 缺少有效的行号映射。`)
      }
      return line
    })
    const state = toState(step)
    return {
      line: lines[0],
      desc: step.explanation,
      state,
      vars: toVars(step, state),
      step: index,
      anchors: [...step.codeAnchors],
      action: step.action,
      milestone: step.milestone ?? null,
      checkpointId: step.checkpointId ?? null,
    }
  })
}
