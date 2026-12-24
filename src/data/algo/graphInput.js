// 三个字符串构成可恢复的草稿。边的书写次序同时是等权时的稳定次序。
export function graphRules(key) {
  return {
    directed: ['bellman', 'topological', 'critical-path', 'floyd'].includes(key),
    weighted: !['graph-matrix', 'topological'].includes(key),
    source: ['prim', 'dijkstra', 'bellman'].includes(key),
    min: key === 'critical-path' ? 1 : key === 'dijkstra' ? 0 : -99,
    count: key === 'floyd' ? 4 : key === 'critical-path' ? 2 : 1,
  }
}
export function encodeEdges(edges) {
  return edges.map(([a, b, w]) => a + '-' + b + (w == null ? '' : ':' + w)).join(', ')
}
export function graphValues(nodes, edges, start = nodes[0].id) {
  return [nodes.map((n) => n.id).join(','), encodeEdges(edges), start]
}
function fail(message) {
  throw new RangeError(message)
}
export function parseNetwork(key, values, preview = false) {
  const rules = graphRules(key)
  if (
    !Array.isArray(values) ||
    values.length !== 3 ||
    values.some((v) => typeof v !== 'string' || v.length > 300)
  )
    fail('图输入无效，每个字段最多 300 字符。')
  const [vertices, text, source] = values
  const ids = vertices.trim().split(/\s*[,，]\s*|\s+/)
  if (
    ids.length < rules.count ||
    ids.length > 6 ||
    ids.some((id) => !/^([A-Z]|v[1-6])$/.test(id)) ||
    new Set(ids).size !== ids.length
  )
    fail('请填 ' + rules.count + '–6 个不同的顶点，用大写字母或 v1–v6 表示。')
  if (rules.source && !ids.includes(source)) fail('请从已有顶点选择起点。')
  const tokens = text.trim() ? text.trim().split(/\s*[,，;；\n]\s*/) : []
  if (tokens.length > 12) fail('最多 12 条边。')
  const seen = new Set()
  const edges = tokens.map((token, i) => {
    const match = token.match(
      /^([A-Z]|v[1-6])\s*(?:->|→|-)\s*([A-Z]|v[1-6])(?:\s*[:：]\s*(-?\d+))?$/,
    )
    const at = '第 ' + (i + 1) + ' 条边'
    if (!match || rules.weighted !== (match[3] != null))
      fail(at + ' 格式应为 ' + (rules.weighted ? 'A-B:3' : 'A-B') + '。')
    const [, a, b, w] = match
    if (!ids.includes(a) || !ids.includes(b)) fail(at + ' 的端点不在顶点表。')
    if (a === b) fail(at + ' 为自环，本课不接受自环。')
    const pair = rules.directed ? [a, b] : [a, b].sort()
    const id = pair.join('-')
    if (seen.has(id)) fail(at + ' 重复，请直接修改原边。')
    seen.add(id)
    if (!rules.weighted) return [a, b]
    if (+w < rules.min || +w > 99) fail(at + ' 权重须为 ' + rules.min + ' 至 99 的整数。')
    return [a, b, Number(w)]
  })
  const nodes = ids.map((id, i) => {
    const angle = (2 * Math.PI * i) / ids.length
    return {
      id,
      x: ids.length === 1 ? 0.5 : 0.47 - 0.39 * Math.cos(angle),
      y: 0.47 - 0.4 * Math.sin(angle),
    }
  })
  const graph = { nodes, edges, start: rules.source ? source : ids[0] }
  if (key === 'critical-path' && !preview) {
    const remaining = new Set(ids),
      topo = []
    while (remaining.size) {
      const v = ids.find(
        (n) => remaining.has(n) && !edges.some(([u, to]) => to === n && remaining.has(u)),
      )
      if (!v) fail('活动网络存在环，无法计算关键路径。')
      topo.push(v)
      remaining.delete(v)
    }
    if (
      ids.filter((id) => !edges.some(([, to]) => to === id)).length !== 1 ||
      ids.filter((id) => !edges.some(([u]) => u === id)).length !== 1
    )
      fail('活动网络需要唯一源点和唯一汇点。')
    graph.topo = topo
  }
  return graph
}
export function graphLesson(key, code, nodes, edges, generate) {
  const def = graphValues(nodes, edges)
  return {
    code,
    def,
    canvas: 'network',
    build(values = def) {
      const graph = parseNetwork(key, values)
      const original = def.every((v, i) => v === values[i])
      if (original) graph.nodes = nodes
      const frames = generate(graph)
      if (!frames.length || frames.length >= 400) fail('图演示超过帧预算。')
      for (const { state } of frames) {
        if (state.kind === 'matrix') state.graphMatrix = true
        if (!original) state.customGraph = true
      }
      return frames
    },
  }
}
