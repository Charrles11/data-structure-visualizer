/**
 * 查找 · 7 个：顺序查找（乱序/有序）/ 折半查找 / 红黑树 / B树 / 哈希（拉链、开放定址）
 */
import { withIntegerInput, recorder, arrState, mk } from './_util'

/* ==================== 顺序查找-乱序表 ==================== */
const unsortedCode = [
  '// 顺序查找：从头到尾逐个比对',
  'int Search_Seq(SSTable ST, ElemType key) {',
  '    ST.elem[0] = key;               // 哨兵：省掉 i >= 0 的判断',
  '    int i;',
  '    for (i = ST.length; ST.elem[i] != key; --i);',
  '    return i;                       // 返回 0 表示没找到',
  '}',
  '',
  '// 平均查找长度 ASL = (n + 1) / 2',
]

function buildSeqUnsorted() {
  const r = recorder()
  const arr = [38, 12, 65, 27, 90, 5, 43]
  const key = 27

  const st = (i, done = [], extra = {}) =>
    arrState(arr, {
      note: `查找 ${key}　　已比较 ${i + 1} 次`,
      highlight: i >= 0 && i < arr.length ? [i] : [],
      sorted: done,
      markers: i >= 0 && i < arr.length ? [mk(i, 'i', 'gold')] : [],
      ...extra,
    })

  r.add(2, `在乱序表 ${arr.join(', ')} 里找 ${key}。乱序意味着没有任何规律可用，只能一个一个看。`, st(-1), [
    { k: 'key', v: String(key) },
    { k: '表长', v: String(arr.length) },
  ])

  for (let i = 0; i < arr.length; i += 1) {
    const hit = arr[i] === key
    r.add(4, `比对第 ${i + 1} 个元素 ${arr[i]}：${hit ? `就是它，返回下标 ${i}。` : '不是，继续往后。'}`, st(i, Array.from({ length: i }, (_, k) => k)), [
      { k: 'i', v: String(i) },
      { k: '比较次数', v: String(i + 1) },
    ])
    if (hit) {
      r.add(5, `找到了，下标 ${i}。总共比了 ${i + 1} 次。顺序查找的平均查找长度是 (n+1)/2 = ${((arr.length + 1) / 2).toFixed(1)}，也就是平均要翻一半表。`, st(i), [
        { k: '结果', v: `下标 ${i}` },
        { k: 'ASL', v: `${((arr.length + 1) / 2).toFixed(1)}` },
      ])
      break
    }
  }

  return r.frames
}

/* ==================== 顺序查找-有序表 ==================== */
const sortedCode = [
  '// 有序表的顺序查找：遇到更大的就可以提前结束',
  'int Search_Ordered(SSTable ST, ElemType key) {',
  '    for (int i = 1; i <= ST.length; i++) {',
  '        if (ST.elem[i] == key) return i;       // 找到',
  '        if (ST.elem[i] > key) return 0;        // 已经更大，后面不可能有',
  '    }',
  '    return 0;',
  '}',
]

function buildSeqSorted() {
  const r = recorder()
  const arr = [5, 12, 27, 38, 43, 65, 90]
  const key = 30

  const st = (i, done = []) =>
    arrState(arr, {
      note: `查找 ${key}　　已比较 ${i + 1} 次`,
      highlight: i >= 0 && i < arr.length ? [i] : [],
      sorted: done,
      markers: i >= 0 && i < arr.length ? [mk(i, 'i', 'gold')] : [],
    })

  r.add(1, `在有序表 ${arr.join(', ')} 里找 ${key}。表有序就多了一个信息：一旦遇到比 key 大的元素，后面的全部更大，可以直接停。`, st(-1), [
    { k: 'key', v: String(key) },
    { k: '有序', v: '是' },
  ])

  for (let i = 0; i < arr.length; i += 1) {
    if (arr[i] === key) {
      r.add(3, `第 ${i + 1} 个就是 ${key}，返回下标 ${i}。`, st(i, Array.from({ length: i }, (_, k) => k)))
      break
    }
    if (arr[i] > key) {
      r.add(4, `${arr[i]} > ${key}，查找失败。关键点：只比了 ${i + 1} 次就停了，后面 3 个元素根本不用看。`, st(i, Array.from({ length: i }, (_, k) => k)))
      r.add(6, `失败情况下，有序表平均只要比 (n+1)/2 次就能判定不存在，比乱序表的 n 次少一半。这点优势在数据量大时很明显。`, st(-1, arr.map((_, k) => k)), [
        { k: '比较次数', v: String(i + 1) },
        { k: '省下', v: `${arr.length - i - 1} 次` },
      ])
      break
    }
    r.add(3, `${arr[i]} < ${key}，还没到，继续。`, st(i, Array.from({ length: i }, (_, k) => k)))
  }

  return r.frames
}

