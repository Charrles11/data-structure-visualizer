import { graphLesson } from './graphInput'
import { adjacencyList } from '@/algorithms/bfs'
import { parseGraphDraft } from '@/algorithms/graph-draft'
import { graphNodes, bfsCatalogueDemo } from '@/algorithms/bfs-graph-frame'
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
    ['A', 'B', 6],
    ['A', 'C', 1],
    ['B', 'D', 5],
    ['C', 'D', 5],
    ['C', 'E', 6],
    ['D', 'F', 2],
    ['E', 'F', 3],
    ['B', 'C', 5],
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
  'void Create(MGraph &G, const int edges[][2]) {',
  '    for (int i = 0; i < G.vexnum; i++)',
  '        for (int j = 0; j < G.vexnum; j++)',
  '            G.edge[i][j] = 0;            // 先全置 0',
  '    for (int k = 0; k < G.arcnum; k++) {',
  '        int i = edges[k][0], j = edges[k][1];',
  '        G.edge[i][j] = G.edge[j][i] = 1;',
  '    }',
  '    return;  // 对称矩阵构造完成',
  '}',
]

function buildAdjMatrix(graph) {
  const r = recorder()
  const vs = graph.nodes.map((n) => n.id)
  const idx = new Map(vs.map((v, i) => [v, i]))
  const m = Array.from({ length: vs.length }, () => new Array(vs.length).fill(0))

  const cells = (hi) =>
    m.map((row, i) =>
      row.map((v, j) => ({
        v,
        state:
          hi && ((hi[0] === i && hi[1] === j) || (hi[0] === j && hi[1] === i))
            ? 'on'
            : v
              ? 'hi'
              : 'dim',
      })),
    )

  r.add(
    10,
    `${vs.length} 个顶点的图，邻接矩阵是 ${vs.length}×${vs.length}。初始全部置 0，每加一条边就把对应的两个格子填 1。`,
    {
      kind: 'matrix',
      rows: vs.length,
      cols: vs.length,
      cells: cells(null),
      rowLabels: vs,
      colLabels: vs,
      note: '空图：全 0',
    },
    [
      { k: 'vexnum', v: String(vs.length) },
      { k: '已加边', v: '0' },
    ],
  )

  graph.edges.forEach(([a, b], k) => {
    m[idx.get(a)][idx.get(b)] = 1
    m[idx.get(b)][idx.get(a)] = 1
    r.add(
      13,
      `加边 (${a}, ${b})：edge[${idx.get(a)}][${idx.get(b)}] 和 edge[${idx.get(b)}][${idx.get(a)}] 同时置 1。无向图的矩阵一定沿主对角线对称——这就是它好判断、费空间的原因。`,
      {
        kind: 'matrix',
        rows: vs.length,
        cols: vs.length,
        cells: cells([idx.get(a), idx.get(b)]),
        rowLabels: vs,
        colLabels: vs,
        note: `第 ${k + 1} 条边：${a} — ${b}`,
      },
      [
        { k: '已加边', v: String(k + 1) },
        { k: 'i', v: String(idx.get(a)) },
        { k: 'j', v: String(idx.get(b)) },
      ],
    )
  })

  r.add(
    15,
    `建完了。${vs.length}×${vs.length} = ${vs.length * vs.length} 个格子，存了 ${graph.edges.length * 2} 个 1，其余全是 0。稠密图这样存省事，稀疏图就太浪费。`,
    {
      kind: 'matrix',
      rows: vs.length,
      cols: vs.length,
      cells: cells(null),
      rowLabels: vs,
      colLabels: vs,
      note: `对称矩阵，${graph.edges.length} 条边对应 ${graph.edges.length * 2} 个 1`,
    },
    [{ k: '空间', v: `O(n²) = ${vs.length * vs.length}` }],
  )

  return r.frames
}

/* ==================== 邻接链表 ==================== */
const adjLinkCode = [
  'struct ArcNode { int adjvex, weight; ArcNode *next; };',
  'struct VNode { ArcNode *first = NULL; };',
  'VNode vertices[6];  // 下标按输入的顶点表排列',
  'void Push(int i, int j, int w) {',
  '    vertices[i].first = new ArcNode{j, w, vertices[i].first};',
  '}',
  'void AddEdge(int i, int j, int w) {',
  '    Push(i, j, w); Push(j, i, w);  // 无向边双向头插',
  '}',
  'bool Adjacent(int i, int target) {',
  '    for (ArcNode *p = vertices[i].first; p; p = p->next) {',
  '        if (p->adjvex == target)',
  '            return true;',
  '    }',
  '    return false;  // 到达链尾',
  '}',
]

