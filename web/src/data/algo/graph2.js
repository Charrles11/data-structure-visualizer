/**
 * 图结构 · 后 6 个：Prim / Kruskal / Dijkstra / Floyd / BellmanFord / 关键路径
 */
import { recorder } from './_util'

const NODES = [
  { id: 'A', x: 0.08, y: 0.3 },
  { id: 'B', x: 0.32, y: 0.08 },
  { id: 'C', x: 0.32, y: 0.7 },
  { id: 'D', x: 0.6, y: 0.24 },
  { id: 'E', x: 0.6, y: 0.76 },
  { id: 'F', x: 0.88, y: 0.5 },
]

const EDGES = [
  ['A', 'B', 6], ['A', 'C', 1], ['A', 'D', 5],
  ['B', 'C', 5], ['B', 'E', 3], ['C', 'D', 5],
  ['C', 'E', 6], ['C', 'F', 4], ['D', 'F', 2],
  ['E', 'F', 6],
]

const mkG = (note, extra = {}) => ({
  kind: 'graph',
  nodes: NODES.map((n) => ({ ...n })),
  edges: EDGES.map(([u, v, w]) => ({ u, v, w, state: '' })),
  note,
  ...extra,
})

/* ==================== Prim ==================== */
const primCode = [
  '// Prim：从一点出发，每次并入最近的顶点',
  'void Prim(MGraph G, int u) {',
  '    int lowcost[MaxVertexNum], closest[MaxVertexNum];',
  '    for (int i = 0; i < G.vexnum; i++) {',
  '        lowcost[i] = G.edge[u][i];   // 初始：到起点的边权',
  '        closest[i] = u;',
  '    }',
  '    lowcost[u] = 0;                  // 起点并入集合 U',
  '    for (int i = 1; i < G.vexnum; i++) {',
  '        int k = MinCost(lowcost);    // 选 U 到 V-U 的最小边',
  '        lowcost[k] = 0;              // k 并入 U',
  '        for (int j = 0; j < G.vexnum; j++)',
  '            if (lowcost[j] && G.edge[k][j] < lowcost[j]) {',
  '                lowcost[j] = G.edge[k][j];  // 用 k 的边更新',
  '                closest[j] = k;',
  '            }',
  '    }',
  '}',
]

function buildPrim() {
  const r = recorder()
  const inTree = new Set(['A'])
  const treeEdges = []
  let total = 0

  const st = (note, extra = {}) => ({
    kind: 'graph',
    nodes: NODES.map((n) => ({ ...n })),
    edges: EDGES.map(([u, v, w]) => ({
      u, v, w,
      state: treeEdges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))
        ? 'tree'
        : extra.cand && extra.cand.some(([a, b]) => (a === u && b === v) || (a === v && b === u))
          ? 'hot'
          : '',
    })),
    visited: Array.from(inTree),
    note,
    ...extra,
  })

  r.add(1, '从 A 出发。Prim 的思路：已选集合 U 里的点看成一个整体，每次挑一条「U 内到 U 外」最短的边，把外面的点拉进来。', st('U = {A}'), [
    { k: 'U', v: 'A' },
    { k: '总权值', v: '0' },
  ])

  let guard = 0
  while (inTree.size < NODES.length && guard++ < 10) {
    const cand = EDGES.filter(([u, v]) => inTree.has(u) !== inTree.has(v))
    if (!cand.length) break
    const best = cand.reduce((a, b) => (a[2] <= b[2] ? a : b))
    const [u, v, w] = best
    const out = inTree.has(u) ? v : u

    r.add(9, `候选边里最短的是 ${u}—${v}，权值 ${w}。把 ${out} 拉进 U。`, st(
      `选边 ${u}—${v}（${w}）`,
      { cand: cand.map(([a, b]) => [a, b]) }
    ), [{ k: '候选边', v: String(cand.length) }, { k: '最小权', v: String(w) }])

    inTree.add(out)
    treeEdges.push([u, v])
    total += w
    r.add(10, `${out} 并入 U。现在 U = {${Array.from(inTree).join(',')}}，已选 ${treeEdges.length} 条边，总权值 ${total}。`, st(
      `U = {${Array.from(inTree).join(',')}}，累计 ${total}`
    ), [{ k: 'U 大小', v: String(inTree.size) }, { k: '总权值', v: String(total) }])
  }

  r.add(1, `全部顶点并入，最小生成树有 ${treeEdges.length} 条边、总权值 ${total}。Prim 适合稠密图：它每次都要扫一遍所有候选边。`, st(
    `MST 总权值 = ${total}`
  ), [{ k: '总权值', v: String(total) }, { k: '边数', v: String(treeEdges.length) }])

  return r.frames
}

