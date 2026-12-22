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
  ['A', 'B', 6],
  ['A', 'C', 1],
  ['A', 'D', 5],
  ['B', 'C', 5],
  ['B', 'E', 3],
  ['C', 'D', 5],
  ['C', 'E', 6],
  ['C', 'F', 4],
  ['D', 'F', 2],
  ['E', 'F', 6],
]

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
  '    return;  // 最小生成树构造完成',
  '}',
]

function buildPrim() {
  const r = recorder()
  const inTree = new Set(['A'])
  const treeEdges = []
  let total = 0

  const st = (note, extra = {}) => ({
    kind: 'graph',
    directed: false,
    layout: 'mst',
    nodes: NODES.map((n) => ({ ...n })),
    edges: EDGES.map(([u, v, w]) => ({
      u,
      v,
      w,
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

  r.add(
    1,
    '从 A 出发。Prim 的思路：已选集合 U 里的点看成一个整体，每次挑一条「U 内到 U 外」最短的边，把外面的点拉进来。',
    st('U = {A}'),
    [
      { k: 'U', v: 'A' },
      { k: '总权值', v: '0' },
    ],
  )

  let guard = 0
  while (inTree.size < NODES.length && guard++ < 10) {
    const cand = EDGES.filter(([u, v]) => inTree.has(u) !== inTree.has(v))
    if (!cand.length) break
    const best = cand.reduce((a, b) => (a[2] <= b[2] ? a : b))
    const [u, v, w] = best
    const [from, out] = inTree.has(u) ? [u, v] : [v, u]

    r.add(
      9,
      `候选边里最短的是 ${from}—${out}，权值 ${w}。把 ${out} 拉进 U。`,
      st(`选边 ${from}—${out}（${w}）`, { cand: cand.map(([a, b]) => [a, b]) }),
      [
        { k: '候选边', v: String(cand.length) },
        { k: '最小权', v: String(w) },
      ],
    )

    inTree.add(out)
    treeEdges.push([u, v])
    total += w
    r.add(
      10,
      `${out} 并入 U。现在 U = {${Array.from(inTree).join(',')}}，已选 ${treeEdges.length} 条边，总权值 ${total}。`,
      st(`U = {${Array.from(inTree).join(',')}}，累计 ${total}`),
      [
        { k: 'U 大小', v: String(inTree.size) },
        { k: '总权值', v: String(total) },
      ],
    )
  }

  r.add(
    primCode.length - 2,
    `全部顶点并入，最小生成树有 ${treeEdges.length} 条边、总权值 ${total}。Prim 适合稠密图：它每次都要扫一遍所有候选边。`,
    st(`MST 总权值 = ${total}`),
    [
      { k: '总权值', v: String(total) },
      { k: '边数', v: String(treeEdges.length) },
    ],
  )

  return r.frames
}

/* ==================== Kruskal ==================== */
const kruskalCode = [
  '// Kruskal：按边权从小到大加边，并查集判环',
  'void Kruskal(Edge edges[], int n, int e) {',
  '    StableSort(edges, e);               // 等权边按输入顺序',
  '    InitUFSet(n);                       // 每个顶点各自一个集合',
  '    int count = 0, total = 0;',
  '    for (int i = 0; i < e; i++) {',
  '        int u = edges[i].u, v = edges[i].v;',
  '        int ru = Find(u), rv = Find(v);',
  '        if (ru != rv) {                 // 不在同一集合，不会成环',
  '            Union(ru, rv); ++count; total += edges[i].w;',
  '            if (count == n - 1) break;',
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
    layout: 'mst',
    nodes: NODES.map((n) => ({ ...n })),
    directed: false,
    edges: EDGES.map(([u, v, w]) => {
      const isChosen = chosen.some(([a, b]) => (a === u && b === v) || (a === v && b === u))
      const isDrop = dropped.some(([a, b]) => (a === u && b === v) || (a === v && b === u))
      return {
        u,
        v,
        w,
        state: isChosen
          ? 'tree'
          : isDrop
            ? 'drop'
            : extra.hot && extra.hot[0] === u && extra.hot[1] === v
              ? 'hot'
              : '',
      }
    }),
    note,
    ...extra,
  })

  r.add(
    2,
    `先把 ${EDGES.length} 条边按权值排好：${sorted.map(([, , w]) => w).join(' ≤ ')}。Kruskal 不关心顶点在不在树里，只关心「这条边会不会成环」。`,
    st('边已按权值排序'),
    [
      { k: '边数', v: String(EDGES.length) },
      { k: '目标', v: 'n−1 = 5 条' },
    ],
  )

  for (const [u, v, w] of sorted) {
    if (chosen.length >= NODES.length - 1) break
    const ru = find(u)
    const rv = find(v)
    const vars = () => [
      { k: 'ru', v: ru },
      { k: 'rv', v: rv },
      { k: '已选', v: String(chosen.length) },
      { k: '总权', v: String(total) },
    ]
    if (ru !== rv) {
      parent[ru] = rv
      chosen.push([u, v])
      total += w
      r.add(
        9,
        `边 ${u}—${v}（${w}）：集合代表 ${ru} 和 ${rv} 不同，合并并选入。累计 ${total}。`,
        st(`选 ${u}—${v}（${w}）`, { hot: [u, v] }),
        vars(),
      )
    } else {
      dropped.push([u, v])
      r.add(
        8,
        `边 ${u}—${v}（${w}）：两端集合代表都是 ${ru}，加上它会成环，丢掉。`,
        st(`丢 ${u}—${v}（${w}）：会成环`, { hot: [u, v] }),
        [...vars(), { k: '丢弃', v: String(dropped.length) }],
      )
    }
  }

  r.add(
    10,
    `选够 5 条就停，总权值 ${total}。Kruskal 适合稀疏图：边少，排序代价小；边多的话排序就成了瓶颈。`,
    st(`MST 总权值 = ${total}`),
    [
      { k: '总权值', v: String(total) },
      { k: '丢掉', v: String(dropped.length) },
    ],
  )

  return r.frames
}

/* ==================== Dijkstra ==================== */
const dijCode = [
  '// 从源点求非负权图的最短距离',
  'void Dijkstra(MGraph G, int start) {',
  '    for (int i = 0; i < G.vexnum; ++i) {',
  '        dist[i] = G.edge[start][i];',
  '        done[i] = false;',
  '    }',
  '    dist[start] = 0; done[start] = true;',
  '    for (int i = 1; i < G.vexnum; ++i) {',
  '        int u = MinDist(dist, done);',
  '        if (u < 0 || dist[u] == INF) break;',
  '        done[u] = true;',
  '        for (int v = 0; v < G.vexnum; ++v) {',
  '            if (done[v] || G.edge[u][v] == INF) continue;',
  '            int candidate = dist[u] + G.edge[u][v];',
  '            if (candidate >= dist[v]) continue;',
  '            dist[v] = candidate;',
  '        }',
  '    }',
  '    return;',
  '}',
]

export function buildDijkstra(choices = []) {
  const r = recorder()
  const vs = NODES.map((n) => n.id)
  const weights = Object.fromEntries(vs.map((v) => [v, {}]))
  for (const [u, v, weight] of EDGES) {
    weights[u][v] = weights[v][u] = weight
  }
  const dist = { ...weights.A, A: 0 }
  const done = new Set(['A'])
  const display = (v) => String(dist[v] ?? '∞')
  function record(line, desc, note, current, target, tied) {
    r.add(
      line,
      desc,
      {
        kind: 'graph',
        directed: false,
        nodes: NODES,
        layout: 'distance',
        current,
        ...(tied?.length > 1 ? { tied } : {}),
        visited: [...done],
        note,
        edges: EDGES.map(([u, v, w]) => ({
          u,
          v,
          w,
          state: (u === current && v === target) || (v === current && u === target) ? 'hot' : '',
        })),
        labels: vs.map((v) => ({ id: v, text: display(v), tone: done.has(v) ? 'gold' : 'cyan' })),
      },
      vs.map((v) => ({ k: `dist[${v}]`, v: display(v) })),
    )
  }

  record(
    6,
    '从 A 出发，A 的距离为 0。其余顶点先取直达边权，没有直达边记为 ∞。',
    '初始化直达距离',
    'A',
  )
  while (done.size < vs.length) {
    const candidates = vs.filter((v) => !done.has(v) && dist[v] !== undefined)
    if (!candidates.length) break
    const min = Math.min(...candidates.map((v) => dist[v]))
    const tied = candidates.filter((v) => dist[v] === min)
    const preferred = choices[done.size]
    const u = tied.includes(preferred) ? preferred : tied[0]
    done.add(u)
    record(
      10,
      tied.length > 1
        ? `${tied.join('、')} 同为最小距离 ${min}，任选其一均合法。本次先确定 ${u}，最终最短距离不变。`
        : `未确定的顶点中，${u} 的距离最小。边权非负，确定 dist[${u}] = ${dist[u]}。`,
      `确定 ${u} 的最短距离为 ${dist[u]}`,
      u,
      undefined,
      tied,
    )
    for (const v of vs) {
      const weight = weights[u][v]
      if (done.has(v) || weight === undefined) continue
      const candidate = dist[u] + weight
      const sum = `${dist[u]} + ${weight} = ${candidate}`
      if (candidate >= (dist[v] ?? Infinity)) {
        record(
          14,
          `检查 ${u}→${v}，${sum}，不小于 ${dist[v]}，保持原距离。`,
          `不更新 ${u}→${v}`,
          u,
          v,
        )
      } else {
        const old = display(v)
        dist[v] = candidate
        record(
          15,
          `松弛 ${u}→${v}，${sum}，dist[${v}] 从 ${old} 更新为 ${candidate}。`,
          `松弛 ${u}→${v}，${old} → ${candidate}`,
          u,
          v,
        )
      }
    }
  }
  record(
    18,
    `从 A 出发的最短距离为 ${vs.map((v) => v + '=' + display(v)).join('，')}。`,
    '单源最短路完成',
  )
  return r.frames
}

/* ==================== Floyd ==================== */
const floydCode = [
  '// Floyd：三重循环，枚举中转点 k',
  'void Floyd(int A[][n]) {',
  '    for (int k = 0; k < n; k++)              // 中转点在最外层',
  '        for (int i = 0; i < n; i++)',
  '            for (int j = 0; j < n; j++)',
  '                if (A[i][k] != INF && A[k][j] != INF &&',
  '                    A[i][k] + A[k][j] < A[i][j])',
  '                    A[i][j] = A[i][k] + A[k][j];  // 经过 k 更短',
  '    return;',
  '}',
]

function buildFloyd() {
  const r = recorder()
  const vs = ['A', 'B', 'C', 'D']
  const INF = 999
  const w = {}
  const E4 = [
    ['A', 'B', 2],
    ['A', 'C', 6],
    ['B', 'C', 3],
    ['B', 'D', 8],
    ['C', 'D', 2],
  ]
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
        state:
          hi && hi[0] === i && hi[1] === j
            ? 'on'
            : hi &&
                ((i === hi[0] && j === hi[2]) ||
                  (i === hi[2] && j === hi[1]) ||
                  (hi[0] === null && (i === hi[2] || j === hi[2])))
              ? 'hi'
              : '',
      })),
    ),
    rowLabels: vs,
    colLabels: vs,
    note,
  })

  r.add(
    2,
    '4 个顶点的图，初始距离矩阵：自己到自己 0，有直连边填权值，没有填 ∞。Floyd 要求的是「所有点对」的最短路径。',
    st('初始距离矩阵'),
    [
      { k: '顶点数', v: '4' },
      { k: '复杂度', v: 'O(n³)' },
    ],
  )

  for (let k = 0; k < vs.length; k += 1) {
    r.add(
      2,
      `第 ${k + 1} 轮：允许经过顶点 ${vs[k]} 中转。检查每一对 (i, j)，看 A[i][${vs[k]}] + A[${vs[k]}][j] 是否比 A[i][j] 更小。`,
      st(`中转点 k = ${vs[k]}`, [null, null, k]),
      [{ k: 'k', v: vs[k] }],
    )

    const shown = new Set()
    for (let i = 0; i < vs.length; i += 1) {
      for (let j = 0; j < vs.length; j += 1) {
        if (i === j) continue
        const unreachable = A[i][k] === INF || A[k][j] === INF
        const via = unreachable ? Infinity : A[i][k] + A[k][j]
        if (via >= A[i][j] && i !== k && j !== k && !shown.has(unreachable)) {
          shown.add(unreachable)
          const reason = unreachable
            ? '中间有一段不可达，无法经此中转'
            : A[i][k] + ' + ' + A[k][j] + ' = ' + via + ' ≥ ' + A[i][j] + '，没有变短'
          r.add(
            unreachable ? 5 : 6,
            vs[i] + ' → ' + vs[k] + ' → ' + vs[j] + '：' + reason + '。保留原距离。',
            st('未更新 · ' + vs[i] + ' → ' + vs[j], [i, j, k]),
            [
              { k: '中转', v: vs[k] },
              { k: '原距离', v: A[i][j] === INF ? '∞' : String(A[i][j]) },
            ],
          )
        }
        if (via < A[i][j]) {
          const old = A[i][j]
          A[i][j] = via
          r.add(
            7,
            `A[${vs[i]}][${vs[j]}]：走 ${vs[i]}→${vs[k]}→${vs[j]} = ${A[i][k]}+${A[k][j]} = ${via}，比原来的 ${old >= INF ? '∞' : old} 短，更新。`,
            st(`经 ${vs[k]} 更短：${old >= INF ? '∞' : old} → ${via}`, [i, j, k]),
            [
              { k: '更新', v: `${vs[i]}→${vs[j]}` },
              { k: '新值', v: String(via) },
            ],
          )
        }
      }
    }
  }

  r.add(
    8,
    '三重循环结束。矩阵中每个格子给出对应两点的最短距离，不可达时为 ∞。本例从 A 到 D 经 B、C，距离为 2 + 3 + 2 = 7。时间复杂度为 O(n³)。',
    st('所有点对最短路完成'),
    [
      { k: 'A→D', v: String(A[0][3]) },
      { k: 'B→D', v: String(A[1][3]) },
    ],
  )

  return r.frames
}

