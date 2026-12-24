/**
 * 线性表 · 演示数据（8 个算法中的前 5 个）
 *   顺序表-数组 / 单链表-不带头节点 / 单链表-带头结点 /
 *   双链表-不带头结点 / 双链表-带头结点
 */
import { withIntegerInput, recorder, arrState, mk } from './_util'

/* ============================================================
   顺序表-数组：在第 i 个位置插入元素
   ============================================================ */
const seqCode = [
  '// 顺序表：在第 i 个位置插入 e（i 从 1 开始）',
  'bool ListInsert(SqList &L, int i, int e) {',
  '    if (i < 1 || i > L.length + 1) return false;  // 位置非法',
  '    if (L.length >= MAXSIZE) return false;        // 表已满',
  '    for (int j = L.length; j >= i; j--)           // 从后往前腾位置',
  '        L.data[j] = L.data[j - 1];                // 后移一位',
  '    L.data[i - 1] = e;                            // 放入新元素',
  '    L.length++;                                   // 表长加一',
  '    return true;',
  '}',
]

export function buildSeqInsert(vals, pos = 3, val = 25, previousIds, order = 1) {
  // 每次插入沿用旧身份；新元素用插入次序标识，不能借用初始数组的下标。
  const elementIds = previousIds ? previousIds.slice() : vals.map((_, i) => 'e' + i)
  const arr = vals.slice()
  const n = arr.length
  const idx = Math.min(Math.max(pos, 1), n + 1) - 1
  const r = recorder()

  const snap = (extra) =>
    arrState(arr, {
      elementIds,
      note: `length = ${extra.length ?? n}　　MAXSIZE = 12`,
      markers: [],
      ...extra,
    })

  r.add(1, `顺序表当前有 ${n} 个元素，要在第 ${idx + 1} 个位置插入 ${val}。`, snap({ length: n }), [
    { k: 'length', v: String(n) },
    { k: 'i', v: String(idx + 1) },
    { k: 'e', v: String(val) },
  ])

  r.add(
    2,
    `先检查位置：i = ${idx + 1}，合法范围是 1 ~ ${n + 1}，通过。`,
    snap({ length: n, markers: [mk(idx, 'i-1', 'gold')] }),
    [
      { k: 'length', v: String(n) },
      { k: 'i', v: String(idx + 1) },
    ],
  )

  if (n >= 12) {
    r.add(3, '顺序表已满（12 项），返回 false，不移动也不写入。', snap({ length: n }), [
      { k: 'length', v: String(n) },
      { k: '返回值', v: 'false' },
    ])
    return r.frames
  }
  // 第 i 位及之后的元素依次后移
  let cur = arr.slice()
  for (let j = n; j > idx; j--) {
    cur = cur.slice()
    cur[j] = cur[j - 1]
    cur[j - 1] = null
    elementIds[j] = elementIds[j - 1]
    elementIds[j - 1] = null
    r.add(
      5,
      `j = ${j}：把 data[${j - 1}] = ${arr[j - 1]} 后移到 data[${j}]。`,
      arrState(cur, {
        elementIds,
        length: n,
        note: `length = ${n}，正从后往前腾位置`,
        highlight: [j],
        empty: [j - 1],
        markers: [mk(j, 'j', 'gold')],
      }),
      [
        { k: 'j', v: String(j) },
        { k: 'data[j]', v: String(arr[j - 1]) },
      ],
    )
  }

  cur = cur.slice()
  cur[idx] = val
  elementIds[idx] = 'new' + order
  r.add(
    6,
    `位置空出来了，把 ${val} 放进 data[${idx}]。`,
    arrState(cur, {
      elementIds,
      length: n,
      note: `data[${idx}] = ${val}`,
      highlight: [idx],
    }),
    [
      { k: 'i-1', v: String(idx) },
      { k: 'e', v: String(val) },
    ],
  )

  arr.splice(idx, 0, val)
  r.add(
    7,
    `length 加一变成 ${arr.length}。插入完成——注意移动是从后往前做的，反过来会覆盖还没搬的数据。`,
    arrState(arr, {
      elementIds,
      length: arr.length,
      note: `length = ${arr.length}`,
      sorted: arr.map((_, k) => k),
    }),
    [{ k: 'length', v: String(arr.length) }],
  )

  return r.frames
}

/* ============================================================
   单链表创建（尾插法）—— 不带头结点 / 带头结点 共用
   ============================================================ */