/* ==================== Kruskal ==================== */
const kruskalCode = [
  '// Kruskal：按边权从小到大加边，并查集判环',
  'void Kruskal(Edge edges[], int n, int e) {',
  '    Sort(edges, e);                     // ① 边按权值排序',
  '    InitUFSet(n);                       // ② 每个顶点各自一个集合',
  '    int count = 0;',
  '    for (int i = 0; i < e; i++) {',
  '        int u = edges[i].u, v = edges[i].v;',
  '        int ru = Find(u), rv = Find(v);',
  '        if (ru != rv) {                 // ③ 不在同一集合，不会成环',
  '            Union(ru, rv);',
  '            printf("选边 %d-%d\\n", u, v);',
  '            if (++count == n - 1) break;',
  '        }                               // 同一集合说明会成环，丢掉',
  '    }',
  '}',
]

function buildKruskal() {
  const r = recorder()
  const sorted = [...EDGES].sort((a, b) => a[2] - b[2])
  const parent = {}
  NODES.forEach((n) => (parent[n.id] = n.id))
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])))
  const chosen = []
  const dropped = []
  let total = 0

  const st = (note, extra = {}) => ({
    kind: 'graph',
    nodes: NODES.map((n) => ({ ...n })),
    edges: EDGES.map(([u, v, w]) => {
      const isChosen = chosen.some(([a, b]) => (a === u && b === v) || (a === v && b === u))
      const isDrop = dropped.some(([a, b]) => (a === u && b === v) || (a === v && b === u))
      return { u, v, w, state: isChosen ? 'tree' : isDrop ? 'drop' : extra.hot && extra.hot[0] === u && extra.hot[1] === v ? 'hot' : '' }
    }),
    note,
    ...extra,
  })

  r.add(2, `先把 ${EDGES.length} 条边按权值排好：${sorted.map(([, , w]) => w).join(' ≤ ')}。Kruskal 不关心顶点在不在树里，只关心「这条边会不会成环」。`, st(
    '边已按权值排序'
  ), [{ k: '边数', v: String(EDGES.length) }, { k: '目标', v: 'n−1 = 5 条' }])

  for (const [u, v, w] of sorted) {
    if (chosen.length >= NODES.length - 1) break
    const ru = find(u)
    const rv = find(v)
    if (ru !== rv) {
      parent[ru] = rv
      chosen.push([u, v])
      total += w
      r.add(10, `边 ${u}—${v}（${w}）：两端不在同一集合，加上它不会成环，选入。累计 ${total}。`, st(
        `选 ${u}—${v}（${w}）`,
        { hot: [u, v] }
      ), [{ k: '已选', v: String(chosen.length) }, { k: '总权', v: String(total) }])
    } else {
      dropped.push([u, v])
      r.add(13, `边 ${u}—${v}（${w}）：两端已经在同一集合里了，加上它会成环，丢掉。`, st(
        `丢 ${u}—${v}（${w}）：会成环`,
        { hot: [u, v] }
      ), [{ k: '丢弃', v: String(dropped.length) }])
    }
  }

  r.add(14, `选够 5 条就停，总权值 ${total}。Kruskal 适合稀疏图：边少，排序代价小；边多的话排序就成了瓶颈。`, st(
    `MST 总权值 = ${total}`
  ), [{ k: '总权值', v: String(total) }, { k: '丢掉', v: String(dropped.length) }])

  return r.frames
}

/* ==================== Dijkstra ==================== */
const dijCode = [
  '// Dijkstra：每次确定一个最近的顶点，再松弛它的邻居',
  'void Dijkstra(MGraph G, int v0) {',
  '    for (int i = 0; i < G.vexnum; i++) {',
  '        dist[i] = G.edge[v0][i];       // 初始：直达距离',
  '        path[i] = (dist[i] < INF) ? v0 : -1;',
  '        final[i] = 0;',
  '    }',
  '    dist[v0] = 0; final[v0] = 1;',
  '    for (int i = 1; i < G.vexnum; i++) {',
  '        int u = MinDist(dist, final);  // 未确定的里最近的',
  '        final[u] = 1;                  // 它的最短距离定死了',
  '        for (int j = 0; j < G.vexnum; j++)',
  '            if (!final[j] && dist[u] + G.edge[u][j] < dist[j])',
  '                dist[j] = dist[u] + G.edge[u][j];  // 松弛',
  '    }',
  '}',
]

