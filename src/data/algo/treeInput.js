// 紧凑层序：仅非空父节点消耗接下来的两个位置。节点值同时是练习与追踪 ID。
export const fullTree = '1,2,3,4,5,6,7'
export const threadTree = '1,2,3,4,5,#,6'
export function parseTree(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 120)
    throw new RangeError('请填写层序序列，最多 120 个字符。')
  const tokens = text.trim().split(/\s*[,，]\s*|\s+/)
  const nodes = []
  const seen = new Set()
  function read(token, level) {
    if (/^(#|null)$/i.test(token)) return null
    if (!/^[1-9]\d?$/.test(token)) throw new RangeError('节点用 1–99 的整数，空位用 #。')
    const id = Number(token)
    if (seen.has(id)) throw new RangeError('节点 ' + id + ' 重复，请使用不同编号。')
    if (level > 4 || nodes.length >= 7) throw new RangeError('最多 7 个节点、4 层。')
    seen.add(id)
    nodes.push({ id, val: id, left: null, right: null, level })
    return id
  }
  const root = read(tokens[0], 1)
  if (root == null) throw new RangeError('根节点不能为空。')
  for (let i = 1; i < tokens.length; i++) {
    const parent = nodes[Math.floor((i - 1) / 2)]
    if (!parent) throw new RangeError('第 ' + (i + 1) + ' 项没有对应的父节点。')
    parent[i % 2 ? 'left' : 'right'] = read(tokens[i], parent.level + 1)
  }
  return { nodes, root }
}
export function serializeTree({ nodes, root }) {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const queue = [root]
  for (let i = 0; i < queue.length; i++) {
    const node = byId.get(queue[i])
    if (node) queue.push(node.left, node.right)
  }
  while (queue.at(-1) === null) queue.pop()
  return queue.map((id) => id ?? '#').join(',')
}
export function treeLesson(initial, build) {
  return {
    canvas: 'binary',
    def: [initial],
    build(values = [initial]) {
      if (!Array.isArray(values) || values.length !== 1) throw new RangeError('需要一棵二叉树')
      return build(parseTree(values[0]))
    },
  }
}
