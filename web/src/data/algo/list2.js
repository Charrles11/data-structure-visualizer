/**
 * 线性表 · 后 3 个：循环单链表 / 循环双链表 / 静态链表
 */
import { recorder } from './_util'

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
  '// 遍历：走到 p 的前驱为止（p 为起点）',
  'LNode *p = pHead->next;',
  'while (p != pHead) {              // 判断条件从 NULL 变成 pHead',
  '    visit(p);',
  '    p = p->next;',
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

  r.add(2, '先把普通单链表建好：头结点后面依次是 ' + vals.join(' → ') + '，尾节点 next 是 NULL。', {
    kind: 'linked',
    nodes: nodes.map((n) => ({ ...n })),
    pointers: [{ id: 0, label: 'pHead', tone: 'pri' }, { id: tailId, label: 'pTail', tone: 'gold' }],
    note: '还是一棵普通的单链表',
  }, [{ k: '表长', v: String(vals.length) }, { k: 'pTail->next', v: 'NULL' }])

  r.add(4, '找尾节点：从头结点出发一直 next，直到 next 为 NULL。pTail 顺着链走。', {
    kind: 'linked',
    nodes: nodes.map((n) => ({ ...n })),
    pointers: [{ id: 0, label: 'pHead', tone: 'pri' }, { id: tailId, label: 'pTail', tone: 'gold' }],
    note: 'pTail 走到尾节点',
  }, [{ k: 'pTail', v: String(vals[vals.length - 1]) }])

  const looped = nodes.map((n) => ({ ...n }))
  looped[looped.length - 1].next = 0

  r.add(6, '把尾节点的 next 改成头结点，链成环。这一步做完，「尾」这个概念就不存在了——从任何节点出发都能走遍全表。', {
    kind: 'linked',
    circular: true,
    nodes: looped,
    pointers: [{ id: 0, label: 'pHead', tone: 'pri' }],
    note: 'pTail->next = pHead',
  }, [{ k: '表长', v: String(vals.length) }, { k: '成环', v: '是' }])

  r.add(11, '遍历时判断条件变了：以前是 p != NULL，现在是 p != pHead。写错就会死循环，这是循环链表最容易栽的坑。', {
    kind: 'linked',
    circular: true,
    nodes: looped,
    pointers: [{ id: 1, label: 'p', tone: 'cyan' }],
    note: '循环条件：p != pHead',
    active: 1,
  }, [{ k: 'p', v: String(vals[0]) }, { k: '终止条件', v: 'p == pHead' }])

  /* ---------- 成环后尾插 ---------- */
  const newId = looped.length
  const grown = looped.map((n) => ({ ...n }))
  grown.push({ id: newId, val: 'X', head: false, next: null })

  r.add(13, `成环以后再尾插，比普通链表多一个坑：新节点的 next 不能写 NULL，必须指回头结点，否则环就断了。先找尾——注意循环条件是 pTail->next != pHead，不是 != NULL，写错就是死循环。`, {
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
  }, [{ k: '新节点', v: 'X' }, { k: '找尾条件', v: '!= pHead' }])

  grown[newId].next = 0
  r.add(15, '① 先让新节点的 next 指回头结点。这一步必须在前——如果先把尾节点改指新节点，就再也找不到头了。', {
    kind: 'linked',
    circular: true,
    nodes: grown.map((n) => ({ ...n })),
    pointers: [{ id: newId, label: 's', tone: 'cyan' }],
    note: 's->next = pHead（先接后）',
    active: newId,
  }, [{ k: 's->next', v: 'pHead' }])

  grown[tailId].next = newId
  r.add(16, '② 再让原来的尾节点指向新节点。现在链是 ' + vals.join(' → ') + ' → X → 回头，环仍然闭合，新节点成了新的尾。', {
    kind: 'linked',
    circular: true,
    nodes: grown.map((n) => ({ ...n })),
    pointers: [{ id: newId, label: 'pTail', tone: 'gold' }],
    note: '尾插完成，新节点成为新的尾',
    active: newId,
  }, [{ k: '表长', v: String(grown.length - 1) }, { k: '新尾', v: 'X' }])

  /* ---------- 删除第一个数据节点 ---------- */
  const delId = 1
  const after = grown.map((n) => ({ ...n }))
  after[0].next = after[delId].next
  after.splice(delId, 1)

  r.add(11, `删除首元节点：让头结点的 next 跳过 ${vals[0]} 指向下一个。循环链表里删首元不用特判「删除后表空」——因为头结点还在，环永远闭合，空表就是 pHead->next == pHead。这是头结点带来的最大便利。`, {
    kind: 'linked',
    circular: true,
    nodes: after.map((n) => ({ ...n })),
    pointers: [{ id: 0, label: 'pHead', tone: 'pri' }],
    note: `删掉 ${vals[0]}，环仍闭合`,
  }, [{ k: '表长', v: String(after.length - 1) }, { k: '判空', v: 'pHead->next == pHead' }])

  return r.frames
}