function buildDijkstra() {
  const r = recorder()
  const vs = NODES.map((n) => n.id)
  const INF = 999
  const w = {}
  vs.forEach((a) => {
    w[a] = {}
    vs.forEach((b) => (w[a][b] = a === b ? 0 : INF))
  })
  EDGES.forEach(([u, v, ww]) => {
    w[u][v] = ww
    w[v][u] = ww
  })

  const dist = {}
  const final = {}
  vs.forEach((v) => {
    dist[v] = v === 'A' ? 0 : w.A[v]
    final[v] = v === 'A'
  })

  const st = (note, extra = {}) => ({
    kind: 'graph',
    nodes: NODES.map((n) => ({ ...n })),
    edges: EDGES.map(([u, v, ww]) => ({
      u, v, w: ww,
      state: (final[u] && final[v]) || extra.hotEdge === `${u}-${v}` ? (extra.hotEdge === `${u}-${v}` ? 'hot' : 'tree') : '',
    })),
    visited: vs.filter((v) => final[v]),
    labels: vs.map((v) => ({ id: v, text: dist[v] >= INF ? '∞' : String(dist[v]), tone: final[v] ? 'gold' : 'cyan' })),
    note,
    ...extra,
  })

  r.add(2, '从 A 出发求单源最短路。dist 数组初始装的是「直达距离」：到 B 是 6，到 C 是 1，到 D 是 5，其余走不到记 ∞。', st(
    'dist 初始 = 直达距离'
  ), [{ k: 'dist', v: vs.map((v) => `${v}:${dist[v] >= INF ? '∞' : dist[v]}`).join(' ') }])

  let guard = 0
  while (guard++ < 8) {
    const rest = vs.filter((v) => !final[v])
    if (!rest.length) break
    const u = rest.reduce((a, b) => (dist[a] <= dist[b] ? a : b))
    final[u] = true
    r.add(9, `未确定的顶点里 ${u} 的 dist 最小（${dist[u]}），所以 ${u} 的最短距离可以定下来了——这是 Dijkstra 的核心保证：边权非负时，绕远路不可能更短。`, st(
      `${u} 的最短路确定 = ${dist[u]}`,
      { current: u }
    ), [{ k: '确定', v: u }, { k: 'dist', v: String(dist[u]) }])

    const nbrs = vs.filter((v) => !final[v] && w[u][v] < INF)
    nbrs.forEach((v) => {
      const nd = dist[u] + w[u][v]
      if (nd < dist[v]) {
        const old = dist[v]
        dist[v] = nd
        r.add(12, `松弛：${u}→${v} 的边 ${w[u][v]}，${dist[u]}+${w[u][v]} = ${nd}，比原来的 ${old >= INF ? '∞' : old} 更小，更新 dist[${v}] = ${nd}。`, st(
          `松弛 ${u}→${v}：${old >= INF ? '∞' : old} → ${nd}`,
          { current: u, hotEdge: `${u}-${v}` }
        ), [{ k: 'dist[v]', v: `${old >= INF ? '∞' : old} → ${nd}` }])
      } else {
        r.add(12, `检查 ${u}→${v}：${dist[u]}+${w[u][v]} = ${nd}，不比现有的 ${dist[v]} 更好，不动。`, st(
          `不更新 ${u}→${v}`,
          { current: u }
        ), [{ k: '比较', v: `${nd} ≥ ${dist[v]}` }])
      }
    })
  }

  r.add(2, `全部确定。最终 dist：${vs.map((v) => `${v}=${dist[v]}`).join('，')}。注意 Dijkstra 有个前提：不能有负权边，否则「已确定」的结论会被推翻。`, st(
    '单源最短路完成'
  ), vs.map((v) => ({ k: `dist[${v}]`, v: String(dist[v]) })))

  return r.frames
}

