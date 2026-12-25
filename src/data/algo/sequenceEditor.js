import { withIntegerInput } from './_util'

const sortSamples = {
  近有序: [1, 2, 4, 3, 5],
  逆序: [5, 4, 3, 2, 1],
  重复值: [3, 1, 3, 2, 1],
  全相等: [4, 4, 4, 4],
  有序: [1, 2, 3, 4, 5],
}
const sorting = (max, extra = {}, min = 1) => ({ max, min, samples: { ...extra, ...sortSamples } })
const tree = (max, samples, min = 1) => ({ max, min, samples, tree: true })
export const sequenceEditors = {
  'tree-bst': tree(8, { 退化链: [1, 2, 3, 4, 5], 平衡形态: [4, 2, 6, 1, 3, 5, 7] }),
  'tree-huffman': tree(8, { 零权与等权: [0, 0, 2, 2], 等权: [1, 1, 1, 1] }, 2),
  'tree-avl': tree(8, { LL: [30, 20, 10], LR: [30, 10, 20], RL: [10, 30, 20], RR: [10, 20, 30] }),
  'red-black-tree': tree(6, { 重着色: [10, 5, 15, 2], 单旋: [10, 20, 30], 双旋: [30, 10, 20] }),
  'b-tree': tree(8, { 根分裂: [10, 20, 30], 多层分裂: [1, 2, 3, 4, 5, 6, 7] }),
  'insert-sort': sorting(10),
  'binary-insert-sort': sorting(10),
  'shell-sort': sorting(10, { 间隔分组: [8, 7, 6, 5, 4, 3, 2, 1] }),
  'bubble-sort': sorting(10),
  'quick-sort': sorting(8),
  'quick-sort-lomuto': sorting(16, { 重复基准: [3, -2, 3, 0, 3] }, 2),
  'select-sort': sorting(10, { 重复最小值: [4, 1, 3, 1] }),
  'heap-sort': sorting(8, { 下沉: [1, 8, 7, 6, 5, 4, 3, 2] }),
  'merge-sort': sorting(8, { 奇数尾段: [4, 1, 2, 2, 3] }),
  'radix-sort': sorting(8, { 不同位数: [0, 102, 2, 12, 0], 全零: [0, 0, 0] }),
}

// 保持纯数字旧记录可读。额外字段仅用于这两课，随原始序列一起恢复。
export function splitOptions(key, values) {
  const prefix = key === 'tree-bst' ? '查找 ' : key === 'tree-huffman' ? '字符 ' : null
  if (!prefix || typeof values[0] !== 'string' || !values[0].startsWith(prefix))
    return { numbers: values }
  const numbers = values.slice(1)
  const extra = values[0].slice(prefix.length)
  if (key === 'tree-bst') {
    const parsed = withIntegerInput(null, 1).parseInput(extra)
    if (parsed.error) throw new RangeError('查找目标需要一个 32 位整数。')
    return { numbers, target: parsed.values[0] }
  }
  const labels = Array.from(extra)
  if (
    labels.length !== numbers.length ||
    labels.some((c) => !/[\p{L}\p{N}]/u.test(c)) ||
    new Set(labels).size !== numbers.length
  )
    throw new RangeError('每个权值需配一个不重复的字母、汉字或数字，也可全部留空。')
  return { numbers, labels }
}