/* ---------- 循环双链表 ---------- */
const circDCode = [
  '// 循环双链表：首尾互指，两个方向都是环',
  'void MakeCircularD(DNode *pHead) {',
  '    if (pHead == NULL) return;',
  '    DNode *pTail = pHead->prior;   // 双链表找尾：直接看 prior',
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
  'if (pHead->next == pHead) return true;',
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

  r.add(2, '双链表已经建好，每个节点 prior 指前驱、next 指后继。此时头结点 prior 是 NULL，尾节点 next 是 NULL。', {
    kind: 'linked',
    doubly: true,
    nodes: nodes.map((n) => ({ ...n })),
    pointers: [{ id: 0, label: 'pHead', tone: 'pri' }, { id: tailId, label: 'pTail', tone: 'gold' }],
    note: '两个方向都还没成环',
  }, [{ k: '表长', v: String(vals.length) }])

  r.add(4, '双链表找尾不用遍历：头结点的 prior 本来就应该指向尾。这里先按普通遍历找到尾。', {
    kind: 'linked',
    doubly: true,
    nodes: nodes.map((n) => ({ ...n })),
    pointers: [{ id: tailId, label: 'pTail', tone: 'gold' }],
    note: 'pTail 定位到尾节点',
  }, [{ k: 'pTail', v: String(vals[vals.length - 1]) }])

  const a = nodes.map((n) => ({ ...n }))
  a[a.length - 1].next = 0
  r.add(5, '① 尾的 next 指回头结点。现在从尾往后走能回到头部。', {
    kind: 'linked',
    doubly: true,
    circular: true,
    nodes: a,
    pointers: [{ id: 0, label: 'pHead', tone: 'pri' }],
    note: 'pTail->next = pHead',
  }, [{ k: '成环', v: '单方向' }])

  a[0].prior = tailId
  r.add(6, '② 头的 prior 指向尾。两个方向都成环了，这就是循环双链表——从任一节点往前或往后都能走遍全表。', {
    kind: 'linked',
    doubly: true,
    circular: true,
    nodes: a.map((n) => ({ ...n })),
    pointers: [{ id: 0, label: 'pHead', tone: 'pri' }],
    note: 'pHead->prior = pTail',
  }, [{ k: '成环', v: '双向' }, { k: '判空条件', v: 'pHead->next == pHead' }])

  /* ---------- 在首元节点之后插入 ---------- */
  const insId = a.length
  const b = a.map((n) => ({ ...n }))
  b.push({ id: insId, val: 'X', head: false, next: null, prior: null })
  const p = 1 /* 首元节点 */

  b[insId].prior = p
  r.add(10, `在 ${vals[0]} 之后插入 X。循环双链表插入是四个指针，顺序错了链就断。① 先设 s->prior = p，确定新节点的前驱。`, {
    kind: 'linked',
    doubly: true,
    circular: true,
    nodes: b.map((n) => ({ ...n })),
    pointers: [{ id: p, label: 'p', tone: 'gold' }, { id: insId, label: 's', tone: 'cyan' }],
    note: '① s->prior = p',
    active: insId,
  }, [{ k: '步骤', v: '1 / 4' }])

  b[insId].next = b[p].next
  r.add(11, `② s->next = p->next，把新节点接到 p 原来的后继上。到这里新节点已经"指向正确"，但它还不在这条链上——没有任何节点指向它。`, {
    kind: 'linked',
    doubly: true,
    circular: true,
    nodes: b.map((n) => ({ ...n })),
    pointers: [{ id: p, label: 'p', tone: 'gold' }, { id: insId, label: 's', tone: 'cyan' }],
    note: '② s->next = p->next',
    active: insId,
  }, [{ k: '步骤', v: '2 / 4' }])

  b[b[p].next].prior = insId
  r.add(12, `③ 让 p 的原后继的 prior 改指 s。这一步最容易漏——漏了的话从后往前遍历会跳过新节点，双向就变成单向。`, {
    kind: 'linked',
    doubly: true,
    circular: true,
    nodes: b.map((n) => ({ ...n })),
    pointers: [{ id: p, label: 'p', tone: 'gold' }, { id: insId, label: 's', tone: 'cyan' }],
    note: '③ 后继->prior = s',
    active: b[p].next,
  }, [{ k: '步骤', v: '3 / 4' }])

  b[p].next = insId
  r.add(13, `④ 最后才动 p->next = s。放最后的原因：前面三步都还在用 p->next 找目标，提前改就找不到了。插入完成，双向环仍然闭合。`, {
    kind: 'linked',
    doubly: true,
    circular: true,
    nodes: b.map((n) => ({ ...n })),
    pointers: [{ id: insId, label: 's', tone: 'cyan' }],
    note: '④ p->next = s，四步完成',
    active: insId,
  }, [{ k: '表长', v: String(b.length - 1) }])

  /* ---------- 删除这个节点 ---------- */
  b[insId - 1].next = b[insId].next
  b[b[insId].next].prior = insId - 1
  const c = b.filter((n) => n.id !== insId)

  r.add(17, `删除 X：p->prior->next = p->next，p->next->prior = p->prior，两句话就完事。循环双链表删除最舒服的地方是——不用判「删的是不是尾节点」，因为尾的 next 不是 NULL 而是头结点，两个判断能合成一个。`, {
    kind: 'linked',
    doubly: true,
    circular: true,
    nodes: c.map((n) => ({ ...n })),
    pointers: [{ id: 0, label: 'pHead', tone: 'pri' }],
    note: '删除完成，双向环保持闭合',
  }, [{ k: '表长', v: String(c.length - 1) }, { k: '特例', v: '无（不用判尾）' }])

  return r.frames
}

