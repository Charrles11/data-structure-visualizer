import { describeFrameChange, pointerChanges } from './frame-change.js'

// 仅投影已有快照，不改变算法步号、变量或学习记录。
export const motionLessons = new Set([
  'binary-search',
  'string-kmp',
  'string-naive',
  'array-store',
  'hash-chain',
  'hash-open',
  'matrix-sparse',
  'dfs',
  'prim',
  'kruskal',
  'graph-link',
  'topological',
  'critical-path',
  'dijkstra',
  'bellman',
  'matrix-symmetric',
  'matrix-triangle',
  'matrix-tridiagonal',
  'stack-array',
  'queue-array',
  'queue-circular',
  'queue-deque',
])

function stackQueueChange(slug, before, after) {
  if (slug === 'stack-array') {
    const prevTop = Number.isInteger(before.stackTop) ? before.stackTop : -1
    const nextTop = Number.isInteger(after.stackTop) ? after.stackTop : -1
    if (nextTop === prevTop + 1 && after.arr?.[nextTop] != null) {
      return {
        enter: { slot: nextTop, from: 'top', value: after.arr[nextTop] },
        badges: prevTop >= 0 ? [{ name: 'top', from: prevTop, to: nextTop }] : [],
        wraps: [],
      }
    }
    if (nextTop === prevTop - 1 && prevTop >= 0 && before.arr?.[prevTop] != null) {
      return {
        leave: { slot: prevTop, to: 'top', value: before.arr[prevTop] },
        badges: nextTop >= 0 ? [{ name: 'top', from: prevTop, to: nextTop }] : [],
        wraps: [],
      }
    }
    return null
  }

  if (slug === 'queue-array') {
    const prevF = before.queueFront
    const nextF = after.queueFront
    const prevR = before.queueRear
    const nextR = after.queueRear
    if (Number.isInteger(prevR) && nextR === prevR + 1 && after.arr?.[prevR] != null) {
      return {
        enter: { slot: prevR, from: 'right', value: after.arr[prevR] },
        badges: [{ name: 'rear', from: prevR, to: nextR }],
        wraps: [],
      }
    }
    if (Number.isInteger(prevF) && nextF === prevF + 1 && before.arr?.[prevF] != null) {
      return {
        leave: { slot: prevF, to: 'left', value: before.arr[prevF] },
        badges: [{ name: 'front', from: prevF, to: nextF }],
        wraps: [],
      }
    }
    return null
  }

  if (slug === 'queue-circular') {
    const n = after.arr?.length ?? 0
    if (n <= 0) return null
    const prevF = before.queueFront
    const nextF = after.queueFront
    const prevR = before.queueRear
    const nextR = after.queueRear
    if (Number.isInteger(prevR) && nextR === (prevR + 1) % n && after.arr?.[prevR] != null) {
      const wrap = prevR === n - 1 && nextR === 0 ? 'forward' : null
      return {
        enter: { slot: prevR, from: 'right', value: after.arr[prevR] },
        badges: [{ name: 'rear', from: prevR, to: nextR, wrap }],
        wraps: wrap ? [{ name: 'rear', from: prevR, to: nextR, dir: wrap }] : [],
      }
    }
    if (Number.isInteger(prevF) && nextF === (prevF + 1) % n && before.arr?.[prevF] != null) {
      const wrap = prevF === n - 1 && nextF === 0 ? 'forward' : null
      return {
        leave: { slot: prevF, to: 'left', value: before.arr[prevF] },
        badges: [{ name: 'front', from: prevF, to: nextF, wrap }],
        wraps: wrap ? [{ name: 'front', from: prevF, to: nextF, dir: wrap }] : [],
      }
    }
    return null
  }

  if (slug === 'queue-deque') {
    const n = after.arr?.length ?? 0
    if (n <= 0) return null
    const prevF = before.queueFront
    const nextF = after.queueFront
    const prevR = before.queueRear
    const nextR = after.queueRear
    const badges = []
    const wraps = []
    if (Number.isInteger(prevF) && Number.isInteger(nextF) && prevF !== nextF) {
      const wrap =
        prevF === n - 1 && nextF === 0
          ? 'forward'
          : prevF === 0 && nextF === n - 1
            ? 'backward'
            : null
      badges.push({ name: 'front', from: prevF, to: nextF, wrap })
      if (wrap) wraps.push({ name: 'front', from: prevF, to: nextF, dir: wrap })
    }
    if (Number.isInteger(prevR) && Number.isInteger(nextR) && prevR !== nextR) {
      const wrap =
        prevR === n - 1 && nextR === 0
          ? 'forward'
          : prevR === 0 && nextR === n - 1
            ? 'backward'
            : null
      badges.push({ name: 'rear', from: prevR, to: nextR, wrap })
      if (wrap) wraps.push({ name: 'rear', from: prevR, to: nextR, dir: wrap })
    }
    let enter = null
    let leave = null
    for (let i = 0; i < n; i++) {
      const oldVal = before.arr?.[i]
      const newVal = after.arr?.[i]
      if (oldVal == null && newVal != null) {
        const fromLeft =
          (i === nextF && nextF !== nextR) ||
          (Number.isInteger(prevF) && nextF === (prevF - 1 + n) % n)
        enter = { slot: i, from: fromLeft ? 'left' : 'right', value: newVal }
        break
      }
      if (oldVal != null && newVal == null) {
        const toLeft = i === prevF
        leave = { slot: i, to: after.exitSide ?? (toLeft ? 'left' : 'right'), value: oldVal }
        break
      }
    }
    if (!enter && !leave && !badges.length) return null
    return { enter, leave, badges, wraps }
  }

  return null
}

