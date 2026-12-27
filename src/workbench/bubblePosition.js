import { buildSteps, demoMeta } from '@/data/algo'
import { bubblePositionKey, clearBubblePosition } from './bubbleSession.js'

// 历史条目和本标签页快照共用校验。按原输入重建轨迹，越界不跳到末帧。
export function readBubblePosition(snapshot, reset) {
  const back = snapshot?.position
  if (snapshot?.reset !== reset || !Number.isSafeInteger(back?.cursor) || back.cursor < 0)
    return null
  if (!Array.isArray(back.values) || !back.values.every(Number.isSafeInteger)) return null
  const { values } = demoMeta('bubble-sort').parseInput(back.values.join(','))
  if (!values || (back.detailed !== undefined && typeof back.detailed !== 'boolean')) return null
  const detailed = back.detailed === true
  if (back.cursor >= buildSteps('bubble-sort', values, detailed).frames.length) return null
  return {
    cursor: back.cursor,
    values,
    detailed,
    language: back.language === 'cpp' ? 'cpp' : 'c',
    pane: back.pane === 'code' ? 'code' : 'canvas',
    share: Number.isFinite(back.share) && back.share >= 35 && back.share <= 65 ? back.share : 62,
  }
}

export function loadBubblePosition(reset) {
  try {
    const raw = sessionStorage.getItem(bubblePositionKey)
    if (raw === null) return null
    const position = raw.length <= 2048 && readBubblePosition(JSON.parse(raw), reset)
    if (position) return position
  } catch {
    // 损坏或禁止访问时继续使用默认示例。
  }
  clearBubblePosition()
  return null
}

export function saveBubblePosition(position, reset) {
  if (!position) return
  const { values, cursor, detailed, language, pane, share } = position
  try {
    sessionStorage.setItem(
      bubblePositionKey,
      JSON.stringify({ reset, position: { values, cursor, detailed, language, pane, share } }),
    )
  } catch {
    // 新数据写入失败也不能恢复成上一组输入。
    clearBubblePosition()
  }
}