/* ==================== BellmanFord ==================== */
const bellCode = [
  '// Bellman-Ford：最多松弛 n-1 轮，再检查可达负环',
  'bool BellmanFord(int v0) {',
  '    for (int i = 0; i < n; i++) dist[i] = INF;',
  '    dist[v0] = 0;',
  '    for (int round = 1; round < n; round++) {',
  '        bool changed = false;',
  '        for (int k = 0; k < e; k++) {',
  '            int u = edges[k].u, v = edges[k].v;',
  '            if (dist[u] == INF) continue;',
  '            if (dist[u] + edges[k].w < dist[v]) {',
  '                dist[v] = dist[u] + edges[k].w;',
  '                changed = true;',
  '            }',
  '        }',
  '        if (!changed) break;',
  '    }',
  '    for (int k = 0; k < e; k++) {',
  '        int u = edges[k].u, v = edges[k].v;',
  '        if (dist[u] == INF) continue;',
  '        if (dist[u] + edges[k].w < dist[v])',
  '            return false;  // 存在可达负环',
  '    }',
  '    return true;',
  '}',
]

const bellEdges = [
  ['A', 'B', 4],
  ['A', 'C', 2],
  ['B', 'C', -3],
  ['C', 'D', 2],
  ['D', 'E', 3],
  ['B', 'E', 6],
]

