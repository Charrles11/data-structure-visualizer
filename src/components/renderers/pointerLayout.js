// 尺寸以画布的实际 CSS 像素计算。放大时由整个 SVG 缩放，指针与下标始终同轴。
export function pointerLayout(viewport, { n, digits, bars, rows, lomuto, duplicates }) {
  const small = viewport.height < 225
  const compact = viewport.height < 150
  const pad = small ? 7 : 20
  // pivot 的五个字符比常规指针更宽。放不下长数组时只横向滚动画布。
  const minSlot = Math.max(lomuto ? 40 : 25, digits * 9 + 7)
  // 只限定数据本身所需的最小宽度。旋转屏幕时不拿旧视口宽度阻止 SVG 收缩。
  const minWidth = n * minSlot + 2 * pad
  const width = Math.max(viewport.width, minWidth)
  const height = Math.max(viewport.height, 108)
  const slot = Math.min(108, (width - 2 * pad) / n)
  const startX = (width - slot * n) / 2
  const detail = slot < 30 ? 10.5 : compact ? 11 : small ? 12 : 14
  const font = Math.max(12, Math.min(small ? 15 : 20, Math.floor((slot - 7) / (digits * 0.65))))
  const rowStep = Math.ceil(detail * 1.32)
  const tail = (small ? 48 : 60) + (rows - 1) * rowStep
  const boxW = bars ? slot * 0.72 : slot - Math.min(10, slot * 0.14)
  const boxH = Math.min(small ? 34 : 58, Math.max(24, slot * 0.84))
  const baseY = bars ? height - tail : Math.min(height * 0.47, height - tail - boxH / 2)
  const axis = bars ? baseY : baseY + boxH / 2
  const indexY = axis + (small ? 13 : 19)
  const pointerY = indexY + (small ? 11 : 14)
  const noteY = small ? 15 : 28
  const header = noteY + (lomuto ? 3 : small ? 20 : 32)
  const labelSpace = font + (small ? 7 : 12) + (duplicates ? rowStep : 0)
  const limit = Math.max(8, baseY - header - labelSpace)
  return {
    n,
    minWidth,
    width,
    height,
    slot,
    startX,
    baseY,
    boxW,
    boxH,
    detail,
    font,
    rowStep,
    limit,
    indexY,
    pointerY,
    noteY,
    header,
    small,
  }
}
