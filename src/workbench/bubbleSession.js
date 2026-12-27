// 清空学习记录时只需删除本标签页的快照，目录无需加载算法模块。
export const bubblePositionKey = 'tuzhan.bubblePosition.v1'

export function clearBubblePosition() {
  try {
    sessionStorage.removeItem(bubblePositionKey)
  } catch {
    // 存储受限时，读取仍会检查清空记录的标记。
  }
}