/* ==================== Floyd ==================== */
const floydCode = [
  '// Floyd：三重循环，枚举中转点 k',
  'void Floyd(int A[][n]) {',
  '    for (int k = 0; k < n; k++)              // 中转点在最外层',
  '        for (int i = 0; i < n; i++)',
  '            for (int j = 0; j < n; j++)',
  '                if (A[i][k] + A[k][j] < A[i][j])',
  '                    A[i][j] = A[i][k] + A[k][j];  // 经过 k 更短',
  '}',
]

function buildFloyd() {
  const r = recorder()
  const vs = ['A', 'B', 'C', 'D']
  const INF = 999
  const w = {}
  const E4 = [['A', 'B', 2], ['A', 'C', 6], ['B', 'C', 3], ['B', 'D', 8], ['C', 'D', 2]]
  vs.forEach((a) => {
    w[a] = {}
    vs.forEach((b) => (w[a][b] = a === b ? 0 : INF))
  })
  E4.forEach(([u, v, ww]) => {
    w[u][v] = ww
    w[v][u] = ww
  })

  const A = vs.map((a) => vs.map((b) => w[a][b]))

  const st = (note, hi = null) => ({
    kind: 'matrix',
    rows: vs.length,
    cols: vs.length,
    cells: A.map((row, i) =>
      row.map((v, j) => ({
        v: v >= INF ? '∞' : v,
        state: hi && ((hi[0] === i && hi[1] === j) || (hi[0] === i && hi[1] === j)) ? 'on' : hi && (i === hi[0] || j === hi[1] || i === hi[2] || j === hi[2]) ? 'hi' : '',
      }))
    ),
    rowLabels: vs,
    colLabels: vs,
    note,
  })

  r.add(2, '4 个顶点的图，初始距离矩阵：自己到自己 0，有直连边填权值，没有填 ∞。Floyd 要求的是「所有点对」的最短路径。', st(
    '初始距离矩阵'
  ), [{ k: '顶点数', v: '4' }, { k: '复杂度', v: 'O(n³)' }])

  for (let k = 0; k < vs.length; k += 1) {
    r.add(2, `第 ${k + 1} 轮：允许经过顶点 ${vs[k]} 中转。检查每一对 (i, j)，看 A[i][${vs[k]}] + A[${vs[k]}][j] 是否比 A[i][j] 更小。`, st(
      `中转点 k = ${vs[k]}`,
      [k, k, k]
    ), [{ k: 'k', v: vs[k] }])

    for (let i = 0; i < vs.length; i += 1) {
      for (let j = 0; j < vs.length; j += 1) {
        if (i === j) continue
        const via = A[i][k] + A[k][j]
        if (via < A[i][j]) {
          const old = A[i][j]
          A[i][j] = via
          r.add(6, `A[${vs[i]}][${vs[j]}]：走 ${vs[i]}→${vs[k]}→${vs[j]} = ${A[i][k]}+${A[k][j]} = ${via}，比原来的 ${old >= INF ? '∞' : old} 短，更新。`, st(
            `经 ${vs[k]} 更短：${old >= INF ? '∞' : old} → ${via}`,
            [i, j, k]
          ), [{ k: '更新', v: `${vs[i]}→${vs[j]}` }, { k: '新值', v: String(via) }])
        }
      }
    }
  }

  r.add(2, '三重循环跑完，矩阵里每个格子都是对应两点的最短距离。Floyd 的代码只有四行，但能处理负权边（只要没负环）——代价是 O(n³)。', st(
    '所有点对最短路完成'
  ), [{ k: 'A→D', v: String(A[0][3]) }, { k: 'B→D', v: String(A[1][3]) }])

  return r.frames
}

/* ==================== BellmanFord ==================== */
const bellCode = [
  '// BellmanFord：对所有边做 n-1 轮松弛',
  'bool BellmanFord(int v0) {',
  '    for (int i = 0; i < n; i++) dist[i] = INF;',
  '    dist[v0] = 0;',
  '    for (int round = 1; round < n; round++) {     // n-1 轮',
  '        for (int k = 0; k < e; k++) {',
  '            int u = edges[k].u, v = edges[k].v;',
  '            if (dist[u] + edges[k].w < dist[v])',
  '                dist[v] = dist[u] + edges[k].w;   // 松弛',
  '        }',
  '    }',
  '    for (int k = 0; k < e; k++)                   // 第 n 轮还能松弛',
  '        if (dist[edges[k].u] + edges[k].w < dist[edges[k].v])',
  '            return false;                         // 说明有负环',
  '    return true;',
  '}',
]

