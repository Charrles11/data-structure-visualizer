/**
 * 树结构 · 5 个：二叉树链式存储 / 二叉排序树 / 哈夫曼树 / 线索二叉树 / AVL
 */
import { treeLesson, fullTree, threadTree, parseTree } from './treeInput'
import { withIntegerInput, recorder, statementIndex } from './_util'

const mkTree = (nodes, root, extra = {}) => ({
  kind: 'tree',
  nodes: nodes.map((n) => ({ ...n })),
  root,
  visited: [],
  path: [],
  active: null,
  ...extra,
})

/* 同一棵树上比较访问根的时机。递归调用、访问和返回分别对应实际语句。 */
const orders = {
  in: ['中序', 'InOrder', ['left', 'visit', 'right']],
  pre: ['先序', 'PreOrder', ['visit', 'left', 'right']],
  post: ['后序', 'PostOrder', ['left', 'right', 'visit']],
  level: ['层序', 'LevelOrder', []],
}
export function binaryTraversal(mode = 'in', { nodes, root } = parseTree(fullTree)) {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const [name, fn, ops] = orders[mode]
  const labels = { left: '左子树', right: '右子树', visit: '根' }
  const rule = ops.length ? ops.map((op) => labels[op]).join(' → ') : '按层从左到右，先进先出'
  const code = [
    'typedef struct BiTNode {',
    '    int data;',
    '    struct BiTNode *lchild, *rchild;',
    '} BiTNode, *BiTree;',
    '// ' + name + '遍历：' + rule,
    'void ' + fn + '(BiTree T) {',
    '    if (!T) return;',
    ...(ops.length
      ? ops.map((op) =>
          op === 'visit'
            ? '    visit(T);'
            : '    ' + fn + '(T->' + (op === 'left' ? 'l' : 'r') + 'child);',
        )
      : [
          `    BiTree q[${nodes.length}]; // 本例共 ${nodes.length} 个节点`,
          '    int front = 0, rear = 0;',
          '    q[rear++] = T;',
          '    while (front < rear) {',
          '        BiTree p = q[front++];',
          '        visit(p);',
          '        if (p->lchild) q[rear++] = p->lchild;',
          '        if (p->rchild) q[rear++] = p->rchild;',
          '    }',
        ]),
    '    return;',
    '}',
  ]
  const visited = [],
    path = [],
    queue = []
  const calls = []
  let serial = 0
  const r = recorder()
  function add(line, desc, id, extra = {}) {
    const seq = visited.join(' → ') || '尚未访问'
    const pending = ops.length ? path : queue
    r.add(
      line,
      desc,
      mkTree(nodes, root, {
        active: id,
        visited: [...visited],
        path: [...path],
        traversal: mode,
        calls: ops.length ? calls : undefined,
        queue: [...queue],
        level: mode === 'level' && id != null ? byId.get(id).level : null,
        note: name + ' · ' + seq,
        ...extra,
      }),
      [
        { k: name + '序列', v: visited.join(',') || '—' },
        { k: ops.length ? '调用路径' : '队列（左为队首）', v: pending.join(' → ') || '空' },
      ],
    )
  }
  add(5, name + '遍历：' + rule + '。进入节点与输出节点是两件事，只有 visit 才写入序列。', null)
  function visit(id, line) {
    visited.push(id)
    const reason = {
      pre: '先访问根，再遍历左右子树。',
      in: '左子树已处理，现在访问根，再进入右子树。',
      post: '左右子树都已处理，现在访问根并返回。',
      level: '访问刚出队的节点，再按左右顺序让孩子入队。',
    }
    add(line, '访问 ' + id + '，写入序列的第 ' + visited.length + ' 位。' + reason[mode], id, {
      visitId: id,
    })
  }
  function walk(id, callerLine) {
    const call = { id: ++serial, node: id, callerLine }
    calls.push(call)
    path.push(id)
    const n = byId.get(id)
    ops.forEach((op, i) => {
      if (op === 'visit') return visit(id, 7 + i)
      const child = n[op]
      add(
        7 + i,
        '从 ' +
          id +
          ' 检查' +
          labels[op] +
          (child ? '，递归进入 ' + child + '。' : '，孩子为空，立即返回。'),
        id,
        child ? {} : { callEvent: { id: ++serial, label: '#' + serial + ' 空 · 立即返回' } },
      )
      if (child) walk(child, 8 + i)
    })
    calls.pop()
    path.pop()
    if (path.length)
      add(
        code.length - 2,
        '节点 ' + id + ' 的子树已处理，返回 ' + path.at(-1) + '。',
        path.at(-1),
        {
          returned: id,
          callEvent: { id: call.id, callerLine },
        },
      )
  }
  if (ops.length) walk(root)
  else {
    queue.push(root)
    add(9, '根节点 ' + root + ' 先入队。', root)
    while (queue.length) {
      const id = queue.shift()
      add(11, '从队首取出 ' + id + '。', id)
      visit(id, 12)
      for (const side of ['left', 'right']) {
        const child = byId.get(id)[side]
        if (child) {
          queue.push(child)
          add(
            side === 'left' ? 13 : 14,
            child + ' 是 ' + id + ' 的' + (side === 'left' ? '左' : '右') + '孩子，追加到队尾。',
            child,
          )
        }
      }
    }
  }
  add(
    code.length - 2,
    '遍历结束，' + name + '序列是 ' + visited.join(' → ') + '。' + rule + '。',
    null,
  )
  return { frames: r.frames, code }
}