function buildAdjLink(graph) {
  const r = recorder()
  const vs = graph.nodes.map((n) => n.id)
  const adj = Object.fromEntries(vs.map((v) => [v, []]))
  const edges = []
  const st = (note, current, neighbor) => ({
    kind: 'graph',
    directed: false,
    nodes: graph.nodes,
    layout: 'adjacency',
    adj,
    current,
    scanning: neighbor ? [neighbor] : [],
    edges: edges.map(([u, v, w]) => ({
      u,
      v,
      w,
      state: (u === current && v === neighbor) || (v === current && u === neighbor) ? 'hot' : '',
    })),
    labels: vs.map((v) => ({
      id: v,
      text: adj[v].join('→') || '∅',
      tone: current === v ? 'gold' : 'cyan',
    })),
    note,
  })

  r.add(
    2,
    '每个顶点的表头初始为空。无向边在两个端点的边表里各存一次，边权标在连线上。',
    st(vs.length + ' 条空边表'),
    [{ k: '总边数', v: '0' }],
  )

  for (const edge of graph.edges) {
    const [a, b, w] = edge
    edges.push(edge)
    adj[a].unshift(b)
    adj[b].unshift(a)
    r.add(
      7,
      `边 ${a}—${b} 权重为 ${w}。把 ${b} 插到 ${a} 的表头，把 ${a} 插到 ${b} 的表头。`,
      st(`第 ${edges.length} 条边：${a} — ${b}`, a, b),
      [
        { k: '总边数', v: String(edges.length) },
        { k: `度(${a})`, v: String(adj[a].length) },
        { k: '权重', v: String(w) },
        { k: '边表记录数', v: String(edges.length * 2) },
      ],
    )
  }

  const source = vs[0]
  const target = vs.at(-1)
  let count = 0
  const vars = (p) => [
    { k: '起点', v: source },
    { k: '目标', v: target },
    { k: 'p', v: p },
    { k: '比较次数', v: String(count) },
  ]
  r.add(
    10,
    `判断 ${source} 与 ${target} 是否相邻。头插使 ${source} 的边表顺序为 ${adj[source].join('→') || '空'}，从表头开始扫描。`,
    st(`查找 ${source} — ${target}，从表头开始`, source, adj[source][0]),
    vars(adj[source][0] ?? '空'),
  )
  for (const neighbor of adj[source]) {
    count++
    const hit = neighbor === target
    r.add(
      hit ? 12 : 11,
      `第 ${count} 次比较，${neighbor} ${hit ? '=' : '≠'} ${target}，${hit ? '找到相邻顶点' : '继续沿 next 扫描'}。`,
      st(`扫描 ${source} 的边表：${neighbor} ${hit ? '=' : '≠'} ${target}`, source, neighbor),
      hit ? [...vars(neighbor), { k: '返回值', v: 'true' }] : vars(neighbor),
    )
    if (hit) return r.frames
  }
  r.add(
    14,
    `扫描完 ${source} 的 ${count} 个邻居，指针为空。没有找到 ${target}，两点不相邻。最坏需检查起点的所有邻居。`,
    st(`到达链尾，${source} 与 ${target} 不相邻`, source),
    [...vars('空'), { k: '返回值', v: 'false' }],
  )
  return r.frames
}

/* ==================== DFS ==================== */
const dfsCode = [
  'void DFS(Graph G, int v) {  // 邻居按所选顺序枚举',
  '    // 进入调用后，访问并标记当前顶点',
  '    visit(v); visited[v] = 1;',
  '    for (int w = FirstNeighbor(G, v); w >= 0; w = NextNeighbor(G, v, w)) {',
  '        if (!visited[w])',
  '            DFS(G, w);                    // 递归深入',
  '    }',
  '    return; // 当前调用结束，弹栈',
  '}',
  'void Traverse(Graph G, int start, bool all) {',
  '    DFS(G, start); // visited 初始全为 0',
  '    if (all) for (int u = 0; u < G.vexnum; ++u) if (!visited[u]) DFS(G, u);',
  '}',
]