function buildBellman() {
  const r = recorder()
  const vs = ['A', 'B', 'C', 'D', 'E']
  const INF = 999
  const E = [['A', 'B', 4], ['A', 'C', 2], ['B', 'C', -3], ['C', 'D', 2], ['D', 'E', 3], ['B', 'E', 6]]
  const dist = {}
  vs.forEach((v) => (dist[v] = v === 'A' ? 0 : INF))

  const st = (note, hiArc = null) => ({
    kind: 'graph',
    directed: true,
    nodes: [
      { id: 'A', x: 0.08, y: 0.5 },
      { id: 'B', x: 0.3, y: 0.2 },
      { id: 'C', x: 0.3, y: 0.8 },
      { id: 'D', x: 0.62, y: 0.6 },
      { id: 'E', x: 0.88, y: 0.35 },
    ],
    edges: E.map(([u, v, w]) => ({ u, v, w, state: hiArc === `${u}-${v}` ? 'hot' : '' })),
    labels: vs.map((v) => ({ id: v, text: dist[v] >= INF ? '∞' : String(dist[v]), tone: 'cyan' })),
    note,
  })

  r.add(3, `有向图，注意 ${'B→C'} 的权值是 −3。有负权边时 Dijkstra 会算错，所以要用 BellmanFord：不管顺序，所有边反复松弛 n−1 轮。`, st(
    `dist 初始：A=0，其余 ∞`
  ), [{ k: '轮数', v: 'n−1 = 4' }, { k: '负权边', v: 'B→C = -3' }])

  for (let round = 1; round < vs.length; round += 1) {
    let changed = false
    E.forEach(([u, v, w]) => {
      if (dist[u] >= INF) return
      const nd = dist[u] + w
      if (nd < dist[v]) {
        const old = dist[v]
        dist[v] = nd
        changed = true
        r.add(8, `第 ${round} 轮：边 ${u}→${v}，dist[${u}]+${w} = ${nd} < ${old >= INF ? '∞' : old}，更新 dist[${v}] = ${nd}。`, st(
          `第 ${round} 轮：${u}→${v} 松弛成功`,
          `${u}-${v}`
        ), [{ k: '轮', v: String(round) }, { k: `dist[${v}]`, v: String(nd) }])
      }
    })
    if (!changed) {
      r.add(5, `第 ${round} 轮没有任何更新，说明已经收敛，可以提前结束——这是 BellmanFord 唯一的优化点。`, st(
        `第 ${round} 轮无更新，收敛`
      ), [{ k: '结束轮次', v: String(round) }])
      break
    }
  }

  r.add(12, `最终 dist：${vs.map((v) => `${v}=${dist[v] >= INF ? '∞' : dist[v]}`).join('，')}。检查负环的方法：再跑第 n 轮，如果还能松弛，就说明存在负环，最短路径根本不存在。`, st(
    'BellmanFord 完成'
  ), vs.map((v) => ({ k: `d[${v}]`, v: dist[v] >= INF ? '∞' : String(dist[v]) })))

  return r.frames
}

/* ==================== 关键路径 ==================== */
const critCode = [
  '// 关键路径：在 AOE 网上算 ve / vl',
  '// ① 拓扑序求最早开始 ve',
  'for (每个顶点 v 按拓扑序) {',
  '    for (v 的每条出边 <v, w>) {',
  '        if (ve[v] + weight < ve[w]) continue;',
  '        ve[w] = ve[v] + weight;          // 取所有前驱的最大值',
  '    }',
  '}',
  '// ② 逆拓扑序求最迟开始 vl',
  'for (每个顶点 v 按逆拓扑序) {',
  '    for (v 的每条出边 <v, w>)',
  '        vl[v] = min(vl[v], vl[w] - weight);',
  '}',
  '// ③ 时间余量 d = vl - ve，d == 0 的活动就是关键活动',
]