/* ==================== 二叉排序树 ==================== */
const bstCode = [
  '// 二叉排序树：左 < 根 < 右',
  'bool BST_Insert(BiTree &T, int k) {',
  '    if (T == NULL) {',
  '        T = (BiTree)malloc(sizeof(BiTNode));',
  '        T->data = k; T->lchild = T->rchild = NULL;',
  '        return true;                       // 找到空位，插入',
  '    }',
  '    if (k == T->data) return false;        // 已存在',
  '    if (k < T->data) return BST_Insert(T->lchild, k);',
  '    else return BST_Insert(T->rchild, k);',
  '}',
]

const bstSearchCode = [
  ...bstCode,
  'BiTree BST_Search(BiTree T, int key) {',
  '    while (T != NULL) {',
  '        if (key == T->data) return T;',
  '        if (key < T->data) T = T->lchild;',
  '        else T = T->rchild;',
  '    }',
  '    return NULL;',
  '}',
]
function buildBst(seq, { target } = {}) {
  const r = recorder()
  const nodes = []
  let nextId = 1

  const st = (note, active, path = []) =>
    mkTree(nodes, nodes.length ? nodes[0].id : null, { active, path: path.slice(), note })

  r.add(
    1,
    `依次插入 ${seq.join(', ')}。规则只有一条：比当前节点小就往左走，大就往右走，走到空位就插在那里。`,
    {
      kind: 'tree',
      nodes: [],
      root: null,
      note: '空树',
    },
    [{ k: '插入序列', v: seq.join(',') }],
  )

  seq.forEach((v) => {
    if (!nodes.length) {
      nodes.push({ id: nextId++, val: v, left: null, right: null })
      r.add(4, `插入 ${v}：树是空的，直接当根节点。`, st(`插入 ${v} 作为根`, nodes[0].id), [
        { k: '插入', v: String(v) },
        { k: '比较次数', v: '0' },
      ])
      return
    }

    let cur = nodes[0]
    const path = []
    let cmp = 0
    while (true) {
      path.push(cur.id)
      cmp += 1
      if (v === cur.val) break
      r.add(
        v < cur.val ? 8 : 9,
        '插入 ' +
          v +
          '：' +
          v +
          (v < cur.val ? ' < ' : ' > ') +
          cur.val +
          '，递归进入' +
          (v < cur.val ? '左' : '右') +
          '子树。',
        st('比较 ' + v + ' 与 ' + cur.val, cur.id, path),
        [
          { k: 'k', v: String(v) },
          { k: 'T->data', v: String(cur.val) },
          { k: '比较次数', v: String(cmp) },
        ],
      )
      if (v < cur.val) {
        if (cur.left == null) {
          const id = nextId++
          nodes.push({ id, val: v, left: null, right: null })
          cur.left = id
          r.add(
            4,
            `插入 ${v}：${v} < ${cur.val} 往左走，左孩子是空的，插在这里。比了 ${cmp} 次。`,
            st(`${v} < ${cur.val} → 成为左孩子`, id, path),
            [
              { k: '插入', v: String(v) },
              { k: '比较次数', v: String(cmp) },
            ],
          )
          break
        }
        cur = nodes.find((n) => n.id === cur.left)
      } else {
        if (cur.right == null) {
          const id = nextId++
          nodes.push({ id, val: v, left: null, right: null })
          cur.right = id
          r.add(
            4,
            `插入 ${v}：${v} > ${cur.val} 往右走，右孩子是空的，插在这里。比了 ${cmp} 次。`,
            st(`${v} > ${cur.val} → 成为右孩子`, id, path),
            [
              { k: '插入', v: String(v) },
              { k: '比较次数', v: String(cmp) },
            ],
          )
          break
        }
        cur = nodes.find((n) => n.id === cur.right)
      }
    }
  })

  const byId = new Map(nodes.map((node) => [node.id, node]))
  const inOrder = []
  function visit(node) {
    if (!node) return
    visit(byId.get(node.left))
    inOrder.push(node.val)
    visit(byId.get(node.right))
  }
  visit(nodes[0])
  r.add(
    5,
    `全部插入完成。中序遍历得到 ${inOrder.join('、')}，结果有序。`,
    st('中序遍历即有序序列', null),
    [
      { k: '节点数', v: String(nodes.length) },
      { k: '中序', v: inOrder.join(',') },
    ],
  )

  if (target !== undefined) {
    let current = nodes[0]
    const path = []
    function searchFrame(anchor, desc) {
      const note = '查找 ' + target + ' · ' + (current ? '当前 ' + current.val : '空指针')
      r.add(statementIndex(bstSearchCode, anchor), desc, st(note, current?.id ?? null, path), [
        { k: 'key', v: String(target) },
        { k: 'T', v: current ? String(current.val) : 'NULL' },
        { k: '访问数', v: String(path.length) },
      ])
    }
    searchFrame('BiTree BST_Search', '从根节点开始查找 ' + target + '。')
    while (current) {
      path.push(current.id)
      const value = current.val
      if (value === target) {
        searchFrame('if (key ==', '命中 ' + target + '，共访问 ' + path.length + ' 个节点。')
        break
      }
      const left = target < value
      current = byId.get(left ? current.left : current.right)
      searchFrame(
        left ? 'if (key <' : 'else T =',
        target +
          (left ? ' < ' : ' > ') +
          value +
          '，转向' +
          (left ? '左' : '右') +
          '孩子' +
          (current ? ' ' + current.val : ' NULL') +
          '。',
      )
    }
    if (!current) searchFrame('return NULL', '到达空指针，未找到 ' + target + '。')
  }
  return r.frames
}