/* ==================== 折半查找 ==================== */
const binCode = [
  '// 折半查找：每次砍掉一半区间',
  'int Binary_Search(SSTable L, ElemType key) {',
  '    int low = 0, high = L.length - 1, mid;',
  '    while (low <= high) {',
  '        mid = (low + high) / 2;',
  '        if (L.elem[mid] == key) return mid;      // 找到',
  '        else if (L.elem[mid] > key)',
  '            high = mid - 1;                      // 去左半区',
  '        else',
  '            low = mid + 1;                       // 去右半区',
  '    }',
  '    return -1;',
  '}',
]

function buildBinarySearch() {
  const r = recorder()
  const arr = [7, 11, 18, 25, 33, 41, 52, 66, 79, 88]
  const key = 41
  let low = 0
  let high = arr.length - 1
  let count = 0
  const range = () => `[${low}, ${high}]`
  const record = (line, desc, note, mid, result) => {
    const active = mid !== undefined && low <= mid && mid <= high
    r.add(line, desc, arrState(arr, {
      low, high, mid, note,
      excluded: arr.map((_, i) => i).filter(i => i < low || i > high),
      markers: low <= high ? [mk(low, 'low', 'pri'), mk(high, 'high', 'gold')] : [],
      highlight: active ? [mid] : [],
    }), [
      { k: 'low', v: String(low) }, { k: 'high', v: String(high) },
      ...(mid === undefined ? [] : [{ k: 'mid', v: String(mid) }]),
      { k: '比较次数', v: String(count) },
      ...(result === undefined ? [] : [{ k: '结果', v: String(result) }]),
    ])
  }

  record(2, `在升序数组中查找 ${key}。初始闭区间为 ${range()}，两端都参与查找。`, `查找 ${key}，区间 ${range()}`)
  while (low <= high) {
    const mid = Math.floor((low + high) / 2)
    count += 1
    record(4, `第 ${count} 次比较，mid = ⌊(${low} + ${high}) / 2⌋ = ${mid}，取出 ${arr[mid]} 与 ${key} 比较。`,
      `mid = ${mid}，比较 ${arr[mid]} 与 ${key}`, mid)
    if (arr[mid] === key) {
      record(5, `${arr[mid]} == ${key}，命中下标 ${mid}，返回 mid。`, `命中下标 ${mid}`, mid, mid)
      record(5, `查找成功，共比较 ${count} 次，返回下标 ${mid}。长度为 ${arr.length} 的有序数组最多需要比较 ${Math.ceil(Math.log2(arr.length + 1))} 次。`,
        `返回下标 ${mid}，共比较 ${count} 次`, mid, mid)
      return r.frames
    }

    const before = range()
    const size = high - low + 1
    const smaller = arr[mid] < key
    if (smaller) low = mid + 1
    else high = mid - 1
    const removed = size - (high - low + 1)
    const update = smaller ? `low = mid + 1 = ${low}` : `high = mid - 1 = ${high}`
    record(smaller ? 9 : 7, `${arr[mid]} ${smaller ? '<' : '>'} ${key}，${update}。区间 ${before} → ${range()}，含中点共排除 ${removed} 个元素。`,
      `${before} → ${range()}，排除 ${removed} 个`, mid)
  }

  record(11, '区间为空，查找失败，返回 -1。', '返回 -1', undefined, -1)
  return r.frames
}

