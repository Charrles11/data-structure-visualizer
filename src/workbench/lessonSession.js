// 普通课程仅在当前标签页内恢复。引导课、冒泡和练习有独立的状态协议。
const key = (slug) => 'tuzhan.lesson.v1.' + slug

export function forgetLesson(slug) {
  try {
    sessionStorage.removeItem(key(slug))
  } catch {
    // 存储被禁用时仅使用内存。
  }
}

export function saveLesson(slug, position, reset) {
  if (!position) return
  try {
    sessionStorage.setItem(key(slug), JSON.stringify({ reset, position }))
  } catch {
    forgetLesson(slug)
  }
}

export function loadLesson(slug, reset) {
  try {
    const raw = sessionStorage.getItem(key(slug))
    if (!raw) return null
    const saved = raw.length <= 16384 && JSON.parse(raw)
    const p = saved?.position
    if (
      saved?.reset === reset &&
      p &&
      Number.isSafeInteger(p.cursor) &&
      p.cursor >= 0 &&
      Array.isArray(p.values) &&
      p.values.length <= 256 &&
      // 每门课在重建轨迹时检查自身取值范围（含基数排序的安全整数）。
      p.values.every(
        (v) => (typeof v === 'string' && v.length <= 4096) || Number.isSafeInteger(v),
      ) &&
      Array.isArray(p.choices) &&
      p.choices.every((v) => v == null || typeof v === 'string') &&
      ['pre', 'in', 'post', 'level'].includes(p.traversal) &&
      typeof p.detailed === 'boolean' &&
      ['c', 'cpp'].includes(p.language) &&
      ['canvas', 'code'].includes(p.pane) &&
      Number.isFinite(p.share) &&
      p.share >= 35 &&
      p.share <= 65
    )
      return p
  } catch {
    // 旧版或损坏的记录不应阻止进入课程。
  }
  forgetLesson(slug)
  return null
}