/* ==================== 哈夫曼树 ==================== */
const huffCode = [
  'struct Node { int w, parent, left, right; };',
  '// w 从 0 开始，节点编号从 1 开始，0 表示空',
  'long long Huffman(const vector<int>& w, vector<Node>& t, vector<string>& code) {',
  '  int n = w.size();',
  '  t.assign(2*n, Node{});',
  '  code.assign(n+1, "");',
  '  for (int i=1; i<=n; ++i) t[i].w = w[i-1];',
  '  long long wpl = 0;',
  '  for (int k=n+1; k<2*n; ++k) {',
  '    vector<int> roots;',
  '    for (int i=1; i<k; ++i) if (!t[i].parent) roots.push_back(i);',
  '    // 编号升序入列，稳定排序保留等权顺序',
  '    stable_sort(roots.begin(), roots.end(), [&](int i,int j){return t[i].w<t[j].w;});',
  '    int l=roots[0], r=roots[1];',
  '    t[k] = {t[l].w+t[r].w, 0, l, r};',
  '    t[l].parent = t[r].parent = k;',
  '    wpl += t[k].w;',
  '  }',
  '  for (int i=1; i<=n; ++i) {',
  '    for (int j=i; t[j].parent; j=t[j].parent) {',
  '      int p=t[j].parent;',
  '      code[i] = (t[p].left==j ? "0" : "1") + code[i];',
  '    }',
  '  }',
  '  return wpl; // 最后一次合并得到哈夫曼树的根',
  '}',
]
const MAX_HUFFMAN_WEIGHTS = 8