const singlyCodeHead = [
  '// 尾插法建表：带头结点，先读结点个数 n，再按长度读入（999 是普通数据）',
  'LinkList Create_Tail(LinkList pHead) {',
  '    LNode *pNew, *pTail = pHead;      // pTail 始终指向尾节点',
  '    int n, x;',
  '    scanf("%d", &n);  for (int k = 0; k < n; k++) { scanf("%d", &x);  // 按长度读，999 也算数据',
  '        pNew = (LNode *)malloc(sizeof(LNode));',
  '        pNew->data = x;',
  '        pTail->next = pNew;           // ① 旧尾巴接上新节点',
  '        pTail = pNew;                 // ② 尾指针后移',
  '    }',
  '    pTail->next = NULL;               // ③ 末尾封口',
  '    return pHead;',
  '}',
]

const singlyCodeNoHead = [
  '// 尾插法建表：不带头结点，先读结点个数 n，首元节点要单独处理（999 是普通数据）',
  'LinkList Create_Tail(LinkList L) {',
  '    LNode *pNew, *pTail = NULL;',
  '    int n, x;',
  '    scanf("%d", &n);  for (int k = 0; k < n; k++) { scanf("%d", &x);  // 按长度读，999 也算数据',
  '        pNew = (LNode *)malloc(sizeof(LNode));',
  '        pNew->data = x;',
  '        if (L == NULL) {              // ① 第一个节点',
  '            L = pNew;                 //    直接让 L 指向它',
  '            pTail = pNew;',
  '        } else {',
  '            pTail->next = pNew;       // ② 后续节点接在尾部',
  '            pTail = pNew;',
  '        }',
  '    }',
  '    if (pTail) pTail->next = NULL;    // ③ 封口',
  '    return L;',
  '}',
]

function buildSingly(vals, headNode) {
  const r = recorder()
  const nodes = []
  let nextId = 1

  if (headNode) {
    nodes.push({ id: 0, val: 'Ø', head: true, next: null })
  }

  const ptrs = (headId, tailId) => {
    const out = []
    const headLabel = headNode ? 'pHead' : 'L'
    if (headId != null && headId !== tailId) out.push({ id: headId, label: headLabel, tone: 'pri' })
    if (tailId !== null && tailId !== undefined) {
      out.push({
        id: tailId,
        label: tailId === headId ? headLabel + ' / pTail' : 'pTail',
        tone: 'gold',
      })
    }
    return out
  }

  r.add(
    2,
    headNode
      ? `建一个头结点，pHead 与 pTail 都指向它。先读入结点个数 n = ${vals.length}，再按长度读 n 个值；999 在这里是普通数据，不是结束标志。`
      : `不带头结点，L 初始为 NULL。先读入结点个数 n = ${vals.length}，再按长度读 n 个值；第一个节点要单独处理，999 在这里是普通数据。`,
    {
      kind: 'linked',
      nodes: nodes.slice(),
      pointers: headNode ? ptrs(0, 0) : [],
      active: null,
      newId: null,
      linkFrom: null,
      linkTo: null,
      note: `n = ${vals.length}（按长度读入）`,
    },
    [
      { k: 'n', v: String(vals.length) },
      { k: 'pHead', v: headNode ? '头结点' : 'NULL' },
      { k: '长度', v: '0' },
    ],
  )

  vals.forEach((v, i) => {
    const id = nextId++
    const tailId = nodes.length ? nodes[nodes.length - 1].id : null
    const newNode = { id, val: v, head: false, next: null }

    // 新节点游离
    const free = [...nodes.slice(), newNode]
    r.add(
      5,
      `读入 ${v}，malloc 出一个新节点。此刻它还游离在外，没有任何指针指向它。`,
      {
        kind: 'linked',
        nodes: free,
        pointers: ptrs(headNode ? 0 : tailId === null ? null : nodes[0].id, tailId),
        active: id,
        newId: id,
        linkFrom: null,
        linkTo: null,
        note: `pNew->data = ${v}`,
      },
      [
        { k: 'pNew', v: String(v) },
        { k: '长度', v: String(i + 1) },
      ],
    )

    nodes.push(newNode)

    if (headNode) {
      nodes[nodes.length - 2].next = id
      r.add(
        7,
        `① 把原来的尾巴（${i === 0 ? '头结点' : nodes[nodes.length - 2].val}）的 next 指向新节点，链接建立。`,
        {
          kind: 'linked',
          nodes: nodes.slice(),
          pointers: ptrs(0, tailId ?? 0),
          active: id,
          newId: id,
          linkFrom: nodes[nodes.length - 2].id,
          linkTo: id,
          note: 'pTail->next = pNew',
        },
        [
          { k: 'pTail', v: String(nodes[nodes.length - 2].val) },
          { k: 'pNew', v: String(v) },
        ],
      )

      r.add(
        8,
        `② pTail 后移到新节点。顺序不能反：先接指针再移尾，反了就丢链。`,
        {
          kind: 'linked',
          nodes: nodes.slice(),
          pointers: ptrs(0, id),
          active: id,
          newId: id,
          linkFrom: null,
          linkTo: null,
          note: 'pTail = pNew',
        },
        [
          { k: 'pTail', v: String(v) },
          { k: '长度', v: String(i + 1) },
        ],
      )
    } else {
      if (i === 0) {
        r.add(
          8,
          `① L 还是 NULL，说明是第一个节点，直接让 L 指向它，pTail 也指向它。`,
          {
            kind: 'linked',
            nodes: nodes.slice(),
            pointers: ptrs(id, id),
            active: id,
            newId: id,
            linkFrom: null,
            linkTo: null,
            note: 'L = pNew; pTail = pNew;',
          },
          [
            { k: 'L', v: String(v) },
            { k: 'pTail', v: String(v) },
          ],
        )
      } else {
        nodes[nodes.length - 2].next = id
        r.add(
          11,
          `② 把尾节点的 next 指向新节点，pTail 后移。`,
          {
            kind: 'linked',
            nodes: nodes.slice(),
            pointers: ptrs(nodes[0].id, id),
            active: id,
            newId: id,
            linkFrom: nodes[nodes.length - 2].id,
            linkTo: id,
            note: 'pTail->next = pNew; pTail = pNew;',
          },
          [
            { k: 'pTail', v: String(v) },
            { k: '长度', v: String(i + 1) },
          ],
        )
      }
    }
  })

  const tailId = nodes.length ? nodes[nodes.length - 1].id : null
  const tailSnapshot = {
    kind: 'linked',
    nodes: nodes.slice(),
    pointers: headNode ? ptrs(0, tailId) : ptrs(nodes[0]?.id ?? null, tailId),
    active: null,
    newId: null,
    linkFrom: null,
    linkTo: null,
    note: 'pTail->next = NULL',
  }
  // 封口与返回拆成两帧：画布说封口时代码就必须亮封口行，不再错位到 return
  r.add(headNode ? 10 : 15, '③ 把尾节点的 next 置空。', tailSnapshot, [
    { k: '长度', v: String(vals.length) },
    { k: 'pTail', v: '尾节点' },
  ])
  r.add(
    headNode ? 11 : 16,
    '建表完成，返回头指针。从头顺着 next 走一遍就是输入顺序。',
    {
      ...tailSnapshot,
      note: headNode ? 'return pHead' : 'return L',
    },
    [
      { k: '长度', v: String(vals.length) },
      { k: '结果', v: headNode ? 'pHead' : 'L' },
    ],
  )

  for (const frame of r.frames) frame.state.tailInsert = true
  return r.frames
}