/* ==================== 红黑树 ==================== */
const rbCode = [
  '// 红黑树：用颜色约束代替严格高度平衡',
  '// 性质：根黑、红节点的孩子必黑、各路径黑高相同',
  '// 结果：最长路径 ≤ 最短路径的 2 倍',
  '',
  'void Insert(RBTree &T, int key) {',
  '    RBNode *z = NewNode(key);        // 新节点默认染红',
  '    BSTInsert(T, z);                 // 先按 BST 规则挂到叶子',
  '    InsertFixup(T, z);               // 红红相连再修',
  '}',
  '',
  'void InsertFixup(RBTree &T, RBNode *z) {',
  '    while (z->parent->color == RED) {',
  '        if (uncle->color == RED) {        // 叔叔红：只变色',
  '            parent->color = BLACK;',
  '            uncle->color = BLACK;',
  '            grandparent->color = RED;     // 冲突上移两层',
  '            z = grandparent;',
  '        } else {                          // 叔叔黑：旋转',
  '            Rotate(T, z);                 // LL/RR/LR/RL 四种',
  '            break;',
  '        }',
  '    }',
  '    T->root->color = BLACK;               // 根永远黑',
  '}',
]

function buildRb(vals) {
  const r = recorder()
  const seqVals = vals

  let seq = 0
  let root = null
  const RR = 'R'
  const BB = 'B'

  const newNode = (val) => ({ id: (seq += 1), val, color: RR, left: null, right: null, parent: null })

  /* 把实时结构拍成帧 state：颜色 → tone，旋转中的节点染 rot */
  const snap = (note, opts = {}) => {
    const nodes = []
    const walk = (n) => {
      if (!n) return
      let tone = n.color === RR ? 'red' : 'black'
      if (opts.toneOf && opts.toneOf[n.id]) tone = opts.toneOf[n.id]
      nodes.push({
        id: n.id,
        val: String(n.val),
        left: n.left ? n.left.id : null,
        right: n.right ? n.right.id : null,
        tone,
      })
      walk(n.left)
      walk(n.right)
    }
    walk(root)
    return {
      kind: 'tree',
      nodes,
      root: root ? root.id : null,
      path: opts.path || [],
      active: opts.active ?? null,
      hint: opts.hint || [],
      note,
    }
  }

  const blackH = () => {
    /* 沿最左路径数黑节点 */
    let h = 0
    let n = root
    while (n) {
      if (n.color === BB) h += 1
      n = n.left
    }
    return h
  }
  const v = (extra) => [
    { k: '节点数', v: String(seq) },
    { k: '根', v: root ? `${root.val}(${root.color})` : '—' },
    { k: '黑高', v: String(blackH()) },
    ...(extra || []),
  ]

  const isRed = (n) => !!n && n.color === RR
  const isBlack = (n) => !n || n.color === BB

  const rotateLeft = (x) => {
    const y = x.right
    x.right = y.left
    if (y.left) y.left.parent = x
    y.parent = x.parent
    if (!x.parent) root = y
    else if (x === x.parent.left) x.parent.left = y
    else x.parent.right = y
    y.left = x
    x.parent = y
  }
  const rotateRight = (x) => {
    const y = x.left
    x.left = y.right
    if (y.right) y.right.parent = x
    y.parent = x.parent
    if (!x.parent) root = y
    else if (x === x.parent.right) x.parent.right = y
    else x.parent.left = y
    y.right = x
    x.parent = y
  }

  r.add(2, '红黑树不追求严格高度平衡，只要求「最长路径 ≤ 最短路径的 2 倍」。代价是查询略慢于 AVL，收益是插入删除的旋转次数少得多。空树开场，依次插入 ' + seqVals.join('、') + '。', snap(
    '空树开始，依次插入 ' + seqVals.join('、')
  ), v([{ k: '待插入', v: seqVals.join(',') }]))

  seqVals.forEach((key) => {
    /* ---------- 阶段一：BST 下探 ---------- */
    let p = null
    let cur = root
    const trail = []
    while (cur) {
      trail.push(cur.id)
      p = cur
      if (key < cur.val) cur = cur.left
      else cur = cur.right
    }
    r.add(6, `插入 ${key}：从根开始比，${key} ${p ? (key < p.val ? '<' : '>') + ' ' + p.val + '，往' + (key < p.val ? '左' : '右') + '走' : '树还是空的，直接当根'}。BST 的落点一定是叶子。`, snap(
      `沿 BST 下探到叶子：${trail.length ? trail.length + ' 步' : '空树'}`,
      { path: trail }
    ), v([{ k: '插入值', v: String(key) }, { k: '下探步数', v: String(trail.length) }]))

    const z = newNode(key)
    if (!p) root = z
    else if (key < p.val) p.left = z
    else p.right = z
    z.parent = p

    r.add(5, `${key} 挂到${p ? ' ' + p.val + ' 的' + (key < p.val ? '左' : '右') + '孩子' : '根位置'}上，颜色默认是红。为什么默认红？染红不改变黑高，只可能违反「红红相连」这一条，修起来只有一种冲突。`, snap(
      `插入 ${key}（红色）`,
      { toneOf: { [z.id]: 'new' }, active: z.id, path: trail }
    ), v([{ k: '插入值', v: String(key) }, { k: '新节点色', v: '红' }]))

    /* ---------- 阶段二：fixup ---------- */
    let n = z
    let guard = 0
    while (n.parent && isRed(n.parent) && guard < 8) {
      guard += 1
      const dad = n.parent
      const grand = dad.parent
      const uncle = grand ? (dad === grand.left ? grand.right : grand.left) : null

      r.add(11, `父节点 ${dad.val} 也是红的 —— 出现「红红相连」，违反性质 4。现在看叔叔（${grand ? grand.val : '无'}的另一个孩子）：${uncle ? uncle.val + ' 是' + (uncle.color === RR ? '红' : '黑') : '不存在，算黑'}。`, snap(
        `冲突：父 ${dad.val} 红，叔叔 ${uncle ? uncle.val + uncle.color : '空（黑）'}`,
        { path: [dad.id, grand ? grand.id : dad.id], active: n.id, toneOf: { [n.id]: 'new' } }
      ), v([{ k: '当前节点', v: String(n.val) }, { k: '冲突', v: '红红相连' }]))

      if (isRed(uncle)) {
        /* 情况一：叔叔红 → 变色 + 上移 */
        dad.color = BB
        uncle.color = BB
        grand.color = RR
        n = grand
        r.add(13, `叔叔是红的：不用旋转。把父 ${dad.val} 和叔叔 ${uncle.val} 都刷黑，祖父 ${grand.val} 刷红。这样这一层的黑高不变，但冲突被推到了祖父身上，继续往上查。`, snap(
          '变色：父叔变黑、祖父变红，冲突上移',
          { active: n.id, path: [n.id] }
        ), v([{ k: '处理后', v: '冲突上移到 ' + n.val }]))
      } else {
        /* 情况二：叔叔黑 → 旋转 */
        let y = n
        if (dad === grand.left && n === dad.right) {
          r.add(17, `叔叔是黑的，且 ${n.val} 是父的右孩子 —— 这是 LR 型。先对父 ${dad.val} 左旋，把它掰成 LL 型，再统一处理。`, snap(
            'LR 型：先对父左旋',
            { active: dad.id, path: [dad.id, n.id], toneOf: { [dad.id]: 'rot' } }
          ), v([{ k: '形态', v: 'LR' }]))
          rotateLeft(dad)
          y = dad
          r.add(17, `左旋后 ${n.val} 顶到父的位置，${dad.val} 变成它的左孩子，形态变成 LL 型。`, snap(
            'LR → LL，形态统一了',
            { active: n.id, path: [n.id], toneOf: { [n.id]: 'rot' } }
          ), v([{ k: '形态', v: 'LL' }]))
        } else if (dad === grand.right && n === dad.left) {
          r.add(17, `叔叔是黑的，且 ${n.val} 是父的左孩子 —— 这是 RL 型。先对父 ${dad.val} 右旋，掰成 RR 型。`, snap(
            'RL 型：先对父右旋',
            { active: dad.id, path: [dad.id, n.id], toneOf: { [dad.id]: 'rot' } }
          ), v([{ k: '形态', v: 'RL' }]))
          rotateRight(dad)
          y = dad
          r.add(17, `右旋后 ${n.val} 顶上来，${dad.val} 变成右孩子，形态变成 RR 型。`, snap(
            'RL → RR，形态统一了',
            { active: n.id, path: [n.id], toneOf: { [n.id]: 'rot' } }
          ), v([{ k: '形态', v: 'RR' }]))
        }

        const g = y.parent
        const gp = g.parent
        g.color = BB
        gp.color = RR
        r.add(13, `先换色：祖父 ${gp.val} 刷红、父 ${g.val} 刷黑，保证旋转后黑高不变。`, snap(
          `换色：${gp.val} 红、${g.val} 黑`,
          { active: g.id, path: [g.id, gp.id] }
        ), v([{ k: '待旋转', v: String(gp.val) }]))

        r.add(17, `再旋转：对祖父 ${gp.val} ${g === gp.left ? '右旋' : '左旋'}。${g.val} 升上去当这一段的根，${gp.val} 降为它的${g === gp.left ? '右' : '左'}孩子。红红相连消除，且各路径黑高不变。`, snap(
          `对 ${gp.val} ${g === gp.left ? '右' : '左'}旋`,
          { active: gp.id, toneOf: { [gp.id]: 'rot' } }
        ), v([{ k: '形态', v: g === gp.left ? 'LL' : 'RR' }]))

        if (g === gp.left) rotateRight(gp)
        else rotateLeft(gp)
        n = g
        r.add(17, `旋转完成。整棵子树的黑高没变，红红冲突已消除，fixup 结束。`, snap(
          `旋转完成，冲突消除`,
          { active: g.id }
        ), v([{ k: '节点数', v: String(seq) }]))
        break
      }
    }

    /* 根必须黑 */
    if (root && root.color === RR) {
      root.color = BB
      r.add(21, `收尾：根节点 ${root.val} 是红的，刷黑。根红只影响性质 2，刷黑同时让整棵树的黑高 +1，不会破坏其他性质。`, snap(
        '根刷黑，性质 2 满足',
        { active: root.id }
      ), v([{ k: '根', v: root.val + '(B)' }]))
    } else {
      r.add(21, `检查完毕：父节点是黑的，没有红红相连；根也是黑的。插入 ${key} 不用再调整。`, snap(
        `插入 ${key} 完成，无需调整`
      ), v([{ k: '节点数', v: String(seq) }]))
    }
  })

  r.add(2, `最终这棵树有 ${seq} 个节点，黑高 ${blackH()}。任何一条从根到空叶子的路径，黑节点数都是 ${blackH()}，最长路径不超过最短的 2 倍——这就是红黑树「近似平衡」的全部含义。`, snap(
    `完成：${seq} 个节点，黑高 ${blackH()}`
  ), v([{ k: '性质', v: '全部满足' }]))

  return r.frames
}

