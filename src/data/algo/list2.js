/**
 * 线性表 · 后 3 个：循环单链表 / 循环双链表 / 静态链表
 */
import { statementIndex, withIntegerInput, recorder } from './_util'

/* ---------- 循环单链表：尾节点 next 指回头 ---------- */
const circCode = [
  '// 循环单链表：尾节点 next 指回头结点',
  'void MakeCircular(LinkList pHead) {',
  '    if (pHead == NULL) return;',
  '    LNode *pTail = pHead;',
  '    while (pTail->next != NULL)',
  '        pTail = pTail->next;      // 先找到尾节点',
  '    pTail->next = pHead;          // 尾指回头，成环',
  '}',
  '',
  '// 尾插：新节点的 next 指头，尾的 next 指新节点',
  'void InsertTail(LinkList pHead, ElemType e) {',
  '    LNode *s = NewNode(e);',
  '    LNode *pTail = pHead;',
  '    while (pTail->next != pHead) pTail = pTail->next;',
  '    s->next = pHead;              // ① 新节点指回头（先接后）',
  '    pTail->next = s;              // ② 尾指向新节点（再断前）',
  '}',
  '',
  '// 从首元开始，回到头结点时结束遍历',
  'void Traverse(LinkList pHead) {',
  '    LNode *p = pHead->next;',
  '    while (p != pHead) {              // 判断条件从 NULL 变成 pHead',
  '        visit(p);',
  '        p = p->next;',
  '    }',
  '}',
  '',
  'void DeleteFirst(LinkList pHead) {',
  '    LNode *first = pHead->next;',
  '    if (first == pHead) return;',
  '    pHead->next = first->next;  // 绕过首元，保持闭环',
  '    FreeNode(first);',
  '}',
]