const dfsDefaults = [
  G6.nodes.map((n) => n.id).join(' '),
  G6.edges.map(([a, b]) => a + '-' + b).join(', '),
  'A',
  'asc',
  'reachable',
]
function buildDfs(values = dfsDefaults) {
  const [nodes, edges, start, orderMode, scope] = values
  if (
    values.length !== 5 ||
    !values.every((v) => typeof v === 'string') ||
    !['asc', 'desc'].includes(orderMode) ||
    !['reachable', 'all'].includes(scope)
  )
    throw new RangeError('图参数无效')
  const parsed = parseGraphDraft({ nodes, edges, start, order: orderMode })
  if (parsed.errors) throw new RangeError(Object.values(parsed.errors)[0])
  const input = parsed.input
  const adj = adjacencyList(input)
  // 同一示例换起点或顺序时保留节点位置，分隔符不同也不改变教学帧。
  const sample =
    input.nodes.join(' ') === dfsDefaults[0] &&
    input.edges.map((pair) => pair.join('-')).join(', ') === dfsDefaults[1]
  const original = sample && input.start === 'A' && orderMode === 'asc' && scope === 'reachable'
  const positions = sample ? G6.nodes : graphNodes(input)
  const r = recorder()
  const visited = new Set()
  const stack = []
  const treeEdges = []
  const order = []

  const st = (note, extra = {}) => ({
    kind: 'graph',
    nodes: positions,
    edges: input.edges.map(([u, v]) => ({
      u,
      v,
      state: treeEdges.some(([a, b]) => (a === u && b === v) || (a === v && b === u)) ? 'tree' : '',
    })),
    directed: false,
    visited: Array.from(visited),
    stack: stack.slice(),
    note,
    ...extra,
  })

  const depth = () => ({ k: '深度', v: String(stack.length) })
  r.add(
    10,
    `从 ${input.start} 出发，邻居按标签${orderMode === 'asc' ? '升序' : '降序'}访问。${scope === 'all' ? '回溯后按节点输入顺序补访其他分量。' : '只访问起点可达的节点。'}`,
    st('准备从 ' + start + ' 出发'),
    [depth()],
  )

  function dfs(v) {
    visited.add(v)
    order.push(v)
    stack.push(v)
    r.add(
      2,
      `访问 ${v} 并标记。当前路径深度 ${stack.length}，递归栈：[${stack.join(',')}]。`,
      st(`访问 ${v}，继续深入`, { current: v }),
      [{ k: '当前', v }, depth()],
    )

    for (const w of adj.get(v)) {
      if (!visited.has(w)) {
        treeEdges.push([v, w])
        r.add(
          5,
          `${w} 还没访问过，当前栈顶是 ${v}，下一步调用 DFS(${w}) 时才压栈。`,
          st(`${v} → ${w}，待入栈 ${w}`, { current: v, scanning: [w] }),
          [{ k: '边', v: `${v}-${w}` }, depth(), { k: '待入栈', v: w }],
        )
        dfs(w)
        r.add(
          7,
          `${w} 那棵子树处理完了，回溯到 ${v}，继续试 ${v} 的下一个邻居。`,
          st(`回溯到 ${v}`, { current: v, back: w }),
          [depth(), { k: '回溯到', v }],
        )
      } else if (!original) {
        r.add(
          4,
          `${v} 的邻居 ${w} 已访问，跳过，不重复入栈。`,
          st('跳过 ' + w, { current: v, scanning: [w] }),
          [depth(), { k: 'w', v: w }, { k: 'visited[w]', v: '1' }],
        )
      }
    }
    stack.pop()
  }
  dfs(input.start)
  if (scope === 'all')
    for (const root of input.nodes)
      if (!visited.has(root)) {
        r.add(
          11,
          `上一分量已经回溯完毕，栈已空。按输入顺序从未访问的 ${root} 开始新分量。`,
          st('新分量 ' + root, { scanning: [root] }),
          [depth(), { k: '新起点', v: root }],
        )
        dfs(root)
      }
  const missing = input.nodes.filter((id) => !visited.has(id))

  r.add(
    7,
    `DFS 完成，访问顺序 ${order.join(' → ')}。递归栈已清空。${missing.length ? '起点不可达：' + missing.join('、') + '。' : '已访问全部节点。'}`,
    st('DFS 完成'),
    [
      depth(),
      { k: '访问顺序', v: order.join(',') },
      { k: scope === 'all' ? '森林边数' : '生成树边数', v: String(treeEdges.length) },
      { k: '未访问', v: missing.join(',') || '无' },
    ],
  )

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
  '        Pop(S, i); print(i); count++;',
  '        for (p = G.vertices[i].first; p; p = p->next) {',
  '            int j = p->adjvex;',
  '            indegree[j]--;                  // 删掉这条边，入度减一',
  '            if (indegree[j] == 0) Push(S, j);',
  '        }',
  '    }',
  '    return count == G.vexnum;               // 小于说明有环',
  '}',
]