// 固定 A–E 布局，允许测试替换边集。课程仍使用默认样例。
export function buildBellman(E = bellEdges) {
  const r = recorder()
  const vs = ['A', 'B', 'C', 'D', 'E']
  const INF = Infinity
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

  const negative = E.find(([, , w]) => w < 0)
  const example = negative ? `${negative[0]}→${negative[1]} = ${negative[2]}` : '无'
  r.add(
    3,
    `从 A 出发。负权边示例：${example}。每轮扫描全部边，跳过不可达的起点，最多松弛 n−1 轮。`,
    st('dist 初始：A=0，其余 ∞'),
    [
      { k: '最多轮数', v: 'n−1 = 4' },
      { k: '负权边', v: example },
    ],
  )

  for (let round = 1; round < vs.length; round += 1) {
    let changed = false
    E.forEach(([u, v, w]) => {
      if (dist[u] === INF) return
      const nd = dist[u] + w
      if (nd < dist[v]) {
        const old = dist[v]
        dist[v] = nd
        changed = true
        r.add(
          10,
          `第 ${round} 轮：边 ${u}→${v}，dist[${u}] + ${w < 0 ? `(${w})` : w} = ${nd} < ${old >= INF ? '∞' : old}，更新 dist[${v}] = ${nd}。`,
          st(`第 ${round} 轮：${u}→${v} 松弛成功`, `${u}-${v}`),
          [
            { k: '轮', v: String(round) },
            { k: `dist[${v}]`, v: String(nd) },
          ],
        )
      }
    })
    if (!changed) {
      r.add(
        14,
        `第 ${round} 轮没有任何更新，距离已收敛，提前结束松弛。`,
        st(`第 ${round} 轮无更新，收敛`),
        [{ k: '结束轮次', v: String(round) }],
      )
      break
    }
  }

  for (const [u, v, w] of E) {
    if (dist[u] === INF) continue
    if (dist[u] + w < dist[v]) {
      r.add(
        20,
        `边 ${u}→${v} 仍能松弛，检测到可达负环。受影响的顶点没有有限最短距离。`,
        st('检测到可达负环', `${u}-${v}`),
        [
          { k: '候选距离', v: String(dist[u] + w) },
          { k: `dist[${v}]`, v: String(dist[v]) },
        ],
      )
      return r.frames
    }
  }
  r.add(
    22,
    `无可达负环。最终 dist：${vs.map((v) => v + '=' + (dist[v] === INF ? '∞' : dist[v])).join('，')}。`,
    st('Bellman-Ford 完成'),
    vs.map((v) => ({ k: `dist[${v}]`, v: dist[v] === INF ? '∞' : String(dist[v]) })),
  )

  return r.frames
}

