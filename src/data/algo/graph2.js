import { graphLesson, parseNetwork } from './graphInput'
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
  '    int lowcost[MaxVertexNum], closest[MaxVertexNum]; // used 和 edgeRank 由辅助函数共享',
  '    for (int i = 0; i < G.vexnum; i++) {',
  '        lowcost[i] = G.edge[u][i];   // 初始：到起点的边权',
  '        closest[i] = u; used[i] = false; edgeRank[i] = EdgeOrder(u,i);',
  '    }',
  '    used[u] = true; lowcost[u] = 0;                  // 起点并入集合 U',
  '    for (int i = 1; i < G.vexnum; i++) {',
  '        int k = MinCost(lowcost);    // 只在未选点中按权值、输入序号取最小',
  '        if (k < 0 || lowcost[k] == INF) { ReportDisconnected(); return; }',
  '        AddTreeEdge(closest[k], k, lowcost[k]); used[k] = true; lowcost[k] = 0;              // k 并入 U',
  '        for (int j = 0; j < G.vexnum; j++)',
  '            if (!used[j] && BetterEdge(k, j, lowcost[j], edgeRank[j])) {',
  '                lowcost[j] = G.edge[k][j];  // 用 k 的边更新',
  '                closest[j] = k; edgeRank[j] = EdgeOrder(k,j); // 同权取更早输入的边',
  '            }',
  '    }',
  '    return;  // 最小生成树构造完成',
  '}',
]

