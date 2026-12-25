import { demoMeta } from '@/data/algo'

// 仅还原当前历史条目的普通冒泡演示。复用课程解析器，不扩大教学输入范围。
export function readBubblePosition(snapshot, reset) {
  const back = snapshot?.position
  if (snapshot?.reset !== reset || !Number.isSafeInteger(back?.cursor) || back.cursor < 0)
    return null
  if (!Array.isArray(back.values) || !back.values.every(Number.isSafeInteger)) return null
  const { values } = demoMeta('bubble-sort').parseInput(back.values.join(','))
  if (!values) return null
  return {
    cursor: back.cursor,
    values,
    detailed: back.detailed === true,
    language: back.language === 'cpp' ? 'cpp' : 'c',
    pane: back.pane === 'code' ? 'code' : 'canvas',
    share: Number.isFinite(back.share) && back.share >= 35 && back.share <= 65 ? back.share : 55,
  }
}