function buildHuffman(weights, { labels } = {}) {
  const r = recorder()
  const nodes = weights.map((w, i) => ({
    id: i + 1,
    label: labels?.[i] ?? String.fromCharCode(97 + i),
    w,
    parent: 0,
    left: 0,
    right: 0,
    code: '',
  }))
  let wpl = 0
  const roots = () => nodes.filter((x) => !x.parent)
  function emit(anchor, desc, focus = [], extra = {}) {
    const vars = { ...extra, WPL: wpl }
    r.add(
      statementIndex(huffCode, anchor),
      desc,
      { kind: 'huffman', nodes, focus, wpl, arr: roots().map((x) => x.w) },
      Object.entries(vars).map(([k, v]) => ({ k, v: String(v) })),
    )
  }
  emit(
    'long long wpl',
    '每个字符先独立成树。节点从 1 编号，0 表示空指针。每轮合并两个最轻的根，等权时编号小的优先。',
  )
  while (roots().length > 1) {
    const [l, r] = roots().sort((a, b) => a.w - b.w || a.id - b.id)
    const k = nodes.length + 1
    const ids = { l: l.id, r: r.id, k }
    emit(
      'int l=',
      `选 #${l.id}（${l.w}）和 #${r.id}（${r.w}）作为左右孩子。只比较尚无父节点的根。`,
      [l.id, r.id],
      ids,
    )
    const w = l.w + r.w
    nodes.push({ id: k, w, parent: 0, left: l.id, right: r.id, code: '' })
    l.parent = r.parent = k
    emit(
      't[l].parent',
      `新建 #${k}，权值 ${l.w} + ${r.w} = ${w}。左右孩子的 parent 均指向 #${k}。`,
      [k, l.id, r.id],
      ids,
    )
    wpl += w
    emit(
      'wpl +=',
      `两棵子树的每片叶子都加深一层，WPL 增加它们的总权值：${wpl - w} + ${w} = ${wpl}。`,
      [k],
      { k },
    )
  }
  for (const leaf of nodes.slice(0, weights.length)) {
    let child = leaf
    const path = [child.id]
    while (child.parent) {
      const p = nodes[child.parent - 1]
      leaf.code = (p.left === child.id ? '0' : '1') + leaf.code
      path.push(p.id)
      child = p
    }
    emit(
      'code[i] =',
      `从 ${leaf.label} 逐层向上，左 0 右 1，每一位放到最前。根到叶编码 ${leaf.code}，贡献 ${leaf.w} × ${leaf.code.length} = ${leaf.w * leaf.code.length}。`,
      path,
      { i: leaf.id, 'code[i]': leaf.code },
    )
  }
  const root = nodes.at(-1)
  emit(
    'return wpl',
    `哈夫曼树建成。根权 ${root.w} 是权值之和，WPL ${wpl} 是每片叶子的权值乘码长再求和。点叶子追踪路径，打开编码表核算。`,
    [],
    { 根权: root.w },
  )
  return r.frames
}

/* ==================== 线索二叉树 ==================== */
const threadCode = [
  '// 中序线索化：把空的 lchild/rchild 改成前驱/后继线索',
  'void InThread(BiThrTree p, BiThrTree &pre) {',
  '    if (p == NULL) return;',
  '    InThread(p->lchild, pre);           // 左',
  '    if (p->lchild == NULL) {            // 左空，指向前驱',
  '        p->lchild = pre;',
  '        p->ltag = 1;',
  '    }',
  '    if (pre != NULL && pre->rchild == NULL) {  // 前驱的右空，指向后继',
  '        pre->rchild = p;',
  '        pre->rtag = 1;',
  '    }',
  '    pre = p;',
  '    InThread(p->rchild, pre);           // 右',
  '}',
  'void ThreadTree(BiThrTree root) {',
  '    BiThrTree pre = NULL;',
  '    InThread(root, pre);',
  '    if (pre) pre->rtag = 1;',
  '}',
]

