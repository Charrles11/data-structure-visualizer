function linkedChange(before, after) {
  const oldNodes = new Map((before.nodes ?? []).map((node) => [node.id, node]))
  const nextNodes = after.nodes ?? []
  const nodes = new Map([...oldNodes, ...nextNodes.map((node) => [node.id, node])])
  const nodeName = (id) => {
    if (id == null) return 'NULL'
    const node = nodes.get(id)
    return node?.head ? '头结点' : String(node?.changeLabel ?? node?.val ?? id)
  }

  const links = []
  for (const node of nextNodes) {
    for (const field of after.doubly ? ['next', 'prior'] : ['next']) {
      const from = oldNodes.get(node.id)?.[field] ?? null
      const to = node[field] ?? null
      if (from !== to) {
        links.push({
          id: node.id,
          field,
          from,
          to,
          detail: `${nodeName(node.id)}.${field}：${nodeName(from)} → ${nodeName(to)}`,
        })
      }
    }
  }

  const oldPointers = new Map(
    (before.pointers ?? []).flatMap(({ label, id }) =>
      label.split(' / ').map((name) => [name, id]),
    ),
  )
  const seen = new Set()
  const pointers = (after.pointers ?? []).flatMap(({ label, id }) =>
    label.split(' / ').flatMap((name) => {
      if (seen.has(name) || !nodes.has(id)) return []
      seen.add(name)
      const from = oldPointers.get(name)
      if (id === from) return []
      const detail = oldPointers.has(name)
        ? `${name}：${nodeName(from)} → ${nodeName(id)}`
        : `${name} 指向 ${nodeName(id)}`
      return [{ label, detail }]
    }),
  )

  if (!links.length && !pointers.length) return null
  return { links, pointers, text: [...links, ...pointers].map(({ detail }) => detail).join('；') }
}

function sortedArrayChange(before, after) {
  if (!before.elementIds || !after.elementIds) return null
  const positions = new Map(before.elementIds.map((id, index) => [id, index]))
  const moves = after.elementIds.flatMap((id, to) => {
    const from = positions.get(id)
    if (id == null || from == null || from === to) return []
    return [{ id, from, to, value: after.arr[to] }]
  })

  if (!moves.length) return null
  const [first, second] = moves
  const swap = moves.length === 2 && first.from === second.to && first.to === second.from
  const label = ({ id, value }) =>
    after.arr.some(
      (v, i) => v === value && after.elementIds[i] != null && after.elementIds[i] !== id,
    )
      ? `${value}（原${String(id).replace(/^e/, '')}）`
      : value
  const text = swap
    ? `交换 A[${first.to}] 与 A[${second.to}]：${label(second)} ↔ ${label(first)}`
    : moves.map(({ value, from, to }) => `${value}：A[${from}] → A[${to}]`).join('；')
  return { moves, text }
}

export function describeFrameChange(before, after) {
  if (!before || !after || before.kind !== after.kind) return null
  if (after.kind === 'tree' && after.rotation) {
    const { from, to, direction } = after.rotation
    const name = (id) => after.nodes.find((n) => n.id === id)?.val
    const transferred = before.nodes.find((n) => n.id === to)?.[
      direction === '左旋' ? 'left' : 'right'
    ]
    const transfer =
      transferred == null ? '' : '，子树 ' + name(transferred) + ' 转接到 ' + name(from)
    const previous = before.nodes.find((n) => n.id === from)
    const current = after.nodes.find((n) => n.id === from)
    const balance = after.avl
      ? ` · ${current.val} 的 BF ${previous.balance} → ${current.balance}`
      : ''
    return {
      before,
      text: direction + ' · 子树根 ' + name(from) + ' → ' + name(to) + transfer + balance,
    }
  }
  if (after.kind === 'linked') return linkedChange(before, after)
  if (after.kind === 'array') return sortedArrayChange(before, after)
  return null
}