/* ============================================================
   双链表：在 p 之后插入 s（四步改指针，顺序是关键）
   ============================================================ */
const doublyCode = [
  '// 双链表：在节点 p 之后插入 s',
  'bool InsertNextDNode(DNode *p, DNode *s) {',
  '    if (p == NULL || s == NULL) return false;',
  '    s->next = p->next;              // ① s 先接住 p 的后继',
  '    if (p->next != NULL)',
  '        p->next->prior = s;         // ② 后继回头认 s 作前驱',
  '    s->prior = p;                   // ③ s 前驱指向 p',
  '    p->next = s;                    // ④ p 的后继改成 s',
  '    return true;',
  '}',
]

function buildDoubly(vals, headNode, insertVal = 25, afterIdx = 1) {
  const r = recorder()
  const nodes = []
  let nextId = 1

  if (headNode) nodes.push({ id: 0, val: 'Ø', head: true, next: null, prior: null })

  const startId = headNode ? 0 : null
  vals.forEach((v, i) => {
    const id = nextId++
    const prev = nodes.length ? nodes[nodes.length - 1] : null
    const n = { id, val: v, head: false, next: null, prior: prev ? prev.id : null }
    if (prev) prev.next = id
    nodes.push(n)
    if (!headNode && startId === null && i === 0) {
      /* 首元没有前驱 */
    }
  })
  if (!headNode && nodes.length) nodes[0].prior = null

  const position = Math.min(afterIdx, nodes.length - 1)
  const pNode = nodes[position]

  r.add(
    2,
    headNode
      ? '双链表带一个头结点。每个节点有两个指针：prior 指前驱，next 指后继，所以可以双向走。'
      : '不带头结点的双链表，首元节点的 prior 是 NULL，插入删除时要单独处理它。',
    {
      kind: 'linked',
      doubly: true,
      nodes: nodes.slice(),
      pointers: [{ id: pNode.id, label: 'p', tone: 'pri' }],
      active: null,
      newId: null,
      linkFrom: null,
      linkTo: null,
      note: '',
    },
    [{ k: '结点数', v: String(vals.length) }],
  )

  // 演示插入
  const sId = nextId++
  const sNode = { id: sId, val: insertVal, head: false, next: null, prior: null }
  // 按插入位置预留画布槽位，实际可达性由 next 和 prior 决定。
  const freeNodes = nodes.slice()
  freeNodes.splice(position + 1, 0, sNode)

  r.add(
    3,
    `准备在节点 ${pNode.val} 之后插入 ${insertVal}。先把 p 的原后继保存到 s->next。`,
    {
      kind: 'linked',
      doubly: true,
      nodes: freeNodes,
      pointers: [{ id: pNode.id, label: 'p', tone: 'pri' }],
      active: sId,
      newId: sId,
      linkFrom: null,
      linkTo: null,
      note: 's->next = p->next',
    },
    [
      { k: 'p', v: String(pNode.val) },
      { k: 's', v: String(insertVal) },
    ],
  )

  /* ① s->next = p->next：先接住 p 原来的后继。
   * 必须写回 sNode 本体——此处只改 s，链表其余指针还没动。 */
  sNode.next = pNode.next

  r.add(
    3,
    sNode.next === null
      ? '① p 已是尾节点，s->next 也设为 NULL。没有后继，跳过后继的 prior 更新。'
      : '① s->next 已指向 p 原来的后继。此时 p->next 仍指向同一节点。',
    {
      kind: 'linked',
      doubly: true,
      nodes: freeNodes,
      pointers: [
        { id: pNode.id, label: 'p', tone: 'pri' },
        { id: sId, label: 's', tone: 'gold' },
      ],
      active: sId,
      newId: sId,
      linkFrom: sId,
      linkTo: pNode.next,
      note: 's -> ' + (pNode.next != null ? nodes.find((n) => n.id === pNode.next)?.val : 'NULL'),
    },
    [
      {
        k: 's->next',
        v: pNode.next != null ? String(nodes.find((n) => n.id === pNode.next)?.val) : 'NULL',
      },
    ],
  )

  if (pNode.next != null) {
    const succ = nodes.find((n) => n.id === pNode.next)
    succ.prior = sId
    r.add(
      5,
      `② 原来的后继 ${succ.val} 回头把 prior 指向 s。这一步改的是别人的指针，所以要判空。`,
      {
        kind: 'linked',
        doubly: true,
        nodes: freeNodes,
        pointers: [
          { id: pNode.id, label: 'p', tone: 'pri' },
          { id: sId, label: 's', tone: 'gold' },
        ],
        active: sId,
        newId: sId,
        linkFrom: succ.id,
        linkTo: sId,
        note: 'p->next->prior = s',
      },
      [{ k: '后继', v: String(succ.val) }],
    )
  }

  sNode.prior = pNode.id
  r.add(
    6,
    `③ s 的 prior 指向 p。到这里 s 的两个指针都接好了，但它还没被 p 指到。`,
    {
      kind: 'linked',
      doubly: true,
      nodes: freeNodes,
      pointers: [
        { id: pNode.id, label: 'p', tone: 'pri' },
        { id: sId, label: 's', tone: 'gold' },
      ],
      active: sId,
      newId: sId,
      linkFrom: sId,
      linkTo: pNode.id,
      note: 's->prior = p',
    },
    [{ k: 's->prior', v: String(pNode.val) }],
  )

  pNode.next = sId
  r.add(
    7,
    '④ 最后将 p->next 指向 s，插入完成。现在可以沿 next 和 prior 双向遍历。',
    {
      kind: 'linked',
      doubly: true,
      nodes: freeNodes,
      pointers: [
        { id: pNode.id, label: 'p', tone: 'pri' },
        { id: sId, label: 's', tone: 'gold' },
      ],
      active: null,
      newId: null,
      linkFrom: pNode.id,
      linkTo: sId,
      note: '插入完成，双向都能走通',
    },
    [{ k: '结点数', v: String(vals.length + 1) }],
  )

  return r.frames
}

export const listDemos = {
  array: {
    code: seqCode,
    def: [12, 7, 25, 18, 40],
    input: '12,7,25,18,40',
    ...withIntegerInput(buildSeqInsert, 8),
  },
  'link-no-head': {
    code: singlyCodeNoHead,
    def: [30, 20, 10],
    input: '30,20,10',
    ...withIntegerInput((vals) => buildSingly(vals, false), 16),
  },
  'link-head-node': {
    code: singlyCodeHead,
    def: [30, 20, 10],
    input: '30,20,10',
    ...withIntegerInput((vals) => buildSingly(vals, true), 16),
  },
  'link-double-no-head': {
    code: doublyCode,
    def: [30, 20, 10],
    input: '30,20,10',
    ...withIntegerInput((vals) => buildDoubly(vals, false), 16),
  },
  'link-double-head': {
    code: doublyCode,
    def: [30, 20, 10],
    input: '30,20,10',
    ...withIntegerInput((vals) => buildDoubly(vals, true), 16),
  },
}