const topoNodes = [
  { id: 'v1', x: 0.1, y: 0.2 },
  { id: 'v2', x: 0.1, y: 0.72 },
  { id: 'v3', x: 0.38, y: 0.45 },
  { id: 'v4', x: 0.65, y: 0.2 },
  { id: 'v5', x: 0.65, y: 0.72 },
  { id: 'v6', x: 0.9, y: 0.45 },
]
const topoArcs = [
  ['v1', 'v3'],
  ['v1', 'v2'],
  ['v2', 'v5'],
  ['v3', 'v4'],
  ['v3', 'v5'],
  ['v4', 'v6'],
  ['v5', 'v6'],
]
function buildTopo({ nodes, edges: arcs }) {
  const r = recorder()
  const indeg = {}
  nodes.forEach((n) => (indeg[n.id] = 0))
  arcs.forEach(([, b]) => (indeg[b] += 1))

  const done = []
  const stack = []
  const removed = new Set()

  const st = (note, extra = {}) => ({
    kind: 'graph',
    directed: true,
    nodes: nodes.map((n) => ({ ...n })),
    edges: arcs.map(([u, v]) => ({
      u,
      v,
      w: '',
      state: removed.has(`${u}-${v}`) ? 'drop' : '',
    })),
    labels: nodes.map((n) => ({
      id: n.id,
      text: `入${indeg[n.id]}`,
      tone: indeg[n.id] === 0 ? 'gold' : 'cyan',
    })),
    stack: stack.slice(),
    note,
    ...extra,
  })

  r.add(
    3,
    `有向图，${nodes.length} 个顶点。按顶点表顺序将入度为 0 的点压栈，后进先出；出边按输入顺序处理。`,
    st('入度为 0 的顶点进栈'),
    [
      {
        k: '入度0',
        v:
          Object.entries(indeg)
            .filter(([, d]) => d === 0)
            .map(([k]) => k)
            .join(',') || '无',
      },
    ],
  )

  Object.keys(indeg).forEach((k) => {
    if (indeg[k] === 0) stack.push(k)
  })
  r.add(
    4,
    `栈里现在有 [${stack.join(', ')}]。拓扑排序的推进方式就是：出栈一个、删掉它的所有出边、谁入度变 0 谁进栈。`,
    st(`栈：[${stack.join(',')}]`),
    [{ k: '栈', v: stack.join(',') || '空' }],
  )

  while (stack.length) {
    const v = stack.pop()
    done.push(v)
    r.add(
      7,
      `出栈 ${v}，放进拓扑序列。位置 ${done.length}。然后删掉它所有的出边。`,
      st(`输出 ${v}　序列：${done.join(' → ')}`, { current: v }),
      [{ k: '序列', v: done.join(',') || '空' }],
    )

    arcs
      .filter(([a]) => a === v)
      .forEach(([a, b]) => {
        removed.add(`${a}-${b}`)
        indeg[b] -= 1
        const zero = indeg[b] === 0
        if (zero) stack.push(b)
        r.add(
          zero ? 11 : 10,
          `删边 ${a}→${b}：${b} 的入度从 ${indeg[b] + 1} 减到 ${indeg[b]}。${zero ? '变成 0 了，进栈——它的所有前置任务都完成了。' : '还没到 0，继续等。'}`,
          st(`删 ${a}→${b}，${b} 入度 = ${indeg[b]}`),
          [
            { k: '边', v: `${a}→${b}` },
            { k: '入度', v: String(indeg[b]) },
            { k: '栈', v: stack.join(',') || '空' },
          ],
        )
      })
  }

  r.add(
    14,
    done.length < nodes.length
      ? `仅输出 ${done.length}/${nodes.length} 个顶点，栈已空，剩余图有环，无法完成拓扑排序。`
      : `全部输出完，拓扑序列 ${done.join(' → ')}。如果图里有环，count 会小于顶点数——这就是拓扑排序能用来判环的原因。`,
    st(done.length < nodes.length ? '有环，拓扑排序失败' : `拓扑序列：${done.join(' → ')}`),
    [
      { k: '序列', v: done.join(',') || '空' },
      { k: '有环', v: done.length < nodes.length ? '是' : '否' },
      { k: 'count', v: String(done.length) },
    ],
  )

  return r.frames
}

export const graphDemos = {
  'graph-matrix': graphLesson(
    'graph-matrix',
    matrixCode,
    G6.nodes,
    G6.edges.map(([a, b]) => [a, b]),
    buildAdjMatrix,
  ),
  'graph-link': graphLesson('graph-link', adjLinkCode, G6.nodes, G6.edges, buildAdjLink),
  bfs: bfsCatalogueDemo,
  dfs: { code: dfsCode, def: dfsDefaults, canvas: 'dfs', build: buildDfs },
  topological: graphLesson('topological', topoCode, topoNodes, topoArcs, buildTopo),
}