/* ==================== B树 ==================== */
const btreeCode = [
  '// m 阶 B 树：每个节点最多 m-1 个关键字、m 棵子树',
  '// 所有叶子在同一层，树高被压到很小 —— 为磁盘设计',
  '',
  'void InsertBTree(BTree &T, int k) {',
  '    BTNode *p = T;',
  '    while (!p->leaf)                          // 一路下探到叶子',
  '        p = p->ptr[SearchInNode(p, k) + 1];',
  '    InsertKey(p, k);                          // 塞进叶子并保持有序',
  '    while (p->keynum > m - 1) {               // 关键字超限',
  '        int mid = (m + 1) / 2;',
  '        BTNode *q = Split(p, mid);            // 右半搬进新节点',
  '        if (!p->parent) {                     // 分裂的是根',
  '            T = NewRoot(p->key[mid], p, q);   // 树长高一层',
  '            break;',
  '        }',
  '        InsertKey(p->parent, p->key[mid]);    // 中间关键字上移',
  '        p->parent->ptr[..] = q;               // 新节点挂成右兄弟',
  '        p = p->parent;                        // 继续往上查',
  '    }',
  '}',
]

function buildBTree(vals) {
  const r = recorder()
  const M = 3 /* 3 阶：最多 2 个关键字，第 3 个进来就分裂 */
  const seqVals = vals

  let seq = 0
  let root = null

  const mkNode = (keys, leaf = true) => ({ id: (seq += 1), keys: keys.slice(), kids: [], leaf, parent: null })

  const allNodes = () => {
    const out = []
    const walk = (n) => {
      if (!n) return
      out.push(n)
      n.kids.forEach(walk)
    }
    walk(root)
    return out
  }

  const snap = (note, opts = {}) => {
    const nodes = allNodes().map((n) => ({
      id: n.id,
      keys: n.keys.slice(),
      val: n.keys.join('|'),
      kids: n.kids.map((k) => k.id),
      tone: opts.toneOf && opts.toneOf[n.id] ? opts.toneOf[n.id] : '',
    }))
    return {
      kind: 'tree',
      nodes,
      root: root ? root.id : null,
      path: opts.path || [],
      active: opts.active ?? null,
      note,
    }
  }

  const height = () => {
    let h = 0
    let n = root
    while (n) {
      h += 1
      n = n.kids[0] || null
    }
    return h
  }
  const totalKeys = () => allNodes().reduce((s, n) => s + n.keys.length, 0)
  const vv = (extra) => [
    { k: '阶 m', v: String(M) },
    { k: '关键字', v: String(totalKeys()) },
    { k: '树高', v: String(height()) },
    ...(extra || []),
  ]

  r.add(0, `${M} 阶 B 树：每个节点最多 ${M - 1} 个关键字、${M} 棵子树，除根以外至少 ⌈m/2⌉-1 = 1 个关键字。节点里存多个关键字，一个节点 = 一次磁盘读，这是它压树高的手段。依次插入 ${seqVals.join('、')}。`, snap(
    `空树开始，插入 ${seqVals.join('、')}`
  ), vv([{ k: '待插入', v: seqVals.join(',') }]))

  seqVals.forEach((key) => {
    /* ---------- 下探 ---------- */
    let p = root
    const trail = []
    if (!p) {
      root = mkNode([key])
      r.add(13, `树是空的，${key} 直接成为根节点。根是唯一允许只有 1 个关键字的节点。`, snap(
        `${key} 成为根`,
        { active: root.id, toneOf: { [root.id]: 'new' } }
      ), vv())
      return
    }

    while (p && !p.leaf) {
      trail.push(p.id)
      let i = 0
      while (i < p.keys.length && key > p.keys[i]) i += 1
      r.add(6, `在节点 [${p.keys.join(' | ')}] 里找 ${key} 的位置：${p.keys.join(' < ')} 逐个比，得到下标 ${i}，所以要下探到第 ${i + 1} 棵子树。节点内可以折半，但节点数少，直接扫也很便宜。`, snap(
        `[${p.keys.join('|')}] 里 ${key} 落在第 ${i + 1} 棵子树`,
        { path: trail, active: p.id }
      ), vv([{ k: '插入值', v: String(key) }]))
      const child = p.kids[i]
      if (!child) throw new Error('B 树内部节点缺少搜索路径上的子树。')
      p = child
    }

    /* ---------- 插入叶子 ---------- */
    let i = 0
    while (i < p.keys.length && key > p.keys[i]) i += 1
    p.keys.splice(i, 0, key)
    r.add(8, `落到叶子 [${p.keys.filter((x) => x !== key).join(' | ') || '空'}]，把 ${key} 按序插进去，现在是 [${p.keys.join(' | ')}]。叶子之间不互连，靠父节点的指针串起来。`, snap(
      `${key} 插入叶子 → [${p.keys.join('|')}]`,
      { path: [...trail, p.id], active: p.id, toneOf: { [p.id]: 'new' } }
    ), vv([{ k: '关键字数', v: String(p.keys.length) }]))

    /* ---------- 超限分裂 ---------- */
    while (p && p.keys.length > M - 1) {
      const mid = Math.floor((M - 1) / 2) /* 中间关键字下标 */
      const upKey = p.keys[mid]

      r.add(9, `[${p.keys.join(' | ')}] 有 ${p.keys.length} 个关键字，超过上限 ${M - 1}，必须分裂。取中间关键字 ${upKey} 作为分裂点（下标 ${mid}）。`, snap(
        `超限：${p.keys.length} > ${M - 1}，中间关键字 ${upKey}`,
        { active: p.id, toneOf: { [p.id]: 'split' } }
      ), vv([{ k: '超限', v: `${p.keys.length}/${M - 1}` }]))

      const leftKeys = p.keys.slice(0, mid)
      const rightKeys = p.keys.slice(mid + 1)
      const leftKid = p.kids.slice(0, mid + 1)
      const rightKid = p.kids.slice(mid + 1)

      const parent = p.parent

      if (!parent) {
        /* 根分裂：树长高一层 */
        const newRoot = mkNode([upKey], false)
        const rightNode = mkNode(rightKeys, p.leaf)
        p.keys = leftKeys
        p.kids = leftKid
        rightNode.kids = rightKid
        rightNode.parent = newRoot
        newRoot.kids = [p, rightNode]
        p.parent = newRoot
        rightNode.kids.forEach((k) => {
          k.parent = rightNode
        })
        p.kids.forEach((k) => {
          k.parent = p
        })
        root = newRoot
        r.add(13, `分裂的是根：${upKey} 提上去做新的根，左半 [${leftKeys.join(' | ')}] 和右半 [${rightKeys.join(' | ')}] 变成它的两个孩子。整棵树高度 +1 —— B 树只在根分裂时长高，所以所有叶子永远在同一层。`, snap(
          `根分裂：${upKey} 升为根，树高 ${height()}`,
          { active: newRoot.id, toneOf: { [newRoot.id]: 'new' } }
        ), vv([{ k: '事件', v: '根分裂' }]))
        p = newRoot
        break
      } else {
        const rightNode = mkNode(rightKeys, p.leaf)
        p.keys = leftKeys
        p.kids = leftKid
        rightNode.kids = rightKid
        rightKid.forEach((k) => {
          k.parent = rightNode
        })
        leftKid.forEach((k) => {
          k.parent = p
        })

        let pi = 0
        while (pi < parent.keys.length && upKey > parent.keys[pi]) pi += 1
        parent.keys.splice(pi, 0, upKey)
        rightNode.parent = parent
        parent.kids.splice(pi + 1, 0, rightNode)

        r.add(16, `中间关键字 ${upKey} 上移到父节点 [${parent.keys.join(' | ')}]，右半 [${rightKeys.join(' | ')}] 独立成新节点，挂成父的第 ${pi + 2} 棵子树。父节点自己也可能因此超限，所以循环继续往上。`, snap(
          `${upKey} 上移，右半独立成节点`,
          { path: trail, active: parent.id, toneOf: { [parent.id]: 'new' } }
        ), vv([{ k: '上移', v: String(upKey) }]))
        p = parent
      }
    }

    r.add(8, `插入 ${key} 结束。`, snap(
      `插入 ${key} 完成`,
      { path: trail }
    ), vv())
  })

  r.add(1, `最终 ${totalKeys()} 个关键字、树高 ${height()}。同样数量的关键字，二叉搜索树要 ${Math.ceil(Math.log2(totalKeys() + 1))} 层，B 树只要 ${height()} 层——每层一次磁盘读，这就是数据库索引用 B 树不用二叉树的原因。`, snap(
    `完成：${totalKeys()} 个关键字，树高 ${height()}`
  ), vv([{ k: '对比 BST', v: `${Math.ceil(Math.log2(totalKeys() + 1))} 层` }]))

  return r.frames
}

