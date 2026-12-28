import { describeFrameChange } from '../algorithms/frame-change.js'

export function nextMatch(frames, cursor, predicate) {
  for (let i = 1; i <= frames.length; i++) {
    const index = (cursor + i) % frames.length
    if (predicate(frames[index])) return index
  }
  return -1
}

export function variableChanges(frames, index, from = index - 1) {
  const previous = new Map((frames[from]?.vars ?? []).map((v) => [v.k, v.v]))
  return (frames[index]?.vars ?? []).map(({ k, v }) => ({
    k,
    v,
    before: previous.get(k),
    changed: previous.has(k) && !Object.is(v, previous.get(k)),
  }))
}

// Values are snapshots. A change is observable, but the assigning statement may be absent.
export function lastChange(frames, index, key) {
  for (let i = index; i > 0; i--) {
    const current = frames[i]?.vars?.find((v) => v.k === key)
    const previous = frames[i - 1]?.vars?.find((v) => v.k === key)
    if (!current || !previous) return -1
    if (!Object.is(current.v, previous.v)) return i
  }
  return -1
}

export function framePreview(frames, index) {
  const frame = frames[index]
  if (!frame) return ''
  const change = describeFrameChange(frames[index - 1]?.state, frame.state)
  const vars = variableChanges(frames, index)
    .filter((v) => v.changed)
    .slice(0, 2)
    .map((v) => v.k + ' ' + v.before + ' → ' + v.v)
  return [change?.text || frame.desc || frame.state?.note, ...vars].filter(Boolean).join(' · ')
}

// 暂存时数组槽位会空出；归并复制、基数分配时原槽仍在，只标记本次写入。
export function temporaryLocation(state, id) {
  if (id == null || !state) return ''
  if (state.held?.id === id) return '暂存中'
  if (state.bucketWrite?.id === id) return '放入 ' + state.bucketWrite.digit + ' 号桶'
  if (state.buffer?.[state.bufferSlot]?.origin === id) return '暂存到 B[' + state.bufferSlot + ']'
  return ''
}

export function objectEvents(frames, target) {
  const result = []
  let last
  for (const [index, { state: s }] of frames.entries()) {
    if (!s) continue
    let signature
    if (target.array) {
      // 暂存期间不在数组槽中。保留暂存、每次移位和停止判断，按身份区分等值元素。
      if (temporaryLocation(s, target.id)) {
        result.push(index)
        last = undefined
        continue
      }
      const slot = s.elementIds?.indexOf(target.id) ?? target.index
      if (slot < 0 || !s.arr || slot >= s.arr.length) {
        last = undefined
        continue
      }
      signature = JSON.stringify([
        slot,
        s.arr[slot],
        s.sorted?.includes(slot),
        s.compare?.includes(slot),
      ])
    } else {
      const n = s.nodes?.find((node) => node.id === target.id)
      if (!n) {
        last = undefined
        continue
      }
      if (s.kind === 'graph') {
        // 只记录与该点相关的操作。上一条边熄灭不代表本点又被处理。
        const incident = s.edges?.filter((e) => e.u === n.id || e.v === n.id) ?? []
        const state = JSON.stringify([
          n.val,
          n.tone,
          n.label,
          s.labels?.find((l) => l.id === n.id)?.text,
          s.visited?.includes(n.id),
          incident.map((e) => [e.inTree, e.state === 'done']),
        ])
        if (
          state !== last ||
          s.current === n.id ||
          s.active === n.id ||
          s.scanning?.includes(n.id) ||
          incident.some((e) => e.state === 'hot')
        )
          result.push(index)
        last = state
        continue
      }
      signature = JSON.stringify([
        n.val,
        n.next,
        n.prior,
        n.left,
        n.right,
        n.keys,
        n.kids,
        n.tone,
        s.current === n.id,
        s.active === n.id,
        s.visited?.includes(n.id),
        s.scanning?.includes(n.id),
        s.pointers?.filter((p) => p.id === n.id).map((p) => p.label),
        s.edges
          ?.filter((e) => e.u === n.id || e.v === n.id)
          .map((e) => [e.u, e.v, e.state, e.inTree]),
      ])
    }
    if (signature !== last) result.push(index)
    last = signature
  }
  return result
}
