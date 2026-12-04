/**
 * 图结构 · 前 5 个：邻接矩阵 / 邻接链表 / BFS / DFS / 拓扑排序
 */
import { recorder } from './_util'

/* 演示用无向图：6 个顶点 8 条边 */
const G6 = {
  nodes: [
    { id: 'A', x: 0.08, y: 0.35 },
    { id: 'B', x: 0.3, y: 0.1 },
    { id: 'C', x: 0.3, y: 0.62 },
    { id: 'D', x: 0.58, y: 0.3 },
    { id: 'E', x: 0.58, y: 0.78 },
    { id: 'F', x: 0.86, y: 0.5 },
  ],
  edges: [
    ['A', 'B', 6], ['A', 'C', 1], ['B', 'D', 5],
    ['C', 'D', 5], ['C', 'E', 6], ['D', 'F', 2],
    ['E', 'F', 3], ['B', 'C', 5],
  ],
}

/* ==================== 邻接矩阵 ==================== */
const matrixCode = [
  '#define MaxVertexNum 6',
  'typedef struct {',
  '    char vex[MaxVertexNum];              // 顶点表',
  '    int edge[MaxVertexNum][MaxVertexNum];// 邻接矩阵',
  '    int vexnum, arcnum;',
  '} MGraph;',
  '',
  'void Create(MGraph &G) {',
  '    for (int i = 0; i < G.vexnum; i++)',
  '        for (int j = 0; j < G.vexnum; j++)',
  '            G.edge[i][j] = 0;            // 先全置 0',
  '    for (int k = 0; k < G.arcnum; k++) {',
  '        int i = LocateVex(v1), j = LocateVex(v2);',
  '        G.edge[i][j] = 1;                // 有边填 1（无向图对称）',
  '        G.edge[j][i] = 1;',
  '    }',
  '}',
]

function buildAdjMatrix() {
  const r = recorder()
  const vs = G6.nodes.map((n) => n.id)
  const idx = new Map(vs.map((v, i) => [v, i]))
  const m = Array.from({ length: vs.length }, () => new Array(vs.length).fill(0))

  const cells = (hi) =>
    m.map((row, i) =>
      row.map((v, j) => ({
        v,
        state: hi && ((hi[0] === i && hi[1] === j) || (hi[0] === j && hi[1] === i)) ? 'on' : v ? 'hi' : 'dim',
      }))
    )

  r.add(11, '6 个顶点的图，邻接矩阵是 6×6。初始全部置 0，然后每加一条边就把对应的两个格子填 1。', {
    kind: 'matrix',
    rows: vs.length,
    cols: vs.length,
    cells: cells(null),
    rowLabels: vs,
    colLabels: vs,
    note: '空图：全 0',
  }, [{ k: 'vexnum', v: String(vs.length) }, { k: 'arcnum', v: '0' }])

  G6.edges.forEach(([a, b], k) => {
    m[idx.get(a)][idx.get(b)] = 1
    m[idx.get(b)][idx.get(a)] = 1
    r.add(15, `加边 (${a}, ${b})：edge[${idx.get(a)}][${idx.get(b)}] 和 edge[${idx.get(b)}][${idx.get(a)}] 同时置 1。无向图的矩阵一定沿主对角线对称——这就是它好判断、费空间的原因。`, {
      kind: 'matrix',
      rows: vs.length,
      cols: vs.length,
      cells: cells([idx.get(a), idx.get(b)]),
      rowLabels: vs,
      colLabels: vs,
      note: `第 ${k + 1} 条边：${a} — ${b}`,
    }, [{ k: '已加边', v: String(k + 1) }, { k: '判断相邻', v: 'O(1)' }])
  })

  r.add(3, `建完了。${vs.length}×${vs.length} = ${vs.length * vs.length} 个格子，存了 ${G6.edges.length * 2} 个 1，其余全是 0。稠密图这样存省事，稀疏图就太浪费。`, {
    kind: 'matrix',
    rows: vs.length,
    cols: vs.length,
    cells: cells(null),
    rowLabels: vs,
    colLabels: vs,
    note: '对称矩阵，只需存一半',
  }, [{ k: '空间', v: `O(n²) = ${vs.length * vs.length}` }])

  return r.frames
}

/* ==================== 邻接链表 ==================== */
const adjLinkCode = [
  '// 邻接表：每个顶点挂一条边表',
  'typedef struct ArcNode {',
  '    int adjvex;                 // 邻接点下标',
  '    struct ArcNode *next;',
  '} ArcNode;',
  '',
  'typedef struct VNode {',
  '    char data;',
  '    ArcNode *first;             // 指向第一条边',
  '} VNode, AdjList[MaxVertexNum];',
  '',
  '// 加边：头插进边表，O(1)',
  'void AddEdge(ALGraph &G, int i, int j, int w) {',
  '    ArcNode *p = (ArcNode *)malloc(sizeof(ArcNode));',
  '    p->adjvex = j; p->weight = w;',
  '    p->next = G.vertices[i].first;',
  '    G.vertices[i].first = p;',
  '}',
]