function buildCircular(vals) {
  const r = recorder()
  const nodes = [{ id: 0, val: 'Ø', head: true, next: null }]
  vals.forEach((v, i) => {
    const id = i + 1
    nodes.push({ id, val: v, head: false, next: null })
    nodes[nodes.length - 2].next = id
  })
  const tailId = nodes[nodes.length - 1].id

  r.add(
    statementIndex(circCode, 'if (pHead == NULL)'),
    '先把普通单链表建好：头结点后面依次是 ' + vals.join(' → ') + '，尾节点 next 是 NULL。',
    {
      kind: 'linked',
      nodes: nodes.map((n) => ({ ...n })),
      pointers: [{ id: 0, label: 'pHead', tone: 'pri' }],
      note: '还是一棵普通的单链表',
    },
    [
      { k: '表长', v: String(vals.length) },
      { k: 'pTail->next', v: 'NULL' },
    ],
  )

  r.add(
    statementIndex(circCode, 'while (pTail->next != NULL)'),
    '找尾节点：从头结点出发一直 next，直到 next 为 NULL。pTail 顺着链走。',
    {
      kind: 'linked',
      nodes: nodes.map((n) => ({ ...n })),
      pointers: [
        { id: 0, label: 'pHead', tone: 'pri' },
        { id: tailId, label: 'pTail', tone: 'gold' },
      ],
      note: 'pTail 走到尾节点',
    },
    [{ k: 'pTail', v: String(vals[vals.length - 1]) }],
  )

  const looped = nodes.map((n) => ({ ...n }))
  looped[looped.length - 1].next = 0

  r.add(
    statementIndex(circCode, 'pTail->next = pHead;'),
    '尾节点的 next 指向头结点，形成闭环。相对头结点而言，它的前驱仍是尾节点。',
    {
      kind: 'linked',
      circular: true,
      nodes: looped,
      pointers: [{ id: 0, label: 'pHead', tone: 'pri' }],
      note: 'pTail->next = pHead',
    },
    [
      { k: '表长', v: String(vals.length) },
      { k: '成环', v: '是' },
    ],
  )

  r.add(
    statementIndex(circCode, 'while (p != pHead)'),
    '遍历时判断条件变了：以前是 p != NULL，现在是 p != pHead。写错就会死循环，这是循环链表最容易栽的坑。',
    {
      kind: 'linked',
      circular: true,
      nodes: looped,
      pointers: [{ id: 1, label: 'p', tone: 'cyan' }],
      note: '循环条件：p != pHead',
      active: 1,
    },
    [
      { k: 'p', v: String(vals[0]) },
      { k: '终止条件', v: 'p == pHead' },
    ],
  )

  /* ---------- 成环后尾插 ---------- */
  const newId = looped.length
  const grown = looped.map((n) => ({ ...n }))
  grown.push({ id: newId, val: 'X', head: false, next: null })

  r.add(
    statementIndex(circCode, 'while (pTail->next != pHead)'),
    `成环以后再尾插，比普通链表多一个坑：新节点的 next 不能写 NULL，必须指回头结点，否则环就断了。先找尾——注意循环条件是 pTail->next != pHead，不是 != NULL，写错就是死循环。`,
    {
      kind: 'linked',
      circular: true,
      nodes: grown.map((n) => ({ ...n })),
      pointers: [
        { id: 0, label: 'pHead', tone: 'pri' },
        { id: tailId, label: 'pTail', tone: 'gold' },
        { id: newId, label: 's', tone: 'cyan' },
      ],
      note: 'pTail 走到尾：循环条件是 != pHead',
      active: newId,
    },
    [
      { k: '新节点', v: 'X' },
      { k: '找尾条件', v: '!= pHead' },
    ],
  )

  grown[newId].next = 0
  r.add(
    statementIndex(circCode, 's->next = pHead;'),
    '① 先让新节点的 next 指回头结点。先接好后继，下一步改尾指针时环仍闭合。若先改尾指针，环会暂时断开，但 pHead 仍指向头结点。',
    {
      kind: 'linked',
      circular: true,
      nodes: grown.map((n) => ({ ...n })),
      pointers: [{ id: newId, label: 's', tone: 'cyan' }],
      note: 's->next = pHead（先接后）',
      active: newId,
    },
    [{ k: 's->next', v: 'pHead' }],
  )

  grown[tailId].next = newId
  r.add(
    statementIndex(circCode, 'pTail->next = s;'),
    '② 再让原来的尾节点指向新节点。现在链是 ' +
      vals.join(' → ') +
      ' → X → 回头，环仍然闭合。s 是新尾，局部变量 pTail 仍指向原尾。',
    {
      kind: 'linked',
      circular: true,
      nodes: grown.map((n) => ({ ...n })),
      pointers: [
        { id: tailId, label: 'pTail', tone: 'gold' },
        { id: newId, label: 's', tone: 'cyan' },
      ],
      note: '尾插完成，新节点成为新的尾',
      active: newId,
    },
    [
      { k: '表长', v: String(grown.length - 1) },
      { k: '新尾', v: 'X' },
    ],
  )

  /* ---------- 删除第一个数据节点 ---------- */
  const delId = 1
  const after = grown.map((n) => ({ ...n }))
  after[0].next = after[delId].next
  after.splice(delId, 1)

  r.add(
    statementIndex(circCode, 'pHead->next = first->next;'),
    `删除首元节点：让头结点的 next 跳过 ${vals[0]} 指向下一个。循环链表里删首元不用特判「删除后表空」——因为头结点还在，环永远闭合，空表就是 pHead->next == pHead。这是头结点带来的最大便利。`,
    {
      kind: 'linked',
      circular: true,
      nodes: after.map((n) => ({ ...n })),
      pointers: [{ id: 0, label: 'pHead', tone: 'pri' }],
      note: `删掉 ${vals[0]}，环仍闭合`,
    },
    [
      { k: '表长', v: String(after.length - 1) },
      { k: '判空', v: 'pHead->next == pHead' },
    ],
  )

  return r.frames
}

