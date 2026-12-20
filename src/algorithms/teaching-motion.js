// 仅投影已有快照，不改变算法步号、变量或学习记录。
export const motionLessons = new Set(['binary-search'])

export function teachingChange(slug, before, after) {
  if (!before || !after || before.kind !== after.kind) return null
  if (slug === 'binary-search' && (before.low !== after.low || before.high !== after.high)) {
    return { range: { low: before.low, high: before.high } }
  }
  return null
}