/* ==================== 关键路径 ==================== */
const critCode = [
  '// 已知拓扑序，源点为 0，汇点为 n-1',
  'int ve[N] = {}, vl[N];',
  'for (int v : topo) {',
  '    for (auto e : incoming[v])',
  '        ve[v] = max(ve[v], ve[e.from] + e.weight);',
  '}',
  'int total = ve[n - 1];',
  'for (int v : topo) vl[v] = total;',
  'for (int v : reverseTopo) {',
  '    for (auto e : outgoing[v])',
  '        vl[v] = min(vl[v], vl[e.to] - e.weight);',
  '}',
  'for (auto e : activities) {',
  '    int d = vl[e.to] - e.weight - ve[e.from];',
  '    if (d == 0) MarkCritical(e);',
  '}',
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
    ['v1', 'v2', 3],
    ['v1', 'v3', 2],
    ['v2', 'v4', 2],
    ['v2', 'v5', 3],
    ['v3', 'v5', 4],
    ['v4', 'v6', 3],
    ['v5', 'v6', 2],
  ]

  const ve = { v1: 0, v2: 0, v3: 0, v4: 0, v5: 0, v6: 0 }
  const vl = { v1: 0, v2: 0, v3: 0, v4: 0, v5: 0, v6: 0 }

  const st = (note, extra = {}) => ({
    kind: 'graph',
    directed: true,
    current: extra.current,
    nodes: nodes.map((n) => ({ ...n })),
    edges: arcs.map(([u, v, w]) => ({
      u,
      v,
      w,
      state: extra.crit && extra.crit.some(([a, b]) => a === u && b === v) ? 'hot' : '',
    })),
    labels: nodes.map((n) => ({
      id: n.id,
      text:
        extra.phase === 've'
          ? `ve${ve[n.id]}`
          : extra.phase === 'vl'
            ? `vl${vl[n.id]}`
            : `${ve[n.id]}/${vl[n.id]}`,
      tone: 'cyan',
    })),
    note,
  })

  r.add(
    1,
    'AOE 网：顶点是事件，有向边是活动，边权是持续时间。关键路径就是「总工期最长的那条路」，它决定了整个工程最早什么时候完工。',
    st('AOE 网：7 个活动，6 个事件', { phase: 've' }),
    [
      { k: '事件', v: '6' },
      { k: '活动', v: '7' },
    ],
  )

  const topo = nodes.map((n) => n.id)
  for (const v of topo) {
    const incoming = arcs.filter(([, to]) => to === v)
    for (const [from, , weight] of incoming) {
      ve[v] = Math.max(ve[v], ve[from] + weight)
    }
    const terms = incoming.map(([from, , w]) => `${ve[from]} + ${w}`)
    const rule = terms.length ? `max(${terms.join(', ')})` : '源点初值'
    recordTime(incoming.length ? 4 : 1, 've', v, ve[v], rule, incoming)
  }

  const total = ve.v6
  r.add(
    6,
    `汇点 v6 的最早发生时间为 ${total}，即最短工期。`,
    st(`工期 = ${total}`, { phase: 've' }),
    [{ k: '总工期', v: String(total) }],
  )

  for (const v of topo) vl[v] = total
  for (const v of topo.slice().reverse()) {
    const outgoing = arcs.filter(([from]) => from === v)
    for (const [, to, weight] of outgoing) {
      vl[v] = Math.min(vl[v], vl[to] - weight)
    }
    const terms = outgoing.map(([, to, w]) => `${vl[to]} − ${w}`)
    const rule = terms.length ? `min(${terms.join(', ')})` : '汇点取总工期'
    recordTime(outgoing.length ? 10 : 7, 'vl', v, vl[v], rule, outgoing)
  }

  function recordTime(line, phase, v, time, rule, edges) {
    const label = `${phase}(${v})`
    const direction = phase === 've' ? '正向求最早发生时间' : '逆向求最迟发生时间'
    r.add(
      line,
      `${direction}，${label} = ${rule} = ${time}。`,
      st(`${label} = ${time}`, { phase, crit: edges, current: v }),
      [{ k: label, v: String(time) }],
    )
  }

  const crit = arcs.filter(([u, v, w]) => vl[v] - w - ve[u] === 0)
  r.add(
    14,
    `关键活动的最早和最迟开始时间相等，余量为 0。共 ${crit.length} 条关键活动，工期为 ${total}。`,
    st('高亮关键活动，顶点显示最早 / 最迟发生时间', { crit }),
    [
      { k: '关键活动', v: String(crit.length) },
      { k: '总工期', v: String(total) },
    ],
  )
  return r.frames
}

export const graphDemos2 = {
  prim: { code: primCode, def: [], input: '', noInput: true, build: () => buildPrim() },
  kruskal: { code: kruskalCode, def: [], input: '', noInput: true, build: () => buildKruskal() },
  dijkstra: { code: dijCode, def: [], input: '', noInput: true, build: () => buildDijkstra() },
  floyd: { code: floydCode, def: [], input: '', noInput: true, build: () => buildFloyd() },
  bellman: { code: bellCode, def: [], input: '', noInput: true, build: () => buildBellman() },
  'critical-path': {
    code: critCode,
    def: [],
    input: '',
    noInput: true,
    build: () => buildCritical(),
  },
}