/* ---------- 静态链表：数组模拟指针 ---------- */
const staticCode = [
  '// 静态链表：用数组存节点，next 存下一个节点的下标',
  '#define MAXSIZE 10',
  'typedef struct { ElemType data; int next; } SLinkList[MAXSIZE];',
  '',
  '// 0 号是头结点；1 号起把所有空闲节点串成一条"备用链"',
  'void InitList(SLinkList &L) {',
  '    for (int i = 1; i < MAXSIZE - 1; i++) L[i].next = i + 1;',
  '    L[MAXSIZE - 1].next = -1;',
  '    L[0].next = -1;                  // 头结点 next = -1，空表',
  '}',
  '',
  '// 从备用链摘一个节点，相当于 malloc',
  'int MallocNode(SLinkList &L) {',
  '    int i = L[0].next;               // 备用链的头',
  '    if (i != -1) L[0].next = L[i].next;',
  '    return i;',
  '}',
  '',
  '// 把节点还给备用链，相当于 free',
  'void FreeNode(SLinkList &L, int i) {',
  '    L[i].next = L[0].next;',
  '    L[0].next = i;',
  '}',
  '',
  '// 第 pos 个位置插入 e：先找前驱，再摘节点接上',
  'bool ListInsert(SLinkList &L, int pos, ElemType e) {',
  '    int p = 0;                                    // 从头结点出发',
  '    for (int j = 0; j < pos - 1; j++) p = L[p].next;',
  '    int s = MallocNode(L);                        // 摘一个空闲节点',
  '    if (s == -1) return false;                    // 空间耗尽',
  '    L[s].data = e;',
  '    L[s].next = L[p].next;                        // 先接后',
  '    L[p].next = s;                                // 再断前',
  '    return true;',
  '}',
]