export function teachingChange(slug, before, after) {
  if (!before || !after || before.kind !== after.kind) return null
  if (slug === 'binary-search' && (before.low !== after.low || before.high !== after.high)) {
    const pointers = pointerChanges(before, after)
    return pointers
      ? { range: { low: before.low, high: before.high }, pointers }
      : { range: { low: before.low, high: before.high } }
  }
  if (after.kind === 'hash' && after.hi >= 0) {
    const h = after.hi
    const inserted =
      after.mode === 'chain'
        ? before.buckets[h].chain.length < after.buckets[h].chain.length
        : before.slots[h].v === '' && after.slots[h].v !== ''
    return { hash: { inserted } }
  }
  if (slug === 'dfs') {
    if (after.back) return { edge: { from: after.back, to: after.current } }
    if (after.current && after.scanning?.length)
      return { edge: { from: after.current, to: after.scanning[0] } }
  }
  if (slug === 'kruskal' && after.hot) return { edge: { from: after.hot[0], to: after.hot[1] } }
  if (slug === 'graph-link' && after.current && after.scanning?.length)
    return { edge: { from: after.current, to: after.scanning[0] } }
  if (slug === 'topological' || slug === 'critical-path') {
    const e = after.edges.find((e, i) =>
      slug === 'topological'
        ? e.state === 'drop' && before.edges[i]?.state !== 'drop'
        : e.state === 'hot',
    )
    if (e) return { edge: { from: e.u, to: e.v } }
  }
  if (slug === 'prim' && after.visited.length === before.visited.length + 1) {
    const to = after.visited.at(-1)
    const edge = after.edges.find((e) => e.state === 'tree' && (e.u === to || e.v === to))
    if (edge) return { edge: { from: edge.u === to ? edge.v : edge.u, to } }
  }
  if (slug === 'dijkstra' || slug === 'bellman') {
    const edge = after.edges.find((e) => e.state === 'hot')
    if (!edge) return null
    const from = after.directed ? edge.u : after.current
    const to = from === edge.u ? edge.v : edge.u
    const distance = (state) => state.labels.find((label) => label.id === to)?.text
    return { edge: { from, to, updated: distance(before) !== distance(after) } }
  }
  if (motionLessons.has(slug) && after.kind === 'matrix') {
    // 按行序配对，不按值查找。镜像位置可以指向同一槽，带外零没有槽。
    const sources = after.cells.flatMap((row, r) =>
      row.flatMap((cell, c) => (cell.state === 'on' ? [{ r, c, value: cell.v }] : [])),
    )
    const targets = after.linear.flatMap((v, slot) => (v.on ? [{ slot, index: v.i }] : []))
    if (!sources.length || (targets.length !== 1 && targets.length !== sources.length)) return null
    return {
      transfers: sources.map((source, i) => ({
        ...source,
        ...targets[targets.length === 1 ? 0 : i],
        reverse: !!after.reverseMapping,
      })),
    }
  }
  if (slug === 'string-naive' && after.fail)
    return { shift: after.ti - after.pi - (before.ti - before.pi) }
  if (slug === 'string-kmp' && after.fail && before.ti === after.ti && before.pi > after.pi) {
    return { shift: before.pi - after.pi }
  }
  const sq = stackQueueChange(slug, before, after)
  if (sq) {
    const pointers = pointerChanges(before, after)
    return pointers ? { stackQueue: sq, pointers } : { stackQueue: sq }
  }
  if (after.kind === 'array' && !describeFrameChange(before, after)) {
    const pointers = pointerChanges(before, after)
    if (pointers) return { pointers }
  }
  return null
}