/* ---------- 循环双链表 ---------- */
const circDCode = [
  '// 循环双链表：首尾互指，两个方向都是环',
  'void MakeCircularD(DNode *pHead) {',
  '    if (pHead == NULL) return;',
  '    DNode *pTail = pHead; while (pTail->next) pTail = pTail->next;',
  '    pTail->next = pHead;           // 尾的 next 指回头',
  '    pHead->prior = pTail;          // 头的 prior 指向尾',
  '}',
  '',
  '// 任意节点 p 之后插入 s（四个指针，顺序错了链就断）',
  'void InsertAfter(DNode *p, DNode *s) {',
  '    s->prior = p;                  // ① s 的前驱',
  '    s->next = p->next;             // ② s 的后继',
  '    p->next->prior = s;            // ③ 后继的前驱改成 s',
  '    p->next = s;                   // ④ 最后才动 p->next',
  '}',
  '',
  '// 删除节点 p（循环双链表不用判表尾特例）',
  'void DeleteNode(DNode *p) {',
  '    p->prior->next = p->next;',
  '    p->next->prior = p->prior;',
  '}',
  '',
  '// 判空：只有一个头结点时',
  'bool Empty(DNode *pHead) { return pHead->next == pHead; }',
]

function buildCircularDouble(vals) {
  const r = recorder()
  const nodes = [{ id: 0, val: 'Ø', head: true, next: null, prior: null }]
  vals.forEach((v, i) => {
    const id = i + 1
    const prev = nodes[nodes.length - 1]
    nodes.push({ id, val: v, head: false, next: null, prior: prev.id })
    prev.next = id
  })
  const tailId = nodes[nodes.length - 1].id

  r.add(
    2,
    '双链表已经建好，每个节点 prior 指前驱、next 指后继。此时头结点 prior 是 NULL，尾节点 next 是 NULL。',
    {
      kind: 'linked',
      doubly: true,
      nodes: nodes.map((n) => ({ ...n })),
      pointers: [{ id: 0, label: 'pHead', tone: 'pri' }],
      note: '两个方向都还没成环',
    },
    [{ k: '表长', v: String(vals.length) }],
  )

  r.add(
    3,
    '成环前头结点的 prior 为空。从头沿 next 走到最后一个节点，记为 pTail。',
    {
      kind: 'linked',
      doubly: true,
      nodes: nodes.map((n) => ({ ...n })),
      pointers: [{ id: tailId, label: 'pTail', tone: 'gold' }],
      note: 'pTail 定位到尾节点',
    },
    [{ k: 'pTail', v: String(vals[vals.length - 1]) }],
  )

  const a = nodes.map((n) => ({ ...n }))
  a[a.length - 1].next = 0
  r.add(
    4,
    '① 尾的 next 指回头结点。现在从尾往后走能回到头部。',
    {
      kind: 'linked',
      doubly: true,
      circular: true,
      nodes: a,
      pointers: [{ id: 0, label: 'pHead', tone: 'pri' }],
      note: 'pTail->next = pHead',
    },
    [{ k: '成环', v: '单方向' }],
  )

  a[0].prior = tailId
  r.add(
    5,
    '② 头的 prior 指向尾。两个方向都成环了，这就是循环双链表——从任一节点往前或往后都能走遍全表。',
    {
      kind: 'linked',
      doubly: true,
      circular: true,
      nodes: a.map((n) => ({ ...n })),
      pointers: [{ id: 0, label: 'pHead', tone: 'pri' }],
      note: 'pHead->prior = pTail',
    },
    [
      { k: '成环', v: '双向' },
      { k: '判空条件', v: 'pHead->next == pHead' },
    ],
  )

  /* ---------- 在首元节点之后插入 ---------- */
  const insId = a.length
  const b = a.map((n) => ({ ...n }))
  b.push({ id: insId, val: 'X', head: false, next: null, prior: null })
  const p = 1 /* 首元节点 */
  // 按链上位置绘制，保留原 ID，避免把 X 误画成尾节点。
  const display = [b[0], b[p], b[insId], ...b.slice(2, insId)]

  b[insId].prior = p
  r.add(
    10,
    `在 ${vals[0]} 之后插入 X。循环双链表插入是四个指针，顺序错了链就断。① 先设 s->prior = p，确定新节点的前驱。`,
    {
      kind: 'linked',
      doubly: true,
      circular: true,
      nodes: display,
      pointers: [
        { id: p, label: 'p', tone: 'gold' },
        { id: insId, label: 's', tone: 'cyan' },
      ],
      note: '① s->prior = p',
      active: insId,
    },
    [{ k: '步骤', v: '1 / 4' }],
  )

  b[insId].next = b[p].next
  r.add(
    11,
    `② s->next = p->next，把新节点接到 p 原来的后继上。到这里新节点已经"指向正确"，但它还不在这条链上——没有任何节点指向它。`,
    {
      kind: 'linked',
      doubly: true,
      circular: true,
      nodes: display,
      pointers: [
        { id: p, label: 'p', tone: 'gold' },
        { id: insId, label: 's', tone: 'cyan' },
      ],
      note: '② s->next = p->next',
      active: insId,
    },
    [{ k: '步骤', v: '2 / 4' }],
  )

  b[b[p].next].prior = insId
  r.add(
    12,
    `③ 让 p 的原后继的 prior 改指 s。这一步最容易漏——漏了的话从后往前遍历会跳过新节点，双向就变成单向。`,
    {
      kind: 'linked',
      doubly: true,
      circular: true,
      nodes: display,
      pointers: [
        { id: p, label: 'p', tone: 'gold' },
        { id: insId, label: 's', tone: 'cyan' },
      ],
      note: '③ 后继->prior = s',
      active: b[p].next,
    },
    [{ k: '步骤', v: '3 / 4' }],
  )

  b[p].next = insId
  r.add(
    13,
    `④ 最后才动 p->next = s。放最后的原因：前面三步都还在用 p->next 找目标，提前改就找不到了。插入完成，双向环仍然闭合。`,
    {
      kind: 'linked',
      doubly: true,
      circular: true,
      nodes: display,
      pointers: [{ id: insId, label: 's', tone: 'cyan' }],
      note: '④ p->next = s，四步完成',
      active: insId,
    },
    [{ k: '表长', v: String(b.length - 1) }],
  )

  // 节点编号不代表链上的位置。先改正向边，反向边改好后再移除 X。
  const x = b[insId]
  const before = b[x.prior]
  const after = b[x.next]
  const adjacent = [
    { k: '前驱 ID', v: String(before.id) },
    { k: '后继 ID', v: String(after.id) },
  ]
  before.next = after.id
  r.add(
    18,
    '删除 X 的第一步。前驱的 next 跳过 X，后继的 prior 此时仍指向 X。',
    {
      kind: 'linked',
      doubly: true,
      circular: true,
      nodes: display,
      pointers: [{ id: x.id, label: 'p', tone: 'gold' }],
      active: before.id,
      note: '前驱.next 已绕过 X，反向连接待更新',
    },
    adjacent,
  )

  after.prior = before.id
  r.add(
    19,
    '后继的 prior 改指 X 的前驱。X 已脱链，沿 next 或 prior 都能回到头结点。',
    {
      kind: 'linked',
      doubly: true,
      circular: true,
      nodes: b.filter((n) => n.id !== x.id),
      pointers: [{ id: 0, label: 'pHead', tone: 'pri' }],
      active: after.id,
      note: '删除 X 完成，双向环恢复',
    },
    [...adjacent, { k: '表长', v: String(vals.length) }],
  )
  return r.frames
}