/* ==================== 哈希表-拉链法 ==================== */
const hashChainCode = [
  '#define m 7                       // 表长取质数，冲突更少',
  'int H(int key) { return key % m; }',
  '',
  'typedef struct HashNode {',
  '    int key;',
  '    struct HashNode *next;',
  '} HashNode, *HashTable[m];',
  '',
  'void Insert(HashTable HT, int key) {',
  '    int h = H(key);',
  '    HashNode *p = (HashNode *)malloc(sizeof(HashNode));',
  '    p->key = key;',
  '    p->next = HT[h];          // 头插进这条链',
  '    HT[h] = p;',
  '}',
]

function buildHashChain() {
  const r = recorder()
  const m = 7
  const keys = [15, 22, 8, 29, 36, 43, 12]
  const buckets = Array.from({ length: m }, (_, i) => ({ idx: i, chain: [] }))

  const st = (note, hi = -1) => ({
    kind: 'hash',
    mode: 'chain',
    m,
    buckets: buckets.map((b) => ({ idx: b.idx, chain: b.chain.slice() })),
    hi,
    note,
  })

  r.add(1, `除留余数法：H(key) = key % ${m}。表长取 ${m}。冲突不可避免（7 个桶装 7 个数，肯定有撞的），拉链法的办法是「同一个桶的元素挂成链表」。`, st(
    '7 个空桶'
  ), [{ k: 'm', v: String(m) }, { k: '装填因子', v: '0' }])

  keys.forEach((k) => {
    const h = k % m
    buckets[h].chain.unshift(k)
    r.add(12, `插入 ${k}：H(${k}) = ${k} % ${m} = ${h}，挂到 ${h} 号桶的链上。头插法，O(1)。`, st(
      `H(${k}) = ${h}`,
      h
    ), [{ k: 'key', v: String(k) }, { k: '桶', v: String(h) }])
  })

  const collisions = buckets.filter((b) => b.chain.length > 1).length
  r.add(1, `建完。7 个数只用了 ${buckets.filter((b) => b.chain.length).length} 个桶，有 ${collisions} 个桶发生冲突挂了两条以上。查找时先算桶号，再在链上找，平均 O(1 + α)。`, st(
    `装填因子 α = 7/7 = 1.0`
  ), [{ k: '冲突桶', v: String(collisions) }, { k: 'α', v: '1.0' }])

  return r.frames
}