function buildAdjLink() {
  const r = recorder()
  const vs = G6.nodes.map((n) => n.id)
  const adj = {}
  vs.forEach((v) => (adj[v] = []))

  const st = (note, extra = {}) => ({
    kind: 'graph',
    nodes: G6.nodes.map((n) => ({ ...n })),
    edges: G6.edges.map(([u, v, w]) => ({ u, v, w, state: extra.hotEdge && ((extra.hotEdge[0] === u && extra.hotEdge[1] === v) || (extra.hotEdge[0] === v && extra.hotEdge[1] === u)) ? 'hot' : '' })),
    labels: vs.map((v) => ({ id: v, text: adj[v].join('→') || '∅', tone: adj[v].length ? 'cyan' : 'gold' })),
    note,
  })

  r.add(1, '邻接表只存实际存在的边：每个顶点一个链表，链表里挂它所有邻居。空间是 O(n + e)，稀疏图比邻接矩阵省得多。', st('每个顶点挂一条边表'), [
    { k: '邻接表', v: '待建立' },
  ])

  G6.edges.forEach(([a, b, w], k) => {
    adj[a].unshift(`${b}(${w})`)
    adj[b].unshift(`${a}(${w})`)
    r.add(15, `加边 ${a} — ${b}：在 ${a} 的边表头插一个 ${b}，在 ${b} 的边表头插一个 ${a}。头插是 O(1)，所以边表里邻居顺序和加边顺序相反。`, st(
      `第 ${k + 1} 条边：${a} — ${b}`,
      { hotEdge: [a, b] }
    ), [{ k: '出度', v: `${a}: ${adj[a].length}` }, { k: '总边数', v: String(k + 1) }])
  })

  r.add(1, `建完。注意每个顶点的边表长度就是它的度。想判断 ${vs[0]} 和 ${vs[5]} 是否相邻，得扫表——这是邻接表比矩阵慢的地方。`, st(
    '边表长度 = 顶点度数'
  ), [{ k: '空间', v: 'O(n + e)' }, { k: '判断相邻', v: 'O(度)' }])

  return r.frames
}

/* ==================== BFS ==================== */
const bfsCode = [
  'void BFS(Graph G, int v) {',
  '    visit(v); visited[v] = 1;',
  '    InitQueue(Q); EnQueue(Q, v);          // 起点入队',
  '    while (!isEmpty(Q)) {',
  '        DeQueue(Q, u);                    // 队首出队',
  '        for (w = FirstNeighbor(G, u); w >= 0; w = NextNeighbor(G, u, w)) {',
  '            if (!visited[w]) {',
  '                visit(w); visited[w] = 1;',
  '                EnQueue(Q, w);            // 未访问的邻居入队',
  '            }',
  '        }',
  '    }',
  '}',
]

function buildBfs() {
  const r = recorder()
  const adj = {}
  G6.nodes.forEach((n) => (adj[n.id] = []))
  G6.edges.forEach(([a, b]) => {
    adj[a].push(b)
    adj[b].push(a)
  })
  Object.keys(adj).forEach((k) => adj[k].sort())

  const visited = new Set(['A'])
  const queue = ['A']
  const treeEdges = []

  const st = (note, extra = {}) => ({
    kind: 'graph',
    nodes: G6.nodes.map((n) => ({ ...n })),
    edges: G6.edges.map(([u, v, w]) => ({
      u, v, w,
      state: treeEdges.some(([a, b]) => (a === u && b === v) || (a === v && b === u)) ? 'tree' : '',
    })),
    visited: Array.from(visited),
    queue: queue.slice(),
    note,
    ...extra,
  })

  r.add(2, '从 A 出发。BFS 的铁律：先进先出。它保证先访问距离 1 的，再距离 2 的——无权图上第一次到达就是最短路径。', st('A 入队'), [
    { k: '队列', v: 'A' },
    { k: '已访问', v: '1' },
  ])

  let guard = 0
  while (queue.length && guard++ < 40) {
    const u = queue.shift()
    r.add(4, `队首 ${u} 出队，接下来扫它的所有邻居：${adj[u].join('、')}。`, st(`${u} 出队，检查邻居`, { current: u }), [
      { k: '当前', v: u },
      { k: '队列长度', v: String(queue.length) },
    ])

    for (const w of adj[u]) {
      const seen = visited.has(w)
      r.add(5, `看邻居 ${w}：${seen ? '已经访问过，跳过。' : '没访问过，标记并入队。'}`, st(
        `检查 ${u} → ${w}`,
        { current: u, scanning: [w] }
      ), [{ k: '邻居', v: w }, { k: '状态', v: seen ? '已访问' : '入队' }])

      if (!seen) {
        visited.add(w)
        treeEdges.push([u, w])
        queue.push(w)
        r.add(8, `${w} 标记已访问并入队。边 ${u}—${w} 成为广度优先生成树的一条边。`, st(
          `${w} 入队，队列 [${queue.join(',')}]`,
          { current: u, scanning: [w] }
        ), [{ k: '队列', v: queue.join(',') }, { k: '已访问', v: String(visited.size) }])
      }
    }
  }

  r.add(11, `队列空，全部 ${visited.size} 个顶点访问完。生成树有 ${treeEdges.length} 条边，正好是 n−1。按出队顺序看，就是一圈一圈往外扩散。`, st(
    'BFS 完成'
  ), [{ k: '生成树边数', v: String(treeEdges.length) }, { k: '已访问', v: String(visited.size) }])

  return r.frames
}