/* ==================== 静态链表 ==================== */
const staticCode = [
  'struct Node { int data, next; };',
  'Node L[10];  // 0 是逻辑链头，1 到 9 为数据槽',
  'int avail;',
  'void InitList() {',
  '    L[0].next = -1;',
  '    for (int i = 1; i < 9; ++i) L[i].next = i + 1;',
  '    L[9].next = -1; avail = 1;',
  '}',
  'bool PushFront(int value) {',
  '    int s = avail;',
  '    if (s == -1) return false;',
  '    avail = L[s].next;',
  '    L[s].data = value; L[s].next = L[0].next;',
  '    L[0].next = s;',
  '    return true;',
  '}',
  'void Traverse() {',
  '    for (int i = L[0].next; i != -1; i = L[i].next) visit(L[i].data);',
  '}',
  'void PopFront() {',
  '    int s = L[0].next;',
  '    if (s == -1) return;',
  '    L[0].next = L[s].next;',
  '    L[s].next = avail;',
  '    avail = s;',
  '}',
]

function buildStatic(seed) {
  const r = recorder()
  const data = Array(10).fill('·')
  data[0] = 'Ø'
  const next = Array.from({ length: 10 }, (_, i) => (i === 0 || i === 9 ? -1 : i + 1))
  let avail = 1
  const chain = (start) => {
    const ids = []
    for (let i = start; i !== -1; i = next[i]) {
      if (ids.includes(i)) throw new Error('静态链表出现环')
      ids.push(i)
    }
    return ids
  }
  function record(line, desc, note, hot, s = null) {
    const live = chain(next[0])
    const free = chain(avail)
    const row = (values) =>
      values.map((v, i) => ({
        v,
        state: hot.includes(i) ? 'on' : free.includes(i) ? 'dim' : '',
      }))
    r.add(
      line,
      desc,
      {
        kind: 'matrix',
        rows: 2,
        cols: 10,
        rowLabels: ['data', 'next'],
        colLabels: next.map((_, i) => String(i)),
        cells: [row(data), row(next)],
        avail,
        note,
      },
      [
        { k: 'next[0]', v: String(next[0]) },
        { k: 'avail', v: String(avail) },
        { k: '表长', v: String(live.length) },
        { k: '空闲', v: String(free.length) },
        ...(s === null ? [] : [{ k: 's', v: String(s) }]),
      ],
    )
  }
  record(
    6,
    '0 号槽只作头结点。next[0] 是逻辑链入口，avail 是备用链入口，-1 表示链尾。',
    '空表，备用链 1 → 2 → … → 9 → -1',
    [0, 1],
  )
  for (const value of seed) {
    const s = avail
    record(
      9,
      `准备头插 ${value}，读取备用链头 ${s}。若为 -1 则没有可用槽。`,
      `候选槽 s = ${s}`,
      [s],
      s,
    )
    if (s === -1) {
      record(10, '备用链为空，插入失败。', '无可用槽', [])
      break
    }
    avail = next[s]
    record(
      11,
      `${s} 号槽脱离备用链，尚未加入逻辑链。备用链头变为 ${avail}。`,
      `取出 ${s} 号槽，avail = ${avail}`,
      [s, avail],
      s,
    )
    data[s] = value
    next[s] = next[0]
    record(
      12,
      `写入 ${value}，让新槽指向原首元下标 ${next[s]}。`,
      `data[${s}] = ${value}，next[${s}] = ${next[s]}`,
      [s],
      s,
    )
    next[0] = s
    record(
      13,
      '更新头结点的 next，完成头插。备用链入口不变。',
      `头插完成，next[0] = ${s}`,
      [0, s],
      s,
    )
  }
  const order = chain(next[0])
  record(
    17,
    `从 next[0] 开始沿下标遍历，依次得到 ${order.map((i) => data[i]).join(' → ')}。`,
    `逻辑链下标 0 → ${order.join(' → ')} → -1`,
    order,
  )
  const s = next[0]
  record(20, `准备删除首元，记录槽号 ${s}，值为 ${data[s]}。`, `待删除 s = ${s}`, [s], s)
  next[0] = next[s]
  record(
    22,
    '头结点跳过首元。被摘下的槽暂时不属于任何一条链。',
    `摘下 ${s}，next[0] = ${next[0]}`,
    [0, s],
    s,
  )
  next[s] = avail
  record(23, '先让待回收槽指向原备用链头，此时 avail 未改变。', `next[${s}] = ${avail}`, [s], s)
  avail = s
  record(
    24,
    '最后更新 avail。空闲槽中残留的旧值不属于逻辑链，下次分配时会被覆盖。',
    `回收完成，avail = ${avail}`,
    [s],
    s,
  )
  return r.frames
}

export const listDemos2 = {
  'link-circular': {
    code: circCode,
    def: [30, 20, 10],
    input: '30,20,10',
    ...withIntegerInput(buildCircular, 16),
  },
  'link-circular-double': {
    code: circDCode,
    def: [30, 20, 10],
    input: '30,20,10',
    ...withIntegerInput(buildCircularDouble, 16),
  },
  'link-static': {
    code: staticCode,
    def: [12, 7, 25, 18],
    input: '12,7,25,18',
    ...withIntegerInput(buildStatic, 9),
  },
}