function buildStatic(vals) {
  const r = recorder()
  const CAP = 10
  const seed = Array.isArray(vals) && vals.length ? vals.slice(0, 3) : [12, 7, 25]

  /* 0 号头结点；data[0] 画成 Ø。avail 是备用链头，独立于 next[0] */
  const data = new Array(CAP).fill('·')
  const next = new Array(CAP).fill(-1)
  let avail = -1
  data[0] = 'Ø'

  const cells = (hot = [], tones = {}) => {
    const rowData = data.map((v, i) => ({ v: i === 0 ? 'Ø' : v, state: tones[i] || (hot.includes(i) ? 'hi' : i === 0 ? 'dim' : '') }))
    const rowNext = next.map((v, i) => ({ v: v === -1 ? '−1' : String(v), state: hot.includes(i) ? 'hi' : '' }))
    return [rowData, rowNext]
  }

  const snap = (note, hot = [], tones = {}) => ({
    kind: 'matrix',
    rows: 2,
    cols: CAP,
    cells: cells(hot, tones),
    rowLabels: ['data', 'next'],
    colLabels: data.map((_, i) => String(i)),
    note,
  })

  /* 逻辑链表当前内容（顺着 next 走） */
  const chain = () => {
    const out = []
    let i = next[0]
    const guard = new Set()
    while (i !== -1 && !guard.has(i)) {
      guard.add(i)
      out.push(i)
      i = next[i]
    }
    return out
  }
  const chainText = () => {
    const c = chain()
    return c.length ? c.map((i) => data[i]).join(' → ') + ' → −1' : '空表'
  }
  const used = () => chain().length
  const freeCount = () => CAP - 1 - used()
  const vv = (extra) => [
    { k: '容量', v: String(CAP) },
    { k: '已用', v: String(used()) },
    { k: '备用链头', v: avail === -1 ? '−1' : String(avail) },
    ...(extra || []),
  ]

  /* ---------- 1. 初始化：搭备用链 ---------- */
  for (let i = 1; i < CAP - 1; i += 1) next[i] = i + 1
  next[CAP - 1] = -1
  next[0] = -1
  avail = 1

  r.add(6, `初始化：0 号是头结点，next = −1 表示空表。1~${CAP - 1} 号全部空闲，用 next 把它们串成一条"备用链" 1→2→…→−1，备用链的头记在 avail 里。这条链就是静态链表的"内存池"，摘节点和还节点都在它上面做。`, snap(
    '备用链 1 → 2 → … → 8 → −1，avail = 1；头结点 next = −1 空表',
    [0]
  ), vv())

  /* ---------- 2. 依次插入 ---------- */
  seed.forEach((val) => {
    const pos = 1 /* 每次都插在第 1 个位置，方便看清"头插" */

    /* 找前驱 */
    let p = 0
    const trail = [0]
    for (let j = 0; j < pos - 1; j += 1) {
      p = next[p]
      trail.push(p)
    }
    r.add(28, `插入 ${val} 到第 ${pos} 个位置：从头结点出发走 ${pos - 1} 步找前驱，前驱是 ${p} 号${p === 0 ? '（头结点）' : '（' + data[p] + '）'}。这一步和真链表一样，只是"指针"换成了下标。`, snap(
      `找前驱：第 ${pos - 1} 步落在 ${p} 号`,
      trail
    ), vv([{ k: '插入值', v: String(val) }, { k: '前驱', v: String(p) }]))

    /* MallocNode：从备用链摘一个 */
    if (avail === -1) return
    const s = avail
    avail = next[s]
    r.add(14, `MallocNode：从备用链摘下 ${s} 号节点（相当于 malloc）。做法是让 avail 直接跳到 ${avail === -1 ? '−1' : avail}——摘链只要改一个变量，不真的分配内存，这也是静态链表能用在无指针语言里的原因。`, snap(
      `摘节点：${s} 号取出，备用链头 avail = ${avail === -1 ? '−1' : avail}`,
      [0, s],
      { [s]: 'dim' }
    ), vv([{ k: '摘到节点', v: s + ' 号' }]))

    /* 填数据 + 接链 */
    data[s] = val
    const oldNext = next[p]
    next[s] = oldNext
    r.add(31, `把 ${val} 填进 ${s} 号节点的 data，再让它的 next 指向原来的后继 ${oldNext === -1 ? '−1' : oldNext}。注意顺序：先接后，再断前，否则后半条链就丢了。`, snap(
      `${s} 号：data = ${val}，next = ${oldNext === -1 ? '−1' : oldNext}`,
      [s, p]
    ), vv([{ k: '节点', v: s + ' 号' }]))

    next[p] = s
    r.add(32, `最后让前驱 ${p} 号的 next 指向 ${s}，链接建立。现在逻辑顺序是 ${chainText()}，但它们在数组里可能完全不相邻——物理位置由下标决定，逻辑顺序由 next 决定，这是静态链表的全部精髓。`, snap(
      `${p} 号 next 改成 ${s}，链接建立`,
      [p, s]
    ), vv([{ k: '链表现状', v: chainText() }]))
  })

  /* ---------- 3. 遍历 ---------- */
  const c0 = chain()
  r.add(28, `遍历：从 next[0] 出发，每次 i = next[i]，走到 −1 停。访问顺序 ${['0', ...c0.map(String), '−1'].join(' → ')}，得到 ${chainText()}。整个遍历只看 next 数组，data 数组完全不用顺序访问。`, snap(
    `遍历路径：0 → ${c0.join(' → ')}${c0.length ? ' → ' : ''}−1`,
    [0, ...c0]
  ), vv([{ k: '长度', v: String(c0.length) }]))

  /* ---------- 4. 删除第 1 个元素 ---------- */
  if (c0.length) {
    const del = c0[0]
    const nxt = next[del]
    r.add(20, `删除第 1 个元素（${del} 号，值 ${data[del]}）：先找前驱——这里是头结点 0，再让 next[0] 跳过 ${del} 指向 ${nxt === -1 ? '−1' : nxt}。`, snap(
      `跳过 ${del} 号：next[0] = ${nxt === -1 ? '−1' : nxt}`,
      [0, del]
    ), vv([{ k: '待删', v: data[del] }]))

    next[0] = nxt
    r.add(20, `节点从逻辑链上摘下来了，但它还占着数组空间。静态链表里"删除"的第二步必须紧跟——把节点还给备用链，否则这片空间永远要不回来。`, snap(
      `${del} 号已脱离逻辑链，等待回收`,
      [del],
      { [del]: 'dim' }
    ), vv([{ k: '链表现状', v: chainText() }]))

    /* FreeNode：头插回备用链 */
    next[del] = avail
    avail = del
    r.add(22, `FreeNode：让 ${del} 号的 next 指向备用链原来的头 ${next[del] === -1 ? '−1' : next[del]}，再把 avail 指向 ${del}，头插回备用链。这一步和 MallocNode 正好互为逆操作，一摘一还，空间就循环用起来了。`, snap(
      `回收：${del} 号头插回备用链，avail = ${del}`,
      [0, del]
    ), vv())

    r.add(22, `回收完成：逻辑链是 ${chainText()}，备用链头是 ${del}，空闲 ${CAP - 1 - chain().length} 个。这就是静态链表能用一块固定数组反复增删的原因——不用 free，只是把下标串回池子。`, snap(
      `完成：逻辑链 ${chainText()}，avail = ${avail}`,
      [0]
    ), vv())
  }

  return r.frames
}

export const listDemos2 = {
  'link-circular': {
    code: circCode,
    def: [30, 20, 10],
    input: '30,20,10',
    build: (vals) => buildCircular(vals),
  },
  'link-circular-double': {
    code: circDCode,
    def: [30, 20, 10],
    input: '30,20,10',
    build: (vals) => buildCircularDouble(vals),
  },
  'link-static': {
    code: staticCode,
    def: [12, 7, 25, 18],
    input: '12,7,25,18',
    build: (vals) => buildStatic(vals),
  },
}
