/**
 * 查找 · 7 个：顺序查找（乱序/有序）/ 折半查找 / 红黑树 / B树 / 哈希（拉链、开放定址）
 */
import { hashFields, searchFields } from './lessonFields'
import { withIntegerInput, recorder, arrState, mk } from './_util'

/* ==================== 顺序查找-乱序表 ==================== */
const unsortedCode = [
  '// 顺序查找从下标 0 开始，未命中返回 -1',
  'int Search_Seq(const int a[], int n, int key) {',
  '    for (int i = 0; i < n; ++i) {',
  '        if (a[i] == key) return i;',
  '    }',
  '    return -1;',
  '}',
]

const sortedCode = [
  '// 升序表可以在首次超过目标值时结束',
  'int Search_Ordered(const int a[], int n, int key) {',
  '    for (int i = 0; i < n; ++i) {',
  '        if (a[i] == key) return i;',
  '        if (a[i] > key) return -1;',
  '    }',
  '    return -1;',
  '}',
]

function buildSequential(arr, key, ordered) {
  const r = recorder()
  const record = (line, desc, i, result) => {
    const exhausted = i === arr.length
    const count = exhausted ? arr.length : i + 1
    r.add(
      line,
      desc,
      arrState(arr, {
        note: `查找 ${key}，已比较 ${count} 次${result === undefined ? '' : '，返回 ' + result}`,
        highlight: i < 0 || exhausted ? [] : [i],
        markers: i < 0 || exhausted ? [] : [mk(i, 'i', 'gold')],
        excluded: Array.from({ length: Math.max(0, i) }, (_, k) => k),
      }),
      [
        { k: 'key', v: String(key) },
        ...(i < 0 || exhausted
          ? []
          : [
              { k: 'i', v: String(i) },
              { k: 'a[i]', v: String(arr[i]) },
            ]),
        { k: '比较次数', v: String(count) },
        ...(result === undefined ? [] : [{ k: '返回值', v: String(result) }]),
      ],
    )
  }
  record(
    1,
    `在${ordered ? '升序' : '乱序'}表中查找 ${key}。从下标 0 向右扫描，每检查一个元素计一次比较。`,
    -1,
  )
  for (const [i, value] of arr.entries()) {
    if (value === key) {
      record(3, `a[${i}] = ${key}，命中目标。`, i)
      record(3, `共比较 ${i + 1} 次，返回零基下标 ${i}。`, i, i)
      return r.frames
    }
    if (ordered && value > key) {
      record(4, `a[${i}] = ${value} > ${key}，后续元素也大于目标，提前停止。`, i)
      record(4, `比较 ${i + 1} 次后返回 -1，剩余 ${arr.length - i - 1} 个元素无需检查。`, i, -1)
      return r.frames
    }
    record(ordered ? 4 : 3, `a[${i}] = ${value} ${ordered ? '<' : '≠'} ${key}，继续向右扫描。`, i)
  }
  record(ordered ? 6 : 5, '扫描结束，未命中，返回 -1。', arr.length, -1)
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

const binaryDefault = [7, 11, 18, 25, 33, 41, 52, 66, 79, 88]
export function buildBinarySearch(key = 41, arr = binaryDefault) {
  const r = recorder()
  let low = 0
  let high = arr.length - 1
  let count = 0
  const range = () => `[${low}, ${high}]`
  const record = (line, desc, note, mid, result) => {
    const active = mid !== undefined && low <= mid && mid <= high
    r.add(
      line,
      desc,
      arrState(arr, {
        low,
        high,
        mid,
        note,
        excluded: arr.map((_, i) => i).filter((i) => i < low || i > high),
        markers: low <= high ? [mk(low, 'low', 'pri'), mk(high, 'high', 'gold')] : [],
        highlight: active ? [mid] : [],
      }),
      [
        { k: 'low', v: String(low) },
        { k: 'key', v: String(key) },
        { k: 'high', v: String(high) },
        ...(mid === undefined ? [] : [{ k: 'mid', v: String(mid) }]),
        { k: '比较次数', v: String(count) },
        ...(result === undefined ? [] : [{ k: '结果', v: String(result) }]),
      ],
    )
  }

  record(
    2,
    `在升序数组中查找 ${key}。初始闭区间为 ${range()}，两端都参与查找。`,
    `查找 ${key}，区间 ${range()}`,
  )
  while (low <= high) {
    const mid = Math.floor((low + high) / 2)
    count += 1
    record(
      4,
      `第 ${count} 次比较，mid = ⌊(${low} + ${high}) / 2⌋ = ${mid}，取出 ${arr[mid]} 与 ${key} 比较。`,
      `mid = ${mid}，比较 ${arr[mid]} 与 ${key}`,
      mid,
    )
    if (arr[mid] === key) {
      record(5, `${arr[mid]} == ${key}，命中下标 ${mid}，返回 mid。`, `命中下标 ${mid}`, mid, mid)
      record(
        5,
        `查找成功，共比较 ${count} 次，返回下标 ${mid}。长度为 ${arr.length} 的有序数组最多需要比较 ${Math.ceil(Math.log2(arr.length + 1))} 次。`,
        `返回下标 ${mid}，共比较 ${count} 次`,
        mid,
        mid,
      )
      return r.frames
    }

    const before = range()
    const size = high - low + 1
    const smaller = arr[mid] < key
    if (smaller) low = mid + 1
    else high = mid - 1
    const removed = size - (high - low + 1)
    const update = smaller ? `low = mid + 1 = ${low}` : `high = mid - 1 = ${high}`
    record(
      smaller ? 9 : 7,
      `${arr[mid]} ${smaller ? '<' : '>'} ${key}，${update}。区间 ${before} → ${range()}，含中点共排除 ${removed} 个元素。`,
      `${before} → ${range()}，排除 ${removed} 个`,
      mid,
    )
  }

  record(11, '区间为空，查找失败，返回 -1。', '返回 -1', undefined, -1)
  return r.frames
}

/* ==================== 红黑树 ==================== */
const rbCode = [
  '// 空叶视为黑色，插入后恢复红黑性质',
  'void Insert(RBTree &T, int key) {',
  '    Node *p = NULL, *cur = T.root;',
  '    while (cur) {',
  '        p = cur;',
  '        cur = key < p->key ? p->left : p->right;',
  '    }',
  '    Node *z = AttachRed(T, p, key);',
  '    while (z->parent && IsRed(z->parent)) {',
  '        Node *dad = z->parent, *g = dad->parent;',
  '        Node *u = Uncle(z);',
  '        if (IsRed(u)) {',
  '            dad->color = u->color = BLACK; g->color = RED; z = g;',
  '            continue;',
  '        }',
  '        if (dad == g->left && z == dad->right) {',
  '            RotateLeft(T, dad); dad = z;',
  '        } else if (dad == g->right && z == dad->left) {',
  '            RotateRight(T, dad); dad = z;',
  '        }',
  '        dad->color = BLACK; g->color = RED;',
  '        if (dad == g->left) RotateRight(T, g);',
  '        else RotateLeft(T, g);',
  '        break;',
  '    }',
  '    T.root->color = BLACK;',
  '    return; // 本次插入完成',
  '}',
]

// 完整输入仍在步骤和变量中展示，首帧标题给长整数留出空间。
function insertionNote(values, action) {
  const sequence = values.join('、')
  return (
    '空树开始，' + action + (sequence.length > 17 ? ` ${values.length} 个关键字` : ' ' + sequence)
  )
}

function buildRb(vals) {
  const r = recorder()
  const seqVals = vals

  let seq = 0
  let root = null
  const RR = 'R'
  const BB = 'B'

  const newNode = (val) => ({
    id: (seq += 1),
    val,
    color: RR,
    left: null,
    right: null,
    parent: null,
  })

  /* 保留真实颜色，用 active 和 path 标出当前操作。 */
  const snap = (note, opts = {}) => {
    const nodes = []
    const walk = (n) => {
      if (!n) return
      const tone = n.color === RR ? 'red' : 'black'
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
    { k: '最左路径黑节点数', v: String(blackH()) },
    ...(extra || []),
  ]

  const isRed = (n) => !!n && n.color === RR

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

  r.add(
    0,
    '红黑树要求根为黑色，红节点没有红孩子，各条根到空叶的路径上黑节点数相同。依次插入 ' +
      seqVals.join('、') +
      '。',
    snap(insertionNote(seqVals, '依次插入')),
    v([{ k: '待插入', v: seqVals.join(',') }]),
  )

  seqVals.forEach((key) => {
    /* ---------- 阶段一：BST 下探 ---------- */
    let p = null
    let cur = root
    const trail = []
    if (!root)
      r.add(
        2,
        `树为空，${key} 将成为根。`,
        snap('空树，准备插入根'),
        v([{ k: '插入值', v: String(key) }]),
      )
    while (cur) {
      trail.push(cur.id)
      p = cur
      const left = key < p.val
      cur = left ? p.left : p.right
      const direction = left ? '左' : '右'
      const next = cur ? String(cur.val) : 'NULL'
      const compare = `${key} ${left ? '<' : '>'} ${p.val}`
      r.add(
        5,
        `插入 ${key}，${compare}，向${direction}走到 ${next}。${cur ? '' : '找到插入位置。'}`,
        snap(`${compare}，向${direction} → ${next}`, { path: trail, active: p.id }),
        v([
          { k: '插入值', v: String(key) },
          { k: 'p', v: String(p.val) },
          { k: 'cur', v: next },
        ]),
      )
    }

    const z = newNode(key)
    if (!p) root = z
    else if (key < p.val) p.left = z
    else p.right = z
    z.parent = p

    r.add(
      7,
      `${key} 挂到${p ? ' ' + p.val + ' 的' + (key < p.val ? '左' : '右') + '孩子' : '根位置'}上，颜色默认是红。为什么默认红？染红不改变黑高，只可能违反「红红相连」这一条，修起来只有一种冲突。`,
      snap(`插入 ${key}（红色）`, { active: z.id, path: trail }),
      v([
        { k: '插入值', v: String(key) },
        { k: '新节点色', v: '红' },
      ]),
    )

    /* ---------- 阶段二：fixup ---------- */
    let n = z
    let guard = 0
    while (n.parent && isRed(n.parent) && guard < 8) {
      guard += 1
      const dad = n.parent
      const grand = dad.parent
      const uncle = grand ? (dad === grand.left ? grand.right : grand.left) : null

      r.add(
        11,
        `父节点 ${dad.val} 也是红的 —— 出现「红红相连」，违反性质 4。现在看叔叔（${grand ? grand.val : '无'}的另一个孩子）：${uncle ? uncle.val + ' 是' + (uncle.color === RR ? '红' : '黑') : '不存在，算黑'}。`,
        snap(`冲突：父 ${dad.val} 红，叔叔 ${uncle ? uncle.val + uncle.color : '空（黑）'}`, {
          path: [dad.id, grand ? grand.id : dad.id],
          active: n.id,
        }),
        v([
          { k: '当前节点', v: String(n.val) },
          { k: '冲突', v: '红红相连' },
        ]),
      )

      if (isRed(uncle)) {
        /* 情况一：叔叔红 → 变色 + 上移 */
        dad.color = BB
        uncle.color = BB
        grand.color = RR
        n = grand
        r.add(
          12,
          `叔叔是红的：不用旋转。把父 ${dad.val} 和叔叔 ${uncle.val} 都刷黑，祖父 ${grand.val} 刷红。这样这一层的黑高不变，但冲突被推到了祖父身上，继续往上查。`,
          snap('变色：父叔变黑、祖父变红，冲突上移', { active: n.id, path: [n.id] }),
          v([{ k: '处理后', v: '冲突上移到 ' + n.val }]),
        )
      } else {
        /* 情况二：叔叔黑 → 旋转 */
        let pivot = dad
        if (dad === grand.left && n === dad.right) {
          rotateLeft(dad)
          pivot = n
          r.add(
            16,
            `LR 型，先对父节点 ${dad.val} 左旋，${n.val} 上移，转为 LL 型。`,
            snap('LR → LL，父节点左旋', { active: n.id }),
            v([{ k: '形态', v: 'LL' }]),
          )
        } else if (dad === grand.right && n === dad.left) {
          rotateRight(dad)
          pivot = n
          r.add(
            18,
            `RL 型，先对父节点 ${dad.val} 右旋，${n.val} 上移，转为 RR 型。`,
            snap('RL → RR，父节点右旋', { active: n.id }),
            v([{ k: '形态', v: 'RR' }]),
          )
        }
        pivot.color = BB
        grand.color = RR
        const right = pivot === grand.left
        const direction = right ? '右旋' : '左旋'
        r.add(
          20,
          `将 ${pivot.val} 染黑、${grand.val} 染红，准备对 ${grand.val} ${direction}。`,
          snap(`换色，准备${direction}`, { active: pivot.id, path: [pivot.id, grand.id] }),
          v([{ k: '待旋转', v: String(grand.val) }]),
        )
        if (right) rotateRight(grand)
        else rotateLeft(grand)
        r.add(
          right ? 21 : 22,
          `对 ${grand.val} ${direction}，${pivot.val} 成为子树根，${grand.val} 成为它的${right ? '右' : '左'}孩子。`,
          snap(`${direction}完成，子树根为 ${pivot.val}`, { active: pivot.id }),
          v([{ k: '子树根', v: String(pivot.val) }]),
        )

        break
      }
    }

    /* 根必须黑 */
    if (root && root.color === RR) {
      root.color = BB
      r.add(
        25,
        `收尾：根节点 ${root.val} 是红的，刷黑。根红只影响性质 2，刷黑同时让整棵树的黑高 +1，不会破坏其他性质。`,
        snap('根刷黑，性质 2 满足', { active: root.id }),
        v(),
      )
    } else {
      r.add(
        25,
        `插入 ${key} 后确认根为黑色，红黑性质恢复。`,
        snap(`插入 ${key} 完成，无需调整`),
        v(),
      )
    }
  })

  r.add(
    26,
    `最终这棵树有 ${seq} 个节点，黑高 ${blackH()}。任何一条从根到空叶子的路径，黑节点数都是 ${blackH()}，最长路径不超过最短的 2 倍——这就是红黑树「近似平衡」的全部含义。`,
    snap(`完成：${seq} 个节点，黑高 ${blackH()}`),
    v([{ k: '性质', v: '全部满足' }]),
  )

  return r.frames
}

/* ==================== B树 ==================== */
const btreeCode = [
  '// m 阶 B 树：每个节点最多 m-1 个关键字、m 棵子树',
  '// 所有叶子在同一层，树高被压到很小 —— 为磁盘设计',
  'void InsertBTree(BTree &T, int k) {',
  '    if (!T) { T = NewLeaf(k); return; }',
  '    BTNode *p = T;',
  '    while (!p->leaf)                          // 一路下探到叶子',
  '        p = p->ptr[LowerBound(p, k)];',
  '    InsertKey(p, k);                          // 塞进叶子并保持有序',
  '    while (p->keynum > m - 1) {               // 关键字超限',
  '        int mid = p->keynum / 2, upKey = p->key[mid];',
  '        BTNode *q = Split(p, mid);            // 右半搬进新节点',
  '        if (!p->parent) {                     // 分裂的是根',
  '            T = NewRoot(upKey, p, q);   // 树长高一层',
  '            break;',
  '        }',
  '        BTNode *parent = p->parent;',
  '        InsertChild(parent, upKey, q);        // 插入关键字和右孩子',
  '        p = parent;',
  '    }',
  '    return;',
  '}',
]

function buildBTree(vals) {
  const r = recorder()
  const M = 3 /* 3 阶：最多 2 个关键字，第 3 个进来就分裂 */
  const seqVals = vals

  let seq = 0
  let root = null

  const mkNode = (keys, leaf = true) => ({
    id: (seq += 1),
    keys: keys.slice(),
    kids: [],
    leaf,
    parent: null,
  })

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

  r.add(
    0,
    `${M} 阶 B 树：每个节点最多 ${M - 1} 个关键字、${M} 棵子树，除根以外至少 ⌈m/2⌉-1 = 1 个关键字。节点里存多个关键字，一个节点 = 一次磁盘读，这是它压树高的手段。依次插入 ${seqVals.join('、')}。`,
    snap(insertionNote(seqVals, '插入')),
    vv([{ k: '待插入', v: seqVals.join(',') }]),
  )

  seqVals.forEach((key) => {
    /* ---------- 下探 ---------- */
    let p = root
    const trail = []
    if (!p) {
      root = mkNode([key])
      r.add(
        3,
        `树是空的，建立只含 ${key} 的根节点，它同时也是叶子。`,
        snap(`${key} 成为根`, { active: root.id, toneOf: { [root.id]: 'new' } }),
        vv(),
      )
      return
    }

    while (p && !p.leaf) {
      trail.push(p.id)
      let i = 0
      while (i < p.keys.length && key > p.keys[i]) i += 1
      r.add(
        6,
        `在节点 [${p.keys.join(' | ')}] 里找 ${key} 的位置：${p.keys.join(' < ')} 逐个比，得到下标 ${i}，所以要下探到第 ${i + 1} 棵子树。节点内可以折半，但节点数少，直接扫也很便宜。`,
        snap(`[${p.keys.join('|')}] 里 ${key} 落在第 ${i + 1} 棵子树`, {
          path: trail,
          active: p.id,
        }),
        vv([{ k: '插入值', v: String(key) }]),
      )
      const child = p.kids[i]
      if (!child) throw new Error('B 树内部节点缺少搜索路径上的子树。')
      p = child
    }

    /* ---------- 插入叶子 ---------- */
    let i = 0
    while (i < p.keys.length && key > p.keys[i]) i += 1
    p.keys.splice(i, 0, key)
    r.add(
      7,
      `落到叶子 [${p.keys.filter((x) => x !== key).join(' | ') || '空'}]，把 ${key} 按序插进去，现在是 [${p.keys.join(' | ')}]。叶子之间不互连，靠父节点的指针串起来。`,
      snap(`${key} 插入叶子 → [${p.keys.join('|')}]`, {
        path: [...trail, p.id],
        active: p.id,
        toneOf: { [p.id]: 'new' },
      }),
      vv([{ k: '关键字数', v: String(p.keys.length) }]),
    )

    /* ---------- 超限分裂 ---------- */
    while (p && p.keys.length > M - 1) {
      const mid = Math.floor(p.keys.length / 2) /* 中间关键字下标 */
      const upKey = p.keys[mid]

      r.add(
        9,
        `[${p.keys.join(' | ')}] 有 ${p.keys.length} 个关键字，超过上限 ${M - 1}，必须分裂。取中间关键字 ${upKey} 作为分裂点（下标 ${mid}）。`,
        snap(`超限：${p.keys.length} > ${M - 1}，中间关键字 ${upKey}`, {
          active: p.id,
          toneOf: { [p.id]: 'split' },
        }),
        vv([
          { k: 'mid', v: String(mid) },
          { k: 'upKey', v: String(upKey) },
        ]),
      )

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
        r.add(
          12,
          `分裂的是根：${upKey} 提上去做新的根，左半 [${leftKeys.join(' | ')}] 和右半 [${rightKeys.join(' | ')}] 变成它的两个孩子。整棵树高度 +1 —— B 树只在根分裂时长高，所以所有叶子永远在同一层。`,
          snap(`根分裂：${upKey} 升为根，树高 ${height()}`, {
            active: newRoot.id,
            toneOf: { [newRoot.id]: 'new' },
          }),
          vv([{ k: '上移', v: String(upKey) }]),
        )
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

        r.add(
          16,
          `中间关键字 ${upKey} 上移到父节点 [${parent.keys.join(' | ')}]，右半 [${rightKeys.join(' | ')}] 独立成新节点，挂成父的第 ${pi + 2} 棵子树。父节点自己也可能因此超限，所以循环继续往上。`,
          snap(`${upKey} 上移，右半独立成节点`, {
            path: trail,
            active: parent.id,
            toneOf: { [parent.id]: 'new' },
          }),
          vv([{ k: '上移', v: String(upKey) }]),
        )
        p = parent
      }
    }

    r.add(19, `插入 ${key} 结束。`, snap(`插入 ${key} 完成`, { path: trail }), vv())
  })

  r.add(
    19,
    `最终 ${totalKeys()} 个关键字、树高 ${height()}。同样数量的关键字，二叉搜索树至少要 ${Math.ceil(Math.log2(totalKeys() + 1))} 层。B 树通过多路分支降低大规模索引的高度。`,
    snap(`完成：${totalKeys()} 个关键字，树高 ${height()}`),
    vv([{ k: 'BST 最少层数', v: `${Math.ceil(Math.log2(totalKeys() + 1))} 层` }]),
  )

  return r.frames
}

/* ==================== 哈希表-拉链法 ==================== */
const hashChainCode = [
  'enum { m = 7 };',
  'int H(int key) { return (key % m + m) % m; }',
  'typedef struct Node { int key; struct Node *next; } Node;',
  'Node *HT[m] = {0}; int countKeys = 0;',
  'int Insert(int key) {',
  '    int h = H(key);',
  '    for (Node *p = HT[h]; p; p = p->next)',
  '        if (p->key == key) return 0; // 重复',
  '    Node *q = (Node *)malloc(sizeof(Node));',
  '    if (!q) return -1;',
  '    q->key = key; q->next = HT[h];',
  '    HT[h] = q; ++countKeys;',
  '    return 1;',
  '}',
  'double Load() { return (double)countKeys / m; }',
]
const hashOpenCode = [
  'enum { m = 8 };',
  'int H(int key) { return (key % m + m) % m; }',
  'int table[m], countKeys = 0;',
  'int used[m] = {0};',
  'int Insert(int key) {',
  '    int h = H(key);',
  '    for (int i = 0; i < m; ++i) {',
  '        int pos = (h + i) % m;',
  '        if (!used[pos]) {',
  '            table[pos] = key; used[pos] = 1; ++countKeys;',
  '            return pos;',
  '        }',
  '        if (table[pos] == key) return -1; // 重复',
  '    }',
  '    return -2; // 表满',
  '}',
  'double Load() { return (double)countKeys / m; }',
]

function hashFrames(keys, chain) {
  const r = recorder(),
    m = chain ? 7 : 8
  const slots = Array(m).fill(''),
    buckets = Array.from({ length: m }, (_, idx) => ({ idx, chain: [] }))
  let count = 0,
    duplicate = 0,
    full = 0
  function frame(line, desc, note, hi = -1, vars = {}, probe = [], active = -1) {
    const state = chain
      ? { mode: 'chain', buckets, active }
      : {
          mode: 'open',
          slots: slots.map((v, i) => ({ i, v })),
          probe: probe.map((i) => ({ i, st: 'probe' })),
        }
    r.add(
      line,
      desc,
      { kind: 'hash', m, hi, note, ...state },
      Object.entries({ ...vars, 已存: count }).map(([k, v]) => ({ k, v: String(v) })),
    )
  }
  frame(
    3,
    `共 ${keys.length} 个键，表长 ${m}。负余数加表长后再取模，重复键不重复存储。`,
    chain ? '7 个空桶 · 头插' : '8 个空槽 · 线性探测',
    -1,
    { m },
  )
  for (const key of keys) {
    const h = ((key % m) + m) % m
    const vars = { key, h }
    frame(5, `H(${key}) = ((${key} % ${m}) + ${m}) % ${m} = ${h}。`, `H(${key}) = ${h}`, h, vars)
    if (chain) {
      const list = buckets[h].chain
      let exists = false
      for (const [index, v] of list.entries()) {
        exists = v === key
        if (exists) duplicate++
        frame(
          7,
          `桶 ${h} 的第 ${index + 1} 个节点为 ${v}，${exists ? '键重复，返回 0，不插入。' : '与 ' + key + ' 不同，继续查重。'}`,
          exists ? '重复 · 跳过' : '比较 ' + v + ' 与 ' + key,
          h,
          { ...vars, 'p->key': v, 相等: exists },
          [],
          index,
        )
        if (exists) break
      }
      if (exists) continue
      list.unshift(key)
      count++
      frame(
        11,
        `插入 ${key}：新节点指向${list.length > 1 ? '原链首 ' + list[1] : '空指针'}，HT[${h}] 指向新链首。`,
        '头插 ' + key,
        h,
        { ...vars, 链长: list.length },
        [],
        0,
      )
      continue
    }
    const probe = []
    for (let i = 0; i < m; i++) {
      const pos = (h + i) % m
      const value = slots[pos]
      const info = { ...vars, i, pos, 探测次数: i + 1 }
      frame(
        8,
        `第 ${i + 1} 次探测：(${h} + ${i}) % 8 = ${pos}${pos === 0 && i ? '，已回绕' : ''}，${value === '' ? '空槽，可以写入。' : '已存 ' + value + '，检查是否重复。'}`,
        '探测槽 ' + pos,
        pos,
        info,
        probe,
      )
      if (value === '') {
        slots[pos] = key
        count++
        frame(
          9,
          `写入 table[${pos}] = ${key}，标记该槽已占用。`,
          '写入 ' + key + ' → ' + pos,
          pos,
          info,
          probe,
        )
        break
      }
      if (value === key) {
        duplicate++
        frame(
          12,
          `槽 ${pos} 已有键 ${key}，重复，返回 -1，不再探测。`,
          '重复 · 跳过',
          pos,
          { ...info, 返回值: -1 },
          probe,
        )
        break
      }
      probe.push(pos)
      if (probe.length === m) {
        full++
        frame(
          14,
          `键 ${key} 已探测 8 个不同槽，表满，返回 -2，不覆盖已有键。`,
          '表满 · 未写入',
          -1,
          { ...vars, 探测次数: m, 返回值: -2 },
          probe,
        )
      }
    }
  }
  const alpha = Number((count / m).toFixed(3))
  frame(
    chain ? 14 : 16,
    `处理 ${keys.length} 个键，存入 ${count} 个，跳过重复 ${duplicate} 个${chain ? '' : '，表满未插入 ' + full + ' 个'}。装填因子 α = ${count}/${m}${alpha === count / m ? ' = ' : ' ≈ '}${alpha}。`,
    '装填因子 α = ' + count + '/' + m,
    -1,
    {
      重复: duplicate,
      ...(chain
        ? { 冲突桶: buckets.filter((b) => b.chain.length > 1).length }
        : { 表满拒绝: full }),
      α: alpha,
    },
  )
  return r.frames
}

export const searchDemos = {
  'search-unsorted': {
    code: unsortedCode,
    ...searchFields([38, 12, 65, 27, 90, 5, 43], 27, false, (a, k) => buildSequential(a, k, false)),
  },
  'search-sorted': {
    code: sortedCode,
    ...searchFields([5, 12, 27, 38, 43, 65, 90], 30, true, (a, k) => buildSequential(a, k, true)),
  },
  'binary-search': {
    code: binCode,
    ...searchFields(binaryDefault, 41, true, (a, k) => buildBinarySearch(k, a)),
  },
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
  'hash-chain': {
    code: hashChainCode,
    ...hashFields('15,22,8,29,36,43,12', { 同桶: '-1,6,13,20,27,6' }, (keys) =>
      hashFrames(keys, true),
    ),
  },
  'hash-open': {
    code: hashOpenCode,
    ...hashFields('19,14,23,1,68,20', { 回绕: '7,15,-1,7', 满表: '0,1,2,3,4,5,6,7,8,0' }, (keys) =>
      hashFrames(keys, false),
    ),
  },
}
