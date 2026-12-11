/**
 * 树结构 · 5 个：二叉树链式存储 / 二叉排序树 / 哈夫曼树 / 线索二叉树 / AVL
 */
import { withIntegerInput, recorder, arrState } from './_util'

const mkTree = (nodes, root, extra = {}) => ({
  kind: 'tree',
  nodes: nodes.map((n) => ({ ...n })),
  root,
  visited: [],
  path: [],
  active: null,
  ...extra,
})

/* ==================== 二叉树-链式存储（中序遍历） ==================== */
const binaryCode = [
  'typedef struct BiTNode {',
  '    ElemType data;',
  '    struct BiTNode *lchild, *rchild;',
  '} BiTNode, *BiTree;',
  '',
  '// 中序遍历：左 → 根 → 右',
  'void InOrder(BiTree T) {',
  '    if (T == NULL) return;',
  '    InOrder(T->lchild);     // ① 递归左子树',
  '    visit(T);               // ② 访问根',
  '    InOrder(T->rchild);     // ③ 递归右子树',
  '}',
]

function buildBinaryTree() {
  const r = recorder()
  const nodes = [
    { id: 1, val: 1, left: 2, right: 3 },
    { id: 2, val: 2, left: 4, right: 5 },
    { id: 3, val: 3, left: 6, right: 7 },
    { id: 4, val: 4, left: null, right: null },
    { id: 5, val: 5, left: null, right: null },
    { id: 6, val: 6, left: null, right: null },
    { id: 7, val: 7, left: null, right: null },
  ]
  const visited = []
  const path = []

  const st = (note, active) =>
    mkTree(nodes, 1, { visited: visited.slice(), path: path.slice(), active, note })

  r.add(0, '一个满二叉树，7 个节点。链式存储就是每个节点存 data 加两个指针，lchild 和 rchild 指向左右孩子。', st('根节点 1'), [
    { k: '节点数', v: '7' },
    { k: '高度', v: '3' },
  ])

  const seq = []
  function inorder(id, depth) {
    if (id == null) return
    const n = nodes.find((x) => x.id === id)
    path.push(id)
    r.add(8, `进入节点 ${n.val}，先不管它，递归它的左子树${n.left == null ? '（左孩子为空，立刻返回）' : ''}。`, st(
      `InOrder(${n.val})：先走左`, id
    ), [{ k: '当前', v: String(n.val) }, { k: '递归深度', v: String(depth + 1) }])

    inorder(n.left, depth + 1)

    visited.push(id)
    seq.push(n.val)
    r.add(9, `左子树回来了，现在访问根节点 ${n.val}，把它加进序列。`, st(`visit(${n.val})　序列：${seq.join(' → ')}`, id), [
      { k: '序列', v: seq.join(',') },
      { k: '已访问', v: String(visited.length) },
    ])

    inorder(n.right, depth + 1)
    path.pop()
  }
  inorder(1, 0)

  r.add(10, `遍历结束，中序序列是 ${seq.join(' → ')}。递归的本质是「一直往左钻，钻不动了才处理自己，再处理右边」。`, st(
    '全部访问完毕', null
  ), [{ k: '中序序列', v: seq.join(',') }])

  return r.frames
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

function buildBst(seq) {
  const r = recorder()
  const nodes = []
  let nextId = 1

  const st = (note, active, path = []) =>
    mkTree(nodes, nodes.length ? nodes[0].id : null, { active, path: path.slice(), note })

  r.add(1, `依次插入 ${seq.join(', ')}。规则只有一条：比当前节点小就往左走，大就往右走，走到空位就插在那里。`, {
    kind: 'tree',
    nodes: [],
    root: null,
    note: '空树',
  }, [{ k: '插入序列', v: seq.join(',') }])

  seq.forEach((v) => {
    if (!nodes.length) {
      nodes.push({ id: nextId++, val: v, left: null, right: null })
      r.add(3, `插入 ${v}：树是空的，直接当根节点。`, st(`插入 ${v} 作为根`, nodes[0].id), [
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
      if (v < cur.val) {
        if (cur.left == null) {
          const id = nextId++
          nodes.push({ id, val: v, left: null, right: null })
          cur.left = id
          r.add(8, `插入 ${v}：${v} < ${cur.val} 往左走，左孩子是空的，插在这里。比了 ${cmp} 次。`, st(
            `${v} < ${cur.val} → 成为左孩子`, id, path
          ), [{ k: '插入', v: String(v) }, { k: '比较次数', v: String(cmp) }])
          break
        }
        cur = nodes.find((n) => n.id === cur.left)
      } else {
        if (cur.right == null) {
          const id = nextId++
          nodes.push({ id, val: v, left: null, right: null })
          cur.right = id
          r.add(9, `插入 ${v}：${v} > ${cur.val} 往右走，右孩子是空的，插在这里。比了 ${cmp} 次。`, st(
            `${v} > ${cur.val} → 成为右孩子`, id, path
          ), [{ k: '插入', v: String(v) }, { k: '比较次数', v: String(cmp) }])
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
  r.add(1, `全部插入完成。中序遍历得到 ${inOrder.join('、')}，结果有序。`, st(
    '中序遍历即有序序列', null
  ), [{ k: '节点数', v: String(nodes.length) }, { k: '中序', v: inOrder.join(',') }])

  return r.frames
}

/* ==================== 哈夫曼树 ==================== */
const huffCode = [
  '// 哈夫曼树：每次取两个最小权值合并',
  'void CreateHuffman(HuffmanTree &HT, int w[], int n) {',
  '    for (int i = 1; i <= 2 * n - 1; i++) {   // 初始化',
  '        HT[i].parent = HT[i].lchild = HT[i].rchild = 0;',
  '        if (i <= n) HT[i].weight = w[i];',
  '    }',
  '    for (int i = n + 1; i <= 2 * n - 1; i++) {',
  '        Select(HT, i - 1, s1, s2);           // 选两个双亲为 0 且权最小的',
  '        HT[s1].parent = i; HT[s2].parent = i;',
  '        HT[i].lchild = s1; HT[i].rchild = s2;',
  '        HT[i].weight = HT[s1].weight + HT[s2].weight;',
  '    }',
  '}',
  '// 最后一次合并得到哈夫曼树的根。',
]

const MAX_HUFFMAN_WEIGHTS = 8

function buildHuffman(weights) {
  const r = recorder()
  let pool = weights.map((w, index) => ({ id: String.fromCharCode(97 + index), w }))
  let nodeId = 1

  const st = (note, hi = []) =>
    arrState(pool.map((p) => p.w), {
      note,
      bars: true,
      highlight: hi,
      markers: pool.map((p, k) => ({ i: k, label: p.id, tone: 'gold' })),
    })

  r.add(1, `${weights.length} 个字符的权值是 ${weights.join(', ')}。哈夫曼树的目标：让权值大的离根近，权值小的离根远，这样加权路径长度最短。`, st(
    `初始：${weights.length} 棵只有一个节点的树`
  ), [{ k: '节点数', v: String(weights.length) }, { k: 'WPL', v: '待计算' }])

  while (pool.length > 1) {
    const sorted = pool.map((p, k) => ({ ...p, k })).sort((a, b) => a.w - b.w)
    const a = sorted[0]
    const b = sorted[1]

    r.add(7, `挑出最小的两个：${a.id}(${a.w}) 和 ${b.id}(${b.w})，合并成新节点，权值 ${a.w + b.w}。`, st(
      `合并 ${a.w} + ${b.w} = ${a.w + b.w}`,
      [a.k, b.k]
    ), [{ k: '合并', v: `${a.w}+${b.w}` }, { k: '新权值', v: String(a.w + b.w) }])

    const newId = `n${nodeId++}`
    pool = pool.filter((p) => p.id !== a.id && p.id !== b.id)
    pool.push({ id: newId, w: a.w + b.w })
  }

  r.add(13, `只剩一个节点，权值 ${pool[0].w}，哈夫曼树建成。每个字符的编码就是根到它的路径：左边记 0，右边记 1。`, arrState([pool[0].w], {
    note: `根权值 = ${pool[0].w}（所有叶子权值之和）`,
    bars: true,
    sorted: [0],
  }), [{ k: '根权值', v: String(pool[0].w) }, { k: '编码方式', v: '左 0 右 1' }])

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
]

function buildThread() {
  const r = recorder()
  const nodes = [
    { id: 1, val: 1, left: 2, right: 3 },
    { id: 2, val: 2, left: 4, right: 5 },
    { id: 3, val: 3, left: null, right: 6 },
    { id: 4, val: 4, left: null, right: null },
    { id: 5, val: 5, left: null, right: null },
    { id: 6, val: 6, left: null, right: null },
  ]
  const inorder = [4, 2, 5, 1, 3, 6]

  const st = (note, active, threads = {}) =>
    mkTree(
      nodes.map((n) => ({ ...n, thread: threads[n.id] ?? null })),
      1,
      { active, note, visited: [] }
    )

  r.add(1, '这棵树有 5 个空指针（4、5、6 的左右孩子，3 的左孩子）。线索化就是把这些浪费的空指针改指向前驱或后继。', st(
    '线索化之前：空指针全浪费了', null
  ), [{ k: '节点数', v: '6' }, { k: '空指针', v: '5' }])

  const threads = {}
  inorder.forEach((id, k) => {
    const n = nodes.find((x) => x.id === id)
    if (k > 0) {
      const preId = inorder[k - 1]
      const pre = nodes.find((x) => x.id === preId)
      const preHasRight = pre.right != null
      if (!preHasRight) threads[preId] = id
      r.add(9, `处理 ${n.val}：它的中序前驱是 ${pre.val}。${preHasRight ? `${pre.val} 有右孩子，不用线索化。` : `把 ${pre.val} 的空右指针改成指向 ${n.val}——这就是后继线索。`}`, st(
        `${pre.val} 的右线索 → ${n.val}`, id, threads
      ), [{ k: '当前', v: String(n.val) }, { k: '前驱', v: String(pre.val) }])
    } else {
      r.add(4, `中序遍历第一个节点是 ${n.val}，它没有前驱，所以左指针保持空。`, st(
        `${n.val} 是第一个，无前驱`, id, threads
      ), [{ k: '第一个', v: String(n.val) }])
    }
  })

  r.add(14, `线索化完成。现在顺着右线索走就能中序遍历，不需要栈也不需要递归——这就是线索二叉树省掉的那个 O(n) 空间。`, st(
    '顺着线索可线性遍历，无需栈', null, threads
  ), [{ k: '线索数', v: String(Object.keys(threads).length) }])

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
  '    return B;',
  '}',
  '',
  '// LR / RL：先转孩子，再转失衡节点',
  '',
  'BiTree RotateLR(BiTree T) {',
  '    T->lchild = RotateRR(T->lchild);',
  '    return RotateLL(T);',
  '}',
  '',
  'BiTree RotateRL(BiTree T) {',
  '    T->rchild = RotateLL(T->rchild);',
  '    return RotateRR(T);',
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

  const collect = (opts = {}) => {
    const nodes = []
    const walk = (n) => {
      if (!n) return
      nodes.push({
        id: n.id,
        val: String(n.val),
        left: n.left ? n.left.id : null,
        right: n.right ? n.right.id : null,
      })
      walk(n.left)
      walk(n.right)
    }
    walk(root)
    const hints = []
    nodes.forEach((nd) => {
      const src = findById(root, nd.id)
      if (src) hints.push({ id: nd.id, text: `BF=${BF(src)}` })
    })
    return {
      kind: 'tree',
      nodes,
      root: root ? root.id : null,
      active: opts.active ?? null,
      path: opts.path || [],
      hint: opts.allBf === false ? opts.hint || [] : hints,
      note: opts.note || '',
    }
  }

  function findById(n, id) {
    if (!n) return null
    if (n.id === id) return n
    return findById(n.left, id) || findById(n.right, id)
  }

  const vv = (extra) => [
    { k: '节点数', v: String(seq) },
    { k: '树高', v: String(H(root)) },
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

  const insert = (T, val, depth) => {
    if (!T) {
      const fresh = node(val)
      r.add(5, `走到空位，建新节点 ${val}（高度 1）。AVL 的插入和普通 BST 一样先按大小往下找位置，区别在回溯的路上要顺手修平衡。`, collect({
        active: fresh.id,
        note: `插入 ${val}`,
        allBf: false,
        hint: [{ id: fresh.id, text: `BF=0` }],
      }), vv([{ k: '插入', v: String(val) }, { k: '深度', v: String(depth) }]))
      return fresh
    }

    if (val < T.val) T.left = insert(T.left, val, depth + 1)
    else T.right = insert(T.right, val, depth + 1)

    upd(T)
    r.add(8, `回溯到 ${T.val}，更新它的高度为 ${T.h}（取左右孩子高度的较大值 +1）。现在算平衡因子 BF = 左高 ${H(T.left)} − 右高 ${H(T.right)} = ${BF(T)}。`, collect({
      active: T.id,
      note: `${T.val} 的高度 = ${T.h}，BF = ${BF(T)}`,
      allBf: false,
      hint: [{ id: T.id, text: `BF=${BF(T)}` }],
    }), vv([{ k: '当前节点', v: String(T.val) }, { k: 'BF', v: String(BF(T)) }]))

    const bf = BF(T)
    if (Math.abs(bf) <= 1) return T

    /* 失衡：判断类型并旋转 */
    const kind = bf > 1 ? (val < T.left.val ? 'LL' : 'LR') : val > T.right.val ? 'RR' : 'RL'

    r.add(9, `${T.val} 的 |BF| = ${Math.abs(bf)} > 1，失衡。新节点插在${bf > 1 ? '左' : '右'}子树的${kind === 'LL' ? '左' : kind === 'RR' ? '右' : kind === 'LR' ? '右' : '左'}边，所以是 ${kind} 型。${kind.length === 2 && kind[0] !== kind[1] ? '两边方向不一致，要先转孩子再转自己。' : '方向一致，一次旋转就够。'}`, collect({
      active: T.id,
      note: `${kind} 型失衡：${T.val} 的 BF = ${bf}`,
    }), vv([{ k: '类型', v: kind }, { k: '旋转次数', v: kind === 'LL' || kind === 'RR' ? '1' : '2' }]))

    if (kind === 'LL') {
      const nb = rotRight(T)
      r.add(12, `LL 型：对 ${T.val} 右旋。${nb.val} 上位，${T.val} 降为它的右孩子，${nb.val} 原来的右子树挂到 ${T.val} 的左边。一次旋转，高度回到 ${nb.h}。`, collect({
        active: nb.id,
        note: `LL 右旋：${nb.val} 上位`,
      }), vv([{ k: '新根', v: String(nb.val) }]))
      return nb
    }
    if (kind === 'RR') {
      const nb = rotLeft(T)
      r.add(20, `RR 型：对 ${T.val} 左旋。${nb.val} 上位，${T.val} 降为它的左孩子。这是 LL 的镜像，代码只差方向。`, collect({
        active: nb.id,
        note: `RR 左旋：${nb.val} 上位`,
      }), vv([{ k: '新根', v: String(nb.val) }]))
      return nb
    }
    if (kind === 'LR') {
      T.left = rotLeft(T.left)
      r.add(29, `LR 型第一步：先对左孩子 ${T.left ? T.left.val : ''} 左旋，把「><」掰成「//」，形态统一成 LL。`, collect({
        active: T.id,
        note: 'LR 第一步：先转孩子',
      }), vv([{ k: '步骤', v: '1 / 2' }]))
      const nb = rotRight(T)
      r.add(30, `LR 型第二步：再对 ${T.val} 右旋。两次旋转后 ${nb.val} 上位，两边高度都回到 ${nb.h - 1}，平衡恢复。`, collect({
        active: nb.id,
        note: `LR 两次旋转完成：${nb.val} 上位`,
      }), vv([{ k: '新根', v: String(nb.val) }]))
      return nb
    }
    /* RL */
    T.right = rotRight(T.right)
    r.add(34, `RL 型第一步：先对右孩子 ${T.right ? T.right.val : ''} 右旋，把「<>」掰成「\\\\」，形态统一成 RR。`, collect({
      active: T.id,
      note: 'RL 第一步：先转孩子',
    }), vv([{ k: '步骤', v: '1 / 2' }]))
    const nb = rotLeft(T)
    r.add(35, `RL 型第二步：再对 ${T.val} 左旋。两次旋转完成，${nb.val} 上位。四种情况处理完，AVL 的任何插入都逃不出这四类。`, collect({
      active: nb.id,
      note: `RL 两次旋转完成：${nb.val} 上位`,
    }), vv([{ k: '新根', v: String(nb.val) }]))
    return nb
  }

  r.add(1, `AVL 的规则只有一条：任一节点的平衡因子（左高 − 右高）绝对值不超过 1。超过就旋转，而失衡只有 LL / RR / LR / RL 四种。依次插入 ${seqVals.join('、')}，看它怎么一路自我修复。`, collect({
    note: '空树开始',
    allBf: false,
    hint: [],
  }), vv([{ k: '待插入', v: seqVals.join(',') }]))

  seqVals.forEach((key) => {
    root = insert(root, key, 0)
    root.h = 1 + Math.max(H(root.left), H(root.right))
  })

  r.add(1, `结束：${seq} 个节点，树高 ${H(root)}，每个节点的 |BF| 都不超过 1。这就是 AVL 的代价与收益——插入时多花旋转的成本，换来查找永远 O(log n)，最坏情况不会退化成链表。`, collect({
    note: `完成：树高 ${H(root)}，所有节点 |BF| ≤ 1`,
  }), vv([{ k: '结论', v: '严格平衡' }]))

  return r.frames
}


export const treeDemos = {
  'tree-binary-link': {
    code: binaryCode,
    def: [],
    input: '',
    noInput: true,
    build: () => buildBinaryTree(),
  },
  'tree-bst': {
    code: bstCode,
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
      maxValue: Math.floor(Number.MAX_SAFE_INTEGER / MAX_HUFFMAN_WEIGHTS),
    }),
  },
  'tree-threaded': {
    code: threadCode,
    def: [],
    input: '',
    noInput: true,
    build: () => buildThread(),
  },
  'tree-avl': {
    code: avlCode,
    def: [30, 20, 10, 50, 70, 25, 5],
    input: '30,20,10,50,70,25,5',
    ...withIntegerInput(buildAvl, 8, { unique: true }),
  },
}