/* ==================== DFS ==================== */
const dfsCode = [
  'void DFS(Graph G, int v) {',
  '    visit(v);',
  '    visited[v] = 1;                       // 标记已访问',
  '    for (w = FirstNeighbor(G, v); w >= 0; w = NextNeighbor(G, v, w)) {',
  '        if (!visited[w])',
  '            DFS(G, w);                    // 递归深入',
  '    }',
  '}   // 回溯：这个顶点的所有邻居都试完了',
]

function buildDfs() {
  const r = recorder()
  const adj = {}
  G6.nodes.forEach((n) => (adj[n.id] = []))
  G6.edges.forEach(([a, b]) => {
    adj[a].push(b)
    adj[b].push(a)
  })
  Object.keys(adj).forEach((k) => adj[k].sort())

  const visited = new Set()
  const stack = []
  const treeEdges = []
  const order = []

  const st = (note, extra = {}) => ({
    kind: 'graph',
    nodes: G6.nodes.map((n) => ({ ...n })),
    edges: G6.edges.map(([u, v, w]) => ({
      u, v, w,
      state: treeEdges.some(([a, b]) => (a === u && b === v) || (a === v && b === u)) ? 'tree' : '',
    })),
    visited: Array.from(visited),
    stack: stack.slice(),
    note,
    ...extra,
  })

  r.add(1, '从 A 出发。DFS 一条路走到黑：能深入就深入，走不动了才回溯。递归栈里存的就是「还没走完的岔路口」。', st('准备从 A 出发'), [
    { k: '栈', v: '空' },
  ])

  function dfs(v, depth) {
    visited.add(v)
    order.push(v)
    stack.push(v)
    r.add(2, `访问 ${v} 并标记。当前路径深度 ${depth + 1}，递归栈：[${stack.join(',')}]。`, st(
      `访问 ${v}，继续深入`, { current: v, stack: stack.slice() }
    ), [{ k: '当前', v }, { k: '深度', v: String(depth + 1) }])

    for (const w of adj[v]) {
      if (!visited.has(w)) {
        treeEdges.push([v, w])
        r.add(5, `${w} 还没访问过，从 ${v} 递归进 ${w}。边 ${v}—${w} 是生成树的边。`, st(
          `${v} → ${w} 深入`
        ), [{ k: '边', v: `${v}-${w}` }, { k: '深度', v: String(depth + 2) }])
        dfs(w, depth + 1)
        r.add(7, `${w} 那棵子树处理完了，回溯到 ${v}，继续试 ${v} 的下一个邻居。`, st(
          `回溯到 ${v}`, { current: v }
        ), [{ k: '回溯到', v }])
      }
    }
    stack.pop()
  }
  dfs('A', 0)

  r.add(1, `DFS 完成，访问顺序 ${order.join(' → ')}。注意它和 BFS 用的是同一张图、同一个起点，但顺序完全不同——BFS 按距离分层，DFS 按分支深入。`, st(
    'DFS 完成'
  ), [{ k: '访问顺序', v: order.join(',') }, { k: '生成树边数', v: String(treeEdges.length) }])

  return r.frames
}