function buildPrim({ nodes, edges, start }) {
  const r = recorder()
  const inTree = new Set([start])
  const treeEdges = []
  let total = 0

  const st = (note, extra = {}) => ({
    kind: 'graph',
    directed: false,
    layout: 'mst',
    nodes: nodes.map((n) => ({ ...n })),
    edges: edges.map(([u, v, w]) => ({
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
    7,
    `从 ${start} 出发，每次选跨越 U 边界的最轻边。等权时按边的输入顺序，权值 0 也可选。`,
    st('U = {' + start + '}'),
    [
      { k: 'U', v: start },
      { k: '总权值', v: '0' },
    ],
  )

  while (inTree.size < nodes.length) {
    const cand = edges.filter(([u, v]) => inTree.has(u) !== inTree.has(v))
    if (!cand.length) {
      const missing = nodes.filter((n) => !inTree.has(n.id)).map((n) => n.id)
      r.add(
        10,
        '没有跨集合的边，图不连通，不存在生成树。未到达 ' + missing.join('、') + '。',
        st('图不连通 · 无生成树'),
        [
          { k: '未到达', v: missing.join(',') },
          { k: '局部权值', v: String(total) },
        ],
      )
      return r.frames
    }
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
      11,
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
  '    if (count < n - 1) { ReportForest(n - count, total); return; }',
  '    return; // 生成树完成',
  '}',
]

function buildKruskal({ nodes, edges }) {
  const r = recorder()
  const sorted = [...edges].sort((a, b) => a[2] - b[2])
  const parent = {}
  nodes.forEach((n) => (parent[n.id] = n.id))
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])))
  const chosen = []
  const dropped = []
  let total = 0

  const st = (note, extra = {}) => ({
    kind: 'graph',
    layout: 'mst',
    nodes: nodes.map((n) => ({ ...n })),
    directed: false,
    edges: edges.map(([u, v, w]) => {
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
    `先把 ${edges.length} 条边按权值排好：${sorted.map(([a, b, w]) => a + '—' + b + '(' + w + ')').join(' ≤ ') || '无边'}。Kruskal 不关心顶点在不在树里，只关心「这条边会不会成环」。`,
    st('边已按权值排序'),
    [
      { k: '边数', v: String(edges.length) },
      { k: '目标', v: 'n−1 = ' + (nodes.length - 1) + ' 条' },
    ],
  )

  for (const [u, v, w] of sorted) {
    if (chosen.length >= nodes.length - 1) break
    const ru = find(u)
    const rv = find(v)
    const vars = () => [
      { k: 'ru', v: ru },
      { k: 'rv', v: rv },
      { k: '已选', v: String(chosen.length) },
      { k: '总权', v: String(total) },
      { k: '当前边', v: u + '—' + v + ' (' + w + ')' },
      { k: '排序位置', v: String(chosen.length + dropped.length) },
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

  const components = nodes.length - chosen.length
  r.add(
    components > 1 ? 13 : 14,
    components > 1
      ? `图不连通，最小生成森林有 ${components} 个分量，总权值 ${total}。`
      : `选够 ${chosen.length} 条，最小生成树总权值 ${total}。`,
    st(components > 1 ? '最小生成森林 · ' + components + ' 个分量' : `MST 总权值 = ${total}`),
    [
      { k: '总权值', v: String(total) },
      { k: '丢掉', v: String(dropped.length) },
      { k: '分量', v: String(components) },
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

export function buildDijkstra(choices = [], values) {
  const lesson = graphDemos2.dijkstra
  const custom = values?.length && !lesson.def.every((v, i) => v === values[i])
  const graph = custom
    ? parseNetwork('dijkstra', values)
    : { nodes: NODES, edges: EDGES, start: 'A' }
  const frames = dijkstraFrames(graph, choices)
  if (custom) for (const f of frames) f.state.customGraph = true
  return frames
}
function dijkstraFrames({ nodes, edges, start }, choices = []) {
  const r = recorder()
  const vs = nodes.map((n) => n.id)
  const weights = Object.fromEntries(vs.map((v) => [v, {}]))
  for (const [u, v, weight] of edges) {
    weights[u][v] = weights[v][u] = weight
  }
  const dist = { ...weights[start], [start]: 0 }
  const done = new Set([start])
  const display = (v) => String(dist[v] ?? '∞')
  function record(line, desc, note, current, target, tied) {
    r.add(
      line,
      desc,
      {
        kind: 'graph',
        directed: false,
        nodes: nodes,
        layout: 'distance',
        current,
        ...(tied?.length > 1 ? { tied } : {}),
        visited: [...done],
        note,
        edges: edges.map(([u, v, w]) => ({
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
    `从 ${start} 出发，${start} 的距离为 0。其余顶点先取直达边权，没有直达边记为 ∞。`,
    '初始化直达距离',
    start,
  )
  while (done.size < vs.length) {
    const candidates = vs.filter((v) => !done.has(v) && dist[v] !== undefined)
    if (!candidates.length) {
      record(9, '剩余顶点不可达，距离保持 ∞，停止选择。', '剩余顶点不可达')
      break
    }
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
    `从 ${start} 出发的最短距离为 ${vs.map((v) => v + '=' + display(v)).join('，')}。`,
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
  '                    { A[i][j] = A[i][k] + A[k][j]; // 经过 k 更短',
  '                      if (i == j && A[i][i] < 0) { NegativeCycle(); return; }',
  '                    }',
  '    return;',
  '}',
]

const floydNodes = NODES.slice(0, 4)
const floydEdges = [
  ['A', 'B', 2],
  ['A', 'C', 6],
  ['B', 'C', 3],
  ['B', 'D', 8],
  ['C', 'D', 2],
].flatMap(([a, b, w]) => [
  [a, b, w],
  [b, a, w],
])
function buildFloyd({ nodes, edges }) {
  const r = recorder()
  const vs = nodes.map((n) => n.id)
  const INF = Infinity
  const w = {}
  vs.forEach((a) => {
    w[a] = {}
    vs.forEach((b) => (w[a][b] = a === b ? 0 : INF))
  })
  edges.forEach(([u, v, ww]) => {
    w[u][v] = ww
  })

  const A = vs.map((a) => vs.map((b) => w[a][b]))
  const paths = A.map((row, i) => row.map((v, j) => (v === INF ? [] : [vs[i], vs[j]])))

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
    vs.length +
      ' 个顶点的有向图，初始距离矩阵：自己到自己 0，有直连边填权值，没有填 ∞。Floyd 要求的是「所有点对」的最短路径。',
    st('初始距离矩阵'),
    [
      { k: '顶点数', v: String(vs.length) },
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
        if (i === j && via < 0) {
          A[i][j] = via
          r.add(
            8,
            `经 ${vs[k]} 回到 ${vs[i]} 的距离为 ${via}，对角线出现负数，存在负环，停止计算。`,
            st('检测到负环', [i, j, k]),
            [
              { k: '中转', v: vs[k] },
              { k: '对角值', v: String(via) },
            ],
          )
          return r.frames
        }
        if (via < A[i][j]) {
          const old = A[i][j]
          paths[i][j] = [...paths[i][k], ...paths[k][j].slice(1)]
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

  const route = paths[0].at(-1)
  const terms = route.slice(1).map((id, i) => w[route[i]][id])
  const example = route.length
    ? route.join('→') +
      '：' +
      terms.map((t) => (t < 0 ? '(' + t + ')' : t)).join(' + ') +
      ' = ' +
      A[0].at(-1)
    : vs[0] + ' 到 ' + vs.at(-1) + ' 不可达，距离为 ∞'
  r.add(
    10,
    '三重循环结束。' + example + '。矩阵给出所有点对的最短距离，时间复杂度为 O(n³)。',
    st('所有点对最短路完成'),
    [
      ...vs.map((id, i) => ({
        k: id + '→' + vs.at(-1),
        v: A[i].at(-1) === INF ? '∞' : String(A[i].at(-1)),
      })),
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

const bellNodes = [
  { id: 'A', x: 0.08, y: 0.5 },
  { id: 'B', x: 0.3, y: 0.2 },
  { id: 'C', x: 0.3, y: 0.8 },
  { id: 'D', x: 0.62, y: 0.6 },
  { id: 'E', x: 0.88, y: 0.35 },
]
export function buildBellman(E = bellEdges, nodes = bellNodes, start = 'A') {
  const r = recorder()
  const vs = nodes.map((n) => n.id)
  const INF = Infinity
  const dist = {}
  vs.forEach((v) => (dist[v] = v === start ? 0 : INF))

  const st = (note, hiArc = null) => ({
    kind: 'graph',
    directed: true,
    nodes,
    edges: E.map(([u, v, w]) => ({ u, v, w, state: hiArc === `${u}-${v}` ? 'hot' : '' })),
    labels: vs.map((v) => ({ id: v, text: dist[v] >= INF ? '∞' : String(dist[v]), tone: 'cyan' })),
    note,
  })

  const negative = E.find(([, , w]) => w < 0)
  const example = negative ? `${negative[0]}→${negative[1]} = ${negative[2]}` : '无'
  r.add(
    3,
    `从 ${start} 出发。负权边示例：${example}。每轮扫描全部边，跳过不可达的起点，最多松弛 n−1 轮。`,
    st('dist 初始：' + start + '=0，其余 ∞'),
    [
      { k: '最多轮数', v: 'n−1 = ' + (vs.length - 1) },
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
  '// 已知拓扑序，单源单汇，拓扑序末项为汇点',
  'int ve[N] = {}, vl[N];',
  'for (int v : topo) {',
  '    for (auto e : incoming[v])',
  '        ve[v] = max(ve[v], ve[e.from] + e.weight);',
  '}',
  'int total = ve[topo[n - 1]];',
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

const critNodes = [
  { id: 'v1', x: 0.06, y: 0.5 },
  { id: 'v2', x: 0.28, y: 0.2 },
  { id: 'v3', x: 0.28, y: 0.8 },
  { id: 'v4', x: 0.54, y: 0.2 },
  { id: 'v5', x: 0.54, y: 0.8 },
  { id: 'v6', x: 0.8, y: 0.5 },
]
const critArcs = [
  ['v1', 'v2', 3],
  ['v1', 'v3', 2],
  ['v2', 'v4', 2],
  ['v2', 'v5', 3],
  ['v3', 'v5', 4],
  ['v4', 'v6', 3],
  ['v5', 'v6', 2],
]

function buildCritical({ nodes, edges: arcs, topo }) {
  const r = recorder()
  const ve = Object.fromEntries(topo.map((id) => [id, 0]))
  const vl = { ...ve }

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
    st(`AOE 网：${arcs.length} 个活动，${nodes.length} 个事件`, { phase: 've' }),
    [
      { k: '事件', v: String(nodes.length) },
      { k: '活动', v: String(arcs.length) },
      { k: '拓扑序', v: topo.join('→') },
    ],
  )

  for (const v of topo) {
    const incoming = arcs.filter(([, to]) => to === v)
    for (const [from, , weight] of incoming) {
      ve[v] = Math.max(ve[v], ve[from] + weight)
    }
    const terms = incoming.map(([from, , w]) => `${ve[from]} + ${w}`)
    const rule = terms.length ? `max(${terms.join(', ')})` : '源点初值'
    recordTime(incoming.length ? 4 : 1, 've', v, ve[v], rule, incoming)
  }

  const total = ve[topo.at(-1)]
  r.add(
    6,
    `汇点 ${topo.at(-1)} 的最早发生时间为 ${total}，即最短工期。`,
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
  prim: graphLesson('prim', primCode, NODES, EDGES, buildPrim),
  kruskal: graphLesson('kruskal', kruskalCode, NODES, EDGES, buildKruskal),
  dijkstra: graphLesson('dijkstra', dijCode, NODES, EDGES, dijkstraFrames),
  floyd: graphLesson('floyd', floydCode, floydNodes, floydEdges, buildFloyd),
  bellman: graphLesson('bellman', bellCode, bellNodes, bellEdges, (g) =>
    buildBellman(g.edges, g.nodes, g.start),
  ),
  'critical-path': graphLesson('critical-path', critCode, critNodes, critArcs, buildCritical),
}
