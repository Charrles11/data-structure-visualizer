/** 一个步骤包含该动作完成后的状态。第 0 步是初始状态。 */
export interface AlgorithmStep<State, Action> {
  readonly snapshot: State
  readonly codeAnchors: readonly string[]
  readonly explanation: string
  readonly action: Action
  readonly milestone?: { readonly label: string; readonly group?: string }
  readonly checkpointId?: string
}