function buildCritical() {
  const r = recorder()
  const nodes = [
    { id: 'v1', x: 0.06, y: 0.5 },
    { id: 'v2', x: 0.28, y: 0.2 },
    { id: 'v3', x: 0.28, y: 0.8 },
    { id: 'v4', x: 0.54, y: 0.2 },
    { id: 'v5', x: 0.54, y: 0.8 },
    { id: 'v6', x: 0.8, y: 0.5 },
  ]
  const arcs = [
    ['v1', 'v2', 3], ['v1', 'v3', 2], ['v2', 'v4', 2],
    ['v2', 'v5', 3], ['v3', 'v5', 4], ['v4', 'v6', 3], ['v5', 'v6', 2],
  ]

  const ve = { v1: 0, v2: 0, v3: 0, v4: 0, v5: 0, v6: 0 }
  const vl = { v1: 0, v2: 0, v3: 0, v4: 0, v5: 0, v6: 0 }

  const st = (note, extra = {}) => ({
    kind: 'graph',
    directed: true,
    nodes: nodes.map((n) => ({ ...n })),
    edges: arcs.map(([u, v, w]) => ({
      u, v, w,
      state: extra.crit && extra.crit.some(([a, b]) => a === u && b === v) ? 'hot' : '',
    })),
    labels: nodes.map((n) => ({
      id: n.id,
      text: extra.phase === 've' ? `ve${ve[n.id]}` : extra.phase === 'vl' ? `vl${vl[n.id]}` : `${ve[n.id]}/${vl[n.id]}`,
      tone: 'cyan',
    })),
    note,
  })

  r.add(1, 'AOE 网：顶点是事件，有向边是活动，边权是持续时间。关键路径就是「总工期最长的那条路」，它决定了整个工程最早什么时候完工。', st(
    'AOE 网：7 个活动，6 个事件'
  ), [{ k: '事件', v: '6' }, { k: '活动', v: '7' }])

  // 正向求 ve
  const topo = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6']
  topo.forEach((v) => {
    r.add(6, `按拓扑序处理 ${v}：ve(${v}) = 所有前驱「ve + 边权」的最大值 = ${ve[v]}。为什么取最大？因为要等所有前置活动都干完。`, st(
      `正向：ve(${v}) = ${ve[v]}`,
      { phase: 've' }
    ), [{ k: 've', v: `${v}=${ve[v]}` }])
    arcs.filter(([a]) => a === v).forEach(([a, b, w]) => {
      ve[b] = Math.max(ve[b], ve[a] + w)
    })
  })

  const total = ve.v6
  r.add(6, `终点 v6 的 ve = ${total}，这就是整个工程的最短工期——不管怎么排，都不可能比 ${total} 更快。`, st(
    `工期 = ${total}`,
    { phase: 've' }
  ), [{ k: '总工期', v: String(total) }])

  // 反向求 vl
  nodes.forEach((n) => (vl[n.id] = total))
  ;['v6', 'v5', 'v4', 'v3', 'v2', 'v1'].forEach((v) => {
    r.add(11, `逆拓扑求 vl(${v})：vl(${v}) = 所有后继「vl − 边权」的最小值 = ${vl[v]}。vl 是「最晚可以什么时候开始，还不能耽误总工期」。`, st(
      `反向：vl(${v}) = ${vl[v]}`,
      { phase: 'vl' }
    ), [{ k: 'vl', v: `${v}=${vl[v]}` }])
    arcs.filter(([a]) => a === v).forEach(([a, b, w]) => {
      vl[a] = Math.min(vl[a], vl[b] - w)
    })
  })

  const crit = arcs.filter(([u, v, w]) => {
    const e = ve[u]
    const l = vl[v] - w
    return e === l
  })

  r.add(16, `关键活动是 ve == vl 的那些，也就是一点余量都没有的：${crit.map(([u, v]) => `${u}→${v}`).join('、')}。这条路上的任何一天延误，总工期都会跟着延。`, st(
    `关键路径：${crit.map(([u, v]) => `${u}→${v}`).join('、')}`,
    { crit }
  ), [{ k: '关键活动', v: String(crit.length) }, { k: '总工期', v: String(total) }])

  return r.frames
}

export const graphDemos2 = {
  prim: { code: primCode, def: [], input: '', noInput: true, build: () => buildPrim() },
  kruskal: { code: kruskalCode, def: [], input: '', noInput: true, build: () => buildKruskal() },
  dijkstra: { code: dijCode, def: [], input: '', noInput: true, build: () => buildDijkstra() },
  floyd: { code: floydCode, def: [], input: '', noInput: true, build: () => buildFloyd() },
  bellman: { code: bellCode, def: [], input: '', noInput: true, build: () => buildBellman() },
  'critical-path': { code: critCode, def: [], input: '', noInput: true, build: () => buildCritical() },
}