function buildThread({ nodes, root }) {
  const r = recorder()
  const empty = nodes.reduce(
    (sum, n) => sum + Number(n.left === null) + Number(n.right === null),
    0,
  )
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const visited = []
  let pre = null
  const snapshot = (note, active) => mkTree(nodes, root, { note, active, visited: visited.slice() })
  r.add(
    1,
    `${nodes.length} 个节点有 ${2 * nodes.length} 个孩子指针，减去 ${nodes.length - 1} 条孩子边，剩余 ${empty} 个空指针。`,
    snapshot(`中序线索化前，空指针 ${empty} 个`, null),
    [{ k: '空指针', v: String(empty) }],
  )

  function visit(id) {
    if (id === null) return
    const node = byId.get(id)
    visit(node.left)
    visited.push(id)
    const notes = []
    if (node.left === null) {
      node.ltag = 1
      node.leftThread = pre?.id ?? null
      notes.push(`${id} 的左线索 → ${pre?.id ?? 'NULL'}`)
    }
    let line = node.left === null ? 5 : 8
    if (pre && pre.right === null) {
      pre.rtag = 1
      pre.thread = id
      notes.push(`${pre.id} 的右线索 → ${id}`)
      line = 9
    } else if (pre) {
      notes.push(`保留 ${pre.id} 的右孩子 ${pre.right}`)
    }
    const note = notes.join('，')
    r.add(line, `中序访问 ${id}。${note}。`, snapshot(note, id), [
      { k: 'p', v: String(id) },
      { k: 'pre', v: String(pre?.id ?? 'NULL') },
      { k: 'p.ltag', v: String(node.ltag ?? 0) },
      { k: 'pre.rtag', v: pre ? String(pre.rtag ?? 0) : '—' },
    ])
    pre = node
    visit(node.right)
  }
  visit(root)
  pre.rtag = 1
  pre.thread = null
  r.add(
    18,
    `末节点 ${pre.id} 的后继为空。遍历时结合孩子边和线索，中序为 ${visited.join(' → ')}。`,
    snapshot('首节点无前驱，末节点无后继', pre.id),
    [
      { k: 'pre.rtag', v: '1' },
      { k: '后继', v: 'NULL' },
      {
        k: '非空线索',
        v: String(
          nodes.filter((n) => n.leftThread != null).length +
            nodes.filter((n) => n.thread != null).length,
        ),
      },
    ],
  )
  return r.frames
}

/* ==================== AVL ==================== */
const avlCode = [
  '// AVL：任一节点 |平衡因子| ≤ 1，超了就旋转',
  'int BF(BiTree T) { return Height(T->lchild) - Height(T->rchild); }',
  '',
  'BiTree Insert(BiTree T, int key) {',
  '    if (!T) return NewNode(key);          // 找到空位，建新节点',
  '    if (key < T->data) T->lchild = Insert(T->lchild, key);',
  '    else               T->rchild = Insert(T->rchild, key);',
  '    UpdateHeight(T);                      // 回溯时更新高度',
  '    return Rebalance(T);                  // 顺便修平衡',
  '}',
  '',
  'BiTree RotateLL(BiTree A) {               // 左孩子的左边太高',
  '    BiTree B = A->lchild;',
  '    A->lchild = B->rchild;',
  '    B->rchild = A;',
  '    UpdateHeight(A); UpdateHeight(B);',
  '    return B;                             // B 上位成为新根',
  '}',
  '',
  'BiTree RotateRR(BiTree A) {               // 镜像：右孩子的右边太高',
  '    BiTree B = A->rchild;',
  '    A->rchild = B->lchild;',
  '    B->lchild = A;',
  '    UpdateHeight(A); UpdateHeight(B);',
  '    return B;',
  '}',
  '',
  '// LR / RL：先转孩子，再转失衡节点',
  '',
  'BiTree RotateLR(BiTree T) {',
  '    T->lchild = RotateRR(T->lchild); // 左旋左孩子',
  '    return RotateLL(T); // 右旋失衡点',
  '}',
  '',
  'BiTree RotateRL(BiTree T) {',
  '    T->rchild = RotateLL(T->rchild); // 右旋右孩子',
  '    return RotateRR(T); // 左旋失衡点',
  '}',
  '',
  'BiTree Rebalance(BiTree T) {',
  '    if (BF(T) > 1)',
  '        return BF(T->lchild) >= 0 ? RotateLL(T) : RotateLR(T);',
  '    if (BF(T) < -1)',
  '        return BF(T->rchild) <= 0 ? RotateRR(T) : RotateRL(T);',
  '    return T;',
  '}',
]

