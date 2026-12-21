import { describeFrameChange } from '../../algorithms/frame-change.js'

const limit = 12
function valueField(obj) {
  if (!obj || typeof obj !== 'object' || !Object.hasOwn(obj, 'next')) return
  return ['val', 'data', 'value'].find(
    (k) =>
      Object.hasOwn(obj, k) &&
      (obj[k] === null || ['string', 'number', 'boolean'].includes(typeof obj[k])),
  )
}

// 在解释器复制变量之前记录引用。每次运行独立编号，快照不持有运行中的对象。
export function createListCapture() {
  const ids = new WeakMap()
  let serial = 0
  function idFor(obj) {
    if (!ids.has(obj)) ids.set(obj, ++serial)
    return ids.get(obj)
  }
  return function capture(vars) {
    const roots = Object.entries(vars).filter(
      ([name, v]) => name !== 'this' && !name.startsWith('__') && valueField(v),
    )
    if (!roots.length) return null
    const nodes = new Map()
    const pointers = []
    let truncated = false
    // 先沿头指针展开；其它局部变量可能指向同一节点，或指向尚未入链的新节点。
    roots.sort(([a], [b]) => Number(b === 'head') - Number(a === 'head'))
    for (const [label, root] of roots) {
      let obj = root
      while (valueField(obj) && !nodes.has(obj)) {
        if (nodes.size === limit) {
          truncated = true
          break
        }
        const value = obj[valueField(obj)]
        const full = typeof value === 'string' ? JSON.stringify(value) : String(value)
        const val = full.length > 12 ? full.slice(0, 11) + '…' : full
        const id = idFor(obj)
        nodes.set(obj, { id, val, changeLabel: '#' + id + '(' + val + ')', next: null })
        obj = obj.next
      }
      if (nodes.has(root)) pointers.push({ label, id: idFor(root) })
    }
    for (const [obj, node] of nodes) {
      if (nodes.has(obj.next)) node.next = idFor(obj.next)
      else if (obj.next !== null) {
        // 不把截断处、undefined 和其它无效后继误画成 null。
        node.end = valueField(obj.next) ? '…' : obj.next === undefined ? '?' : '!'
      }
    }
    return { kind: 'linked', nodes: [...nodes.values()], pointers, truncated }
  }
}

export function editorListFrame(current, previous, vars) {
  // 仅延续本轮里实际指向过节点且仍在作用域内的空指针，避免把普通 null 变量画成链表。
  const emptyPointers = [
    ...(previous?.emptyPointers ?? []),
    ...(previous?.pointers ?? []).map((p) => p.label),
  ].filter((name) => Object.hasOwn(vars, name) && vars[name] === null)
  if (!current && !emptyPointers.length) return null
  const list = current ?? { kind: 'linked', nodes: [], pointers: [] }
  const old = previous ?? { kind: 'linked', nodes: [], pointers: [] }
  const before = new Map(old.nodes.map((n) => [n.id, n]))
  const now = new Map(list.nodes.map((n) => [n.id, n]))
  const change = describeFrameChange(old, list) ?? { links: [], pointers: [] }
  const details = []
  function label(node) {
    if (!node) return 'null'
    return node.changeLabel
  }
  function successor(node, map) {
    if (node.end) return { '…': '显示范围外', '?': 'undefined', '!': '非节点' }[node.end]
    return label(map.get(node.next))
  }
  const added = []
  let active = null
  for (const node of list.nodes) {
    const prev = before.get(node.id)
    if (!prev) {
      added.push(node.id)
    } else if (prev.val !== node.val) {
      details.push('#' + node.id + ' 的值 ' + prev.val + ' → ' + node.val)
      active = node.id
    }
    if (prev && (prev.next !== node.next || prev.end !== node.end)) {
      if (!change.links.some((l) => l.id === node.id))
        change.links.push({ id: node.id, field: 'next', from: prev.next, to: node.next })
      details.push(
        '#' + node.id + '.next：' + successor(prev, before) + ' → ' + successor(node, now),
      )
      active = node.id
    }
  }
  const changedPointers = []
  for (const { label: name, id } of list.pointers) {
    const prev = old.pointers.find((p) => p.label === name)
    if (prev?.id === id) continue
    changedPointers.push(name)
    details.push(name + ' → ' + label(now.get(id)))
    active ??= id
  }
  for (const { label: name } of old.pointers) {
    if (Object.hasOwn(vars, name) && vars[name] == null)
      details.push(name + ' → ' + String(vars[name]))
  }

  // 保留旧槽位，在插入节点的后继前预留一格。反转时节点不跳位，只修改箭头。
  const slots = old.nodes.filter((n) => now.has(n.id)).map((n) => n.id)
  for (const node of list.nodes) {
    if (slots.includes(node.id)) continue
    const next = slots.indexOf(node.next)
    slots.splice(next < 0 ? slots.length : next, 0, node.id)
  }
  // 独立的新节点连到原后继时，先给它腾出位置，下一步只需改变前驱的箭头。
  for (const node of list.nodes) {
    if (
      !before.has(node.id) ||
      before.get(node.id).next != null ||
      node.next == null ||
      node.id === node.next
    )
      continue
    if (list.nodes.some((n) => n.next === node.id)) continue
    slots.splice(slots.indexOf(node.id), 1)
    slots.splice(slots.indexOf(node.next), 0, node.id)
  }
  // 被移出链的目标保留一帧作对照；它不再属于当前链表。
  const removed = new Set()
  for (const { from } of change.links) {
    if (from == null || now.has(from) || !before.has(from) || removed.has(from)) continue
    removed.add(from)
    slots.splice(before.get(from).slot, 0, from)
  }
  const nodes = slots.map((id, slot) =>
    removed.has(id)
      ? { ...before.get(id), slot, removed: true, next: null }
      : { ...now.get(id), slot },
  )
  const pointers = []
  for (const node of nodes) {
    const aliases = list.pointers.filter((p) => p.id === node.id).map((p) => p.label)
    if (!aliases.length) continue
    pointers.push({
      id: node.id,
      label: aliases.join(' / '),
      tone: 'cyan',
      changed: aliases.some((a) => changedPointers.includes(a)),
    })
  }
  return {
    state: {
      kind: 'linked',
      editor: true,
      nodes,
      pointers,
      emptyPointers,
      slotCount: nodes.length,
      active,
      added,
    },
    change: { ...change, text: details.join('；') },
    changed: !!(details.length || added.length),
    truncated: list.truncated,
    invalid: nodes.some((n) => n.end === '!'),
    undefinedNext: nodes.some((n) => n.end === '?'),
  }
}