/* ==================== 哈希表-开放定址法 ==================== */
const hashOpenCode = [
  '// 线性探测：(H(key) + i) % m，撞了就往后挪一格',
  'int Insert(int H[], int key) {',
  '    int h = key % m;',
  '    int i = 0;',
  '    while (H[(h + i) % m] != EMPTY) {',
  '        if (H[(h + i) % m] == key) return -1;   // 已存在',
  '        i++;                                     // 探测下一个',
  '        if (i == m) return -1;                   // 表满',
  '    }',
  '    H[(h + i) % m] = key;',
  '    return (h + i) % m;',
  '}',
]

function buildHashOpen() {
  const r = recorder()
  const m = 8
  const keys = [19, 14, 23, 1, 68, 20]
  const slots = new Array(m).fill('')

  const st = (note, probe = [], hi = -1) => ({
    kind: 'hash',
    mode: 'open',
    m,
    slots: slots.map((v, i) => ({ i, v, st: '' })),
    probe: probe.map((i) => ({ i, st: 'probe' })),
    hi,
    note,
  })

  r.add(1, `线性探测：H(key) = key % ${m}。撞了就往下一格挪，一直挪到有空位。代价是产生「堆积」——撞过的位置会越来越容易被撞。`, st(
    '8 个空格子'
  ), [{ k: 'm', v: String(m) }])

  keys.forEach((k) => {
    let h = k % m
    let i = 0
    const probe = []
    while (slots[(h + i) % m] !== '') {
      probe.push((h + i) % m)
      i += 1
      if (i >= m) break
    }
    const pos = (h + i) % m
    slots[pos] = k
    r.add(10, i === 0
      ? `插入 ${k}：H(${k}) = ${h}，位置空着，直接放。`
      : `插入 ${k}：H(${k}) = ${h} 已经有 ${slots[h]} 了，往后探测 ${i} 次，落在 ${pos}。`, st(
      i === 0 ? `H(${k}) = ${h}，直接放入` : `H(${k}) = ${h} 冲突，探测 ${i} 次 → ${pos}`,
      probe,
      pos
    ), [{ k: 'key', v: String(k) }, { k: '探测次数', v: String(i + 1) }])
  })

  r.add(1, `6 个数插完。注意堆积：原本该落在这里的元素被挤到后面，导致后面本该直接放的元素也要往后挪。所以开放定址的查找长度比拉链法更难控制。`, st(
    'α = 6/8 = 0.75，已经能看出堆积'
  ), [{ k: 'α', v: '0.75' }, { k: '堆积', v: '明显' }])

  return r.frames
}

export const searchDemos = {
  'search-unsorted': { code: unsortedCode, def: [], input: '', noInput: true, build: () => buildSeqUnsorted() },
  'search-sorted': { code: sortedCode, def: [], input: '', noInput: true, build: () => buildSeqSorted() },
  'binary-search': { code: binCode, def: [], input: '', noInput: true, build: () => buildBinarySearch() },
  'red-black-tree': {
    code: rbCode,
    def: [10, 20, 30, 15, 25],
    input: '10,20,30,15,25',
    ...withIntegerInput(buildRb, 6, { unique: true }),
  },
  'b-tree': {
    code: btreeCode,
    def: [10, 20, 30, 40, 50, 25],
    input: '10,20,30,40,50,25',
    ...withIntegerInput(buildBTree, 8, { unique: true }),
  },
  'hash-chain': { code: hashChainCode, def: [], input: '', noInput: true, build: () => buildHashChain() },
  'hash-open': { code: hashOpenCode, def: [], input: '', noInput: true, build: () => buildHashOpen() },
}