function buildAvl(vals) {
  const r = recorder()
  const seqVals = vals

  let seq = 0
  let root = null

  const node = (val) => ({ id: (seq += 1), val, left: null, right: null, h: 1 })

  const H = (n) => (n ? n.h : 0)
  const BF = (n) => (n ? H(n.left) - H(n.right) : 0)
  const upd = (n) => {
    if (!n) return
    n.h = 1 + Math.max(H(n.left), H(n.right))
  }

  // 递归回溯尚未更新祖先的缓存高度，画面按当前连线重新计算。
  const height = (n) => (n ? 1 + Math.max(height(n.left), height(n.right)) : 0)
  const collect = ({ active = null, note }) => {
    const nodes = []
    const hint = []
    const walk = (n) => {
      if (!n) return
      const balance = height(n.left) - height(n.right)
      nodes.push({
        id: n.id,
        val: String(n.val),
        left: n.left?.id ?? null,
        right: n.right?.id ?? null,
        balance,
      })
      hint.push({ id: n.id, text: `BF=${balance}` })
      walk(n.left)
      walk(n.right)
    }
    walk(root)
    return { kind: 'tree', avl: true, nodes, root: root?.id ?? null, active, path: [], hint, note }
  }

  const vv = (extra) => [
    { k: '节点数', v: String(seq) },
    { k: '树高', v: String(height(root)) },
    { k: '根', v: root ? String(root.val) : '—' },
    ...(extra || []),
  ]

  const rotRight = (A) => {
    const B = A.left
    A.left = B.right
    B.right = A
    upd(A)
    upd(B)
    return B
  }
  const rotLeft = (A) => {
    const B = A.right
    A.right = B.left
    B.left = A
    upd(A)
    upd(B)
    return B
  }

  // attach 在记录前接回整棵树，根旋转和内部子树旋转都不能丢节点。
  const insert = (T, val, depth, attach) => {
    if (!T) {
      const fresh = node(val)
      attach(fresh)
      r.add(
        4,
        `走到空位，建新节点 ${val}，高度为 1，平衡因子为 0。`,
        collect({ active: fresh.id, note: `插入 ${val}` }),
        vv([
          { k: '插入', v: String(val) },
          { k: '深度', v: String(depth) },
        ]),
      )
      return
    }

    const side = val < T.val ? 'left' : 'right'
    insert(T[side], val, depth + 1, (child) => {
      T[side] = child
    })
    upd(T)
    const bf = BF(T)
    r.add(
      7,
      `回溯到 ${T.val}，更新高度为 ${T.h}。平衡因子 BF = 左高 ${H(T.left)} − 右高 ${H(T.right)} = ${bf}。`,
      collect({ active: T.id, note: `${T.val} 的高度 = ${T.h}，BF = ${bf}` }),
      vv([
        { k: '当前节点', v: String(T.val) },
        { k: 'BF', v: String(bf) },
      ]),
    )
    if (Math.abs(bf) <= 1) return

    const leftHeavy = bf > 1
    const child = leftHeavy ? T.left : T.right
    const kind = leftHeavy ? (BF(child) >= 0 ? 'LL' : 'LR') : BF(child) <= 0 ? 'RR' : 'RL'
    const double = kind[0] !== kind[1]
    const pivotId = double ? (leftHeavy ? child.right : child.left).id : child.id
    const adjustment = { kind, pivotId, steps: double ? 2 : 1 }
    r.add(
      8,
      `${T.val} 的 BF = ${bf}，绝对值超过 1。${leftHeavy ? '左' : '右'}孩子 ${child.val} 的 BF = ${BF(child)}，判定为 ${kind} 型失衡，需${double ? '先转孩子，再转失衡节点' : '单旋'}。`,
      {
        ...collect({ active: T.id, note: `${kind} 型失衡 · ${T.val} 的 BF = ${bf}` }),
        adjustment,
      },
      vv([
        { k: '类型', v: kind },
        { k: '旋转次数', v: double ? '2' : '1' },
      ]),
    )

    if (double) {
      const pivot = leftHeavy ? rotLeft(child) : rotRight(child)
      if (leftHeavy) T.left = pivot
      else T.right = pivot
      const move = leftHeavy ? '左旋' : '右旋'
      r.add(
        leftHeavy ? 30 : 35,
        `${kind} 型第一步，先对${leftHeavy ? '左' : '右'}孩子 ${child.val} ${move}，${pivot.val} 接替它成为 ${T.val} 的${leftHeavy ? '左' : '右'}孩子。`,
        {
          ...collect({ active: pivot.id, note: `${kind} 第一步，${child.val} ${move}` }),
          adjustment,
          rotation: { step: 1, from: child.id, to: pivot.id, direction: move },
        },
        vv([{ k: '步骤', v: '1 / 2' }]),
      )
    }

    const next = leftHeavy ? rotRight(T) : rotLeft(T)
    attach(next)
    const line = { LL: 16, RR: 24, LR: 31, RL: 36 }[kind]
    const direction = leftHeavy ? '右旋' : '左旋'
    r.add(
      line,
      `${kind} 型${double ? '第二步' : '单旋'}，对 ${T.val} ${direction}。${next.val} 成为该子树的新根，${T.val} 成为它的${leftHeavy ? '右' : '左'}孩子。`,
      {
        ...collect({ active: next.id, note: `${kind} ${direction}完成，子树根为 ${next.val}` }),
        adjustment,
        rotation: { step: adjustment.steps, from: T.id, to: next.id, direction },
      },
      vv([{ k: '子树新根', v: String(next.val) }]),
    )
  }

  r.add(
    1,
    `平衡因子为左高减右高。依次插入 ${seqVals.join('、')}，每次插入完成后，各节点的平衡因子绝对值都应不超过 1。`,
    collect({ note: '空树开始' }),
    vv([{ k: '待插入', v: seqVals.join(',') }]),
  )
  for (const key of seqVals)
    insert(root, key, 0, (next) => {
      root = next
    })
  r.add(
    1,
    `完成插入，共 ${seq} 个节点，树高 ${H(root)}。检查各节点的平衡因子，绝对值均不超过 1。`,
    collect({ note: `完成，树高 ${H(root)}，所有节点 |BF| ≤ 1` }),
    vv([{ k: '结论', v: '满足 AVL 平衡条件' }]),
  )
  return r.frames
}

export const treeDemos = {
  'tree-binary-link': {
    code: binaryTraversal().code,
    ...treeLesson(fullTree, (tree) => binaryTraversal('in', tree).frames),
  },
  'tree-bst': {
    code: bstCode,
    extendedCode: bstSearchCode,
    def: [50, 30, 70, 20, 40, 60, 80],
    input: '50,30,70,20,40,60,80',
    ...withIntegerInput(buildBst, 8, { unique: true }),
  },
  'tree-huffman': {
    code: huffCode,
    def: [5, 29, 7, 8, 14, 23, 3, 11],
    input: '5,29,7,8,14,23,3,11',
    ...withIntegerInput(buildHuffman, MAX_HUFFMAN_WEIGHTS, {
      minItems: 2,
      nonNegative: true,
      limitSum: true,
    }),
  },
  'tree-threaded': {
    code: threadCode,
    ...treeLesson(threadTree, buildThread),
  },
  'tree-avl': {
    code: avlCode,
    def: [30, 20, 10, 50, 70, 25, 5],
    input: '30,20,10,50,70,25,5',
    ...withIntegerInput(buildAvl, 8, { unique: true }),
  },
}