/* ==================== 拓扑排序 ==================== */
const topoCode = [
  '// 拓扑排序：反复取入度为 0 的顶点',
  'bool TopologicalSort(Graph G) {',
  '    InitStack(S);',
  '    for (int i = 0; i < G.vexnum; i++)',
  '        if (indegree[i] == 0) Push(S, i);   // 入度为 0 的先入栈',
  '    int count = 0;',
  '    while (!IsEmpty(S)) {',
  '        Pop(S, i); print[i]; count++;',
  '        for (p = G.vertices[i].first; p; p = p->next) {',
  '            int j = p->adjvex;',
  '            indegree[j]--;                  // 删掉这条边，入度减一',
  '            if (indegree[j] == 0) Push(S, j);',
  '        }',
  '    }',
  '    return count == G.vexnum;               // 小于说明有环',
  '}',
]

function buildTopo() {
  const r = recorder()
  const nodes = [
    { id: 'v1', x: 0.1, y: 0.2 },
    { id: 'v2', x: 0.1, y: 0.72 },
    { id: 'v3', x: 0.38, y: 0.45 },
    { id: 'v4', x: 0.65, y: 0.2 },
    { id: 'v5', x: 0.65, y: 0.72 },
    { id: 'v6', x: 0.9, y: 0.45 },
  ]
  const arcs = [
    ['v1', 'v3'], ['v1', 'v2'], ['v2', 'v5'],
    ['v3', 'v4'], ['v3', 'v5'], ['v4', 'v6'], ['v5', 'v6'],
  ]
  const indeg = {}
  nodes.forEach((n) => (indeg[n.id] = 0))
  arcs.forEach(([, b]) => (indeg[b] += 1))

  const done = []
  const stack = []
  const removed = new Set()

  const st = (note, extra = {}) =>
    ({
      kind: 'graph',
      directed: true,
      nodes: nodes.map((n) => ({ ...n })),
      edges: arcs.map(([u, v]) => ({
        u, v, w: '',
        state: removed.has(`${u}-${v}`) ? 'drop' : '',
      })),
      labels: nodes.map((n) => ({ id: n.id, text: `入${indeg[n.id]}`, tone: indeg[n.id] === 0 ? 'gold' : 'cyan' })),
      stack: stack.slice(),
      note,
      ...extra,
    })

  r.add(3, `有向无环图，6 个顶点。${Object.entries(indeg).filter(([, d]) => d === 0).map(([k]) => k).join('、')} 的入度为 0，没有前置依赖，可以先做。`, st(
    '入度为 0 的顶点进栈'
  ), [{ k: '入度0', v: Object.entries(indeg).filter(([, d]) => d === 0).map(([k]) => k).join(',') }])

  Object.keys(indeg).forEach((k) => {
    if (indeg[k] === 0) stack.push(k)
  })
  r.add(4, `栈里现在有 [${stack.join(', ')}]。拓扑排序的推进方式就是：出栈一个、删掉它的所有出边、谁入度变 0 谁进栈。`, st(
    `栈：[${stack.join(',')}]`
  ), [{ k: '栈', v: stack.join(',') }])

  let guard = 0
  while (stack.length && guard++ < 20) {
    const v = stack.pop()
    done.push(v)
    r.add(7, `出栈 ${v}，放进拓扑序列。位置 ${done.length}。然后删掉它所有的出边。`, st(
      `输出 ${v}　序列：${done.join(' → ')}`,
      { current: v }
    ), [{ k: '序列', v: done.join(',') }])

    arcs.filter(([a]) => a === v).forEach(([a, b]) => {
      removed.add(`${a}-${b}`)
      indeg[b] -= 1
      const zero = indeg[b] === 0
      if (zero) stack.push(b)
      r.add(11, `删边 ${a}→${b}：${b} 的入度从 ${indeg[b] + 1} 减到 ${indeg[b]}。${zero ? '变成 0 了，进栈——它的所有前置任务都完成了。' : '还没到 0，继续等。'}`, st(
        `删 ${a}→${b}，${b} 入度 = ${indeg[b]}`
      ), [{ k: '边', v: `${a}→${b}` }, { k: '入度', v: String(indeg[b]) }])
    })
  }

  r.add(16, `全部输出完，拓扑序列 ${done.join(' → ')}。如果图里有环，count 会小于顶点数——这就是拓扑排序能用来判环的原因。`, st(
    `拓扑序列：${done.join(' → ')}`
  ), [{ k: '序列', v: done.join(',') }, { k: '有环', v: '否' }])

  return r.frames
}

export const graphDemos = {
  'graph-matrix': { code: matrixCode, def: [], input: '', noInput: true, build: () => buildAdjMatrix() },
  'graph-link': { code: adjLinkCode, def: [], input: '', noInput: true, build: () => buildAdjLink() },
  bfs: { code: bfsCode, def: [], input: '', noInput: true, build: () => buildBfs() },
  dfs: { code: dfsCode, def: [], input: '', noInput: true, build: () => buildDfs() },
  topological: { code: topoCode, def: [], input: '', noInput: true, build: () => buildTopo() },
}
