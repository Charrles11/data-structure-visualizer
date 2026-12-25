/**
 * 栈和队列 · 前 8 个基础操作
 *   栈-顺序表 / 栈-链表-带头 / 栈-链表-不带头 /
 *   队列-顺序表 / 队列-链表-带头 / 队列-链表-不带头 /
 *   队列-顺序表-循环队列 / 队列-双端队列
 */
import { sequenceInput, markOperations } from './operations'
import { statementIndex, recorder, arrState } from './_util'

/* ============================ 栈-顺序表 ============================ */
const sqStackCode = [
  '#define MAXSIZE 8',
  'typedef struct {',
  '    ElemType data[MAXSIZE];',
  '    int top;                 // 栈顶下标，空栈是 -1',
  '} SqStack;',
  '',
  'bool Push(SqStack &S, ElemType x) {',
  '    if (S.top == MAXSIZE - 1) return false;   // 栈满',
  '    S.data[++S.top] = x;                      // 先加 top 再存',
  '    return true;',
  '}',
  '',
  'bool Pop(SqStack &S, ElemType &x) {',
  '    if (S.top == -1) return false;            // 栈空',
  '    x = S.data[S.top--];                      // 先取值再减 top',
  '    return true;',
  '}',
]

function buildSeqStack(vals) {
  const r = recorder()
  const max = 8
  const arr = new Array(max).fill(null)
  let top = -1
  const snap = (note) =>
    arrState(arr, {
      note,
      stackTop: top >= 0 ? top : null,
      highlight: top >= 0 ? [top] : [],
      empty: arr.flatMap((v, i) => (v === null ? [i] : [])),
      // Pop 只移动边界，淡化仍留在底层数组中的值。
      excluded: arr.flatMap((v, i) => (i > top && v !== null ? [i] : [])),
    })
  const vars = (...extra) => [
    { k: 'top', v: String(top) },
    { k: '元素个数', v: String(top + 1) },
    ...extra,
  ]

  r.add(3, '空栈的 top 为 -1。非空时 top 指向栈顶元素的下标。', snap('top = -1，容量 8'), vars())
  for (const { name, value: v } of markOperations(vals, r)) {
    if (name === '入栈') {
      if (top === max - 1) {
        r.add(
          7,
          `Push(${v})：top 已到 7，栈满，返回 false，不写入。`,
          snap('栈满 · 入栈失败'),
          vars({ k: '返回值', v: 'false' }),
        )
        continue
      }
      arr[++top] = v
      r.add(
        8,
        `Push(${v}) 先把 top 增加到 ${top}，再写入 data[${top}] = ${v}。`,
        snap(`top = ${top}，栈顶为 ${v}`),
        vars({ k: '栈顶', v: String(v) }),
      )
      continue
    }
    if (top < 0) {
      r.add(
        13,
        'Pop：top = -1，栈空，返回 false，不读取数组。',
        snap('空栈 · 出栈失败'),
        vars({ k: '返回值', v: 'false' }),
      )
      continue
    }
    r.add(
      13,
      `Pop 先判空。top = ${top}，不等于 -1，可以读取栈顶。`,
      snap(`准备弹出 data[${top}] = ${arr[top]}`),
      vars(),
    )
    const old = top
    const popped = arr[top--]
    const result = vars({ k: 'x', v: String(popped) })
    const note = `x = ${popped}，top = ${top}，淡色格已出栈`
    r.add(
      14,
      `先读出 data[${old}] = ${popped} 赋给 x，再将 top 减为 ${top}。原槽位的值未被擦除。`,
      snap(note),
      result,
    )
    r.add(
      15,
      `Pop 返回 true，x = ${popped}，top = ${top}。${top < 0 ? '栈已空' : '新栈顶是 ' + arr[top]}。淡色的 data[${old}] 已不属于栈。`,
      snap(note),
      result,
    )
  }
  return r.frames
}

/* ============================ 栈-链表 ============================ */
const linkStackHeadCode = [
  'LiStack S = new LNode{}; // 头结点的 next 为空',
  'bool Push(LiStack &S, ElemType x) {',
  '    LNode *p = (LNode *)malloc(sizeof(LNode));',
  '    p->data = x;',
  '    p->next = S->next;        // 新节点接在头结点后面',
  '    S->next = p;              // 头结点指向新节点',
  '    return true;',
  '}',
  '',
  'bool Pop(LiStack &S, ElemType &x) {',
  '    if (S->next == NULL) return false;   // 栈空',
  '    LNode *p = S->next;',
  '    x = p->data;',
  '    S->next = p->next;        // 头结点跳过 p',
  '    free(p);',
  '    return true;',
  '}',
]

const linkStackNoHeadCode = [
  'LiStack S = NULL; // 不带头结点，S 就是栈顶指针',
  'bool Push(LiStack &S, ElemType x) {',
  '    LNode *p = (LNode *)malloc(sizeof(LNode));',
  '    p->data = x;',
  '    p->next = S;              // 新节点指向原栈顶',
  '    S = p;                    // S 移到新节点',
  '    return true;',
  '}',
  '',
  'bool Pop(LiStack &S, ElemType &x) {',
  '    if (S == NULL) return false;         // 栈空',
  '    LNode *p = S;',
  '    x = p->data;',
  '    S = p->next;              // S 后移，注意空栈时要变成 NULL',
  '    free(p);',
  '    return true;',
  '}',
]

function buildLinkStack(vals, headNode) {
  const r = recorder()
  const nodes = headNode ? [{ id: 0, val: 'Ø', head: true, next: null }] : []
  let nextId = 1
  const topPtr = () => {
    if (headNode) return [{ id: 0, label: 'S', tone: 'pri' }]
    if (!nodes.length) return []
    return [{ id: nodes[0].id, label: 'S（栈顶）', tone: 'pri' }]
  }

  r.add(
    0,
    headNode
      ? '带头结点的链栈：S 指向头结点，真正的栈顶是 S->next。空栈时 S->next == NULL。'
      : '不带头结点的链栈：S 直接指向栈顶元素，空栈时 S == NULL。少一个结点，但出栈到空时要记得把 S 置空。',
    {
      kind: 'linked',
      nodes: nodes.slice(),
      pointers: topPtr(),
      emptyLabel: 'S = NULL',
      note: headNode ? 'S->next == NULL，栈空' : 'S == NULL，栈空',
    },
    [
      { k: '栈空', v: '是' },
      { k: headNode ? 'S->next' : 'S', v: 'NULL' },
    ],
  )

  const start = Number(headNode)
  const refName = headNode ? 'S->next' : 'S'
  const snapshot = (note, extra = {}) => ({
    kind: 'linked',
    nodes,
    pointers: topPtr(),
    note,
    emptyLabel: 'S = NULL',
    ...extra,
  })
  const vars = (...extra) => [
    { k: refName, v: nodes[start] ? '#' + nodes[start].id : 'NULL' },
    { k: '元素个数', v: String(nodes.length - start) },
    ...extra,
  ]
  for (const { name, value: v } of markOperations(vals, r)) {
    if (name === '入栈') {
      const id = nextId++
      const next = nodes[start]?.id ?? null
      nodes.splice(start, 0, { id, val: v, head: false, next })
      if (headNode) nodes[0].next = id
      r.add(
        5,
        `Push(${v})：新节点 #${id} 的 next 接住原栈顶 ${next === null ? 'NULL' : '#' + next}，再让 ${refName} 指向它。`,
        snapshot(refName + ' = p', {
          active: id,
          newId: id,
          linkFrom: headNode ? 0 : id,
          linkTo: headNode ? id : next,
        }),
        vars({ k: '栈顶', v: String(v) }),
      )
    } else if (nodes.length === start) {
      r.add(
        10,
        `Pop：${refName} 为空，返回 false，栈不变。`,
        snapshot('栈空 · 出栈失败'),
        vars({ k: '返回值', v: 'false' }),
      )
    } else {
      const [old] = nodes.splice(start, 1)
      if (headNode) nodes[0].next = old.next
      r.add(
        13,
        `Pop()：取走栈顶 ${old.val}，${refName} 移到 ${old.next === null ? 'NULL' : '#' + old.next}。`,
        snapshot('x = ' + old.val, { active: old.next }),
        vars({ k: 'x', v: String(old.val) }),
      )
    }
  }
  return r.frames
}

/* ============================ 队列-顺序表 ============================ */
const seqQueueCode = [
  'const int MAXSIZE = 8;',
  'struct SqQueue { int data[MAXSIZE], front, rear; };',
  'SqQueue Q = {};  // front = rear = 0',
  'bool EnQueue(SqQueue &Q, int x) {',
  '    if (Q.rear == MAXSIZE) return false;',
  '    Q.data[Q.rear++] = x;',
  '    return true;',
  '}',
  'bool DeQueue(SqQueue &Q, int &x) {',
  '    if (Q.front == Q.rear) return false;',
  '    x = Q.data[Q.front++];',
  '    return true;',
  '}',
  'int Writable(const SqQueue &Q) {',
  '    return MAXSIZE - Q.rear;',
  '}',
]

const circQueueCode = [
  'const int MAXSIZE = 8;',
  'struct SqQueue { int data[MAXSIZE], front, rear; };',
  'SqQueue Q = {};  // front = rear = 0',
  'bool EnQueue(SqQueue &Q, int x) {',
  '    if ((Q.rear + 1) % MAXSIZE == Q.front) return false;',
  '    Q.data[Q.rear] = x; Q.rear = (Q.rear + 1) % MAXSIZE;',
  '    return true;',
  '}',
  'bool DeQueue(SqQueue &Q, int &x) {',
  '    if (Q.front == Q.rear) return false;',
  '    x = Q.data[Q.front]; Q.front = (Q.front + 1) % MAXSIZE;',
  '    return true;',
  '}',
  'bool Full(const SqQueue &Q) {',
  '    return (Q.rear + 1) % MAXSIZE == Q.front;',
  '}',
]

function buildArrayQueue(vals, circular, custom) {
  const r = recorder()
  const size = 8
  const arr = Array(size).fill(null)
  let front = 0
  let rear = 0
  const advance = (index) => (circular ? (index + 1) % size : index + 1)
  const length = () => (circular ? (rear - front + size) % size : rear - front)
  const writable = () => (circular ? size - 1 - length() : size - rear)
  function record(line, desc, action, slot, extra = []) {
    const note = `${action} · front = ${front}，rear = ${rear}`
    r.add(
      line,
      desc,
      arrState(arr, {
        note,
        queueFront: front,
        queueRear: rear,
        empty: arr.flatMap((v, i) => (v === null ? [i] : [])),
        highlight: slot == null ? [] : [slot],
      }),
      [
        { k: 'front', v: String(front) },
        { k: 'rear', v: String(rear) },
        { k: '元素个数', v: String(length()) },
        { k: '可写', v: String(writable()) },
        ...extra,
      ],
    )
  }
  record(
    2,
    custom
      ? circular
        ? '循环队列保留一个空槽，最多同时存 7 项，两个指针按模 8 前进。'
        : '顺序队列有 8 个槽，front、rear 只向右移动，不回绕。'
      : circular
        ? '8 个槽保留一个空位，最多存 7 项。输入至少 3 项时，第 3 次入队后先出队一次，再继续读入。'
        : 'front 指向队头，rear 指向下一写入位置。按输入顺序入队后，取出一次队头。',
    '空队列',
  )

  function dequeue() {
    if (!length()) {
      record(9, 'front 与 rear 相等，队空，出队返回 false，指针不移动。', '空队 · 出队失败', null, [
        { k: '返回值', v: 'false' },
      ])
      return
    }
    const slot = front
    const value = arr[slot]
    front = advance(front)
    arr[slot] = null // 画布仅呈现有效元素，底层存储不必擦除
    record(
      10,
      `取走 data[${slot}] 中的 ${value}，front 移到 ${front}。原槽不再计入队列。`,
      `出队 ${value}`,
      slot,
      [{ k: '出队元素', v: String(value) }],
    )
  }

  for (const { name, value } of markOperations(vals, r)) {
    if (name === '出队') {
      dequeue()
      continue
    }
    if (!writable()) {
      const reason = circular
        ? '再前进一格就会与 front 重合，队满'
        : front
          ? 'rear = 8，前端有空位但不能回绕，发生假溢出'
          : 'rear = 8，队满'
      record(4, `入队 ${value} 失败：${reason}，返回 false，指针不动。`, '入队失败', null, [
        { k: '返回值', v: 'false' },
      ])
      continue
    }
    const slot = rear
    arr[slot] = value
    rear = advance(rear)
    const move = circular && rear === 0 ? '按 (7+1) % 8 回绕到 0' : `移到 ${rear}`
    record(5, `将 ${value} 写入 data[${slot}]，rear ${move}。`, `入队 ${value}`, slot, [
      { k: '队尾元素', v: String(value) },
    ])
  }
  if (custom) return r.frames

  if (circular) {
    const full = advance(rear) === front
    record(
      14,
      `(rear + 1) % 8 = ${advance(rear)}，${full ? '等于' : '不等于'} front，队列${full ? '已满' : '未满'}。`,
      full ? '已满' : '未满',
      null,
      [{ k: '判满', v: String(full) }],
    )
  } else {
    record(
      14,
      `前端闲置 ${front} 格，尾部可写 8 − ${rear} = ${writable()} 格。` +
        (writable()
          ? '只有当 rear 到达 8 且前端仍有闲置槽时，才会发生假溢出。'
          : '尾部已无写入位置，前端仍有空格，发生假溢出。'),
      `尾部可写 ${writable()}`,
      null,
      [{ k: '前端闲置', v: String(front) }],
    )
  }
  return r.frames
}

/* ============================ 队列-链表 ============================ */

const linkQueueHeadCode = [
  'void InitQueue(LinkQueue &Q) { Q.front = Q.rear = new LNode{}; }',
  'void EnQueue(LinkQueue &Q, ElemType x) {',
  '    LNode *p = (LNode *)malloc(sizeof(LNode));',
  '    p->data = x; p->next = NULL;',
  '    Q.rear->next = p;         // 挂到队尾之后',
  '    Q.rear = p;               // rear 后移',
  '}',
  '',
  'bool DeQueue(LinkQueue &Q, ElemType &x) {',
  '    if (Q.front == Q.rear) return false;   // 队空',
  '    LNode *p = Q.front->next;',
  '    x = p->data;',
  '    Q.front->next = p->next; if (Q.rear == p) Q.rear = Q.front;',
  '    free(p);',
  '    return true;',
  '}',
]

const linkQueueNoHeadCode = [
  'void InitQueue(LinkQueue &Q) { Q.front = Q.rear = NULL; }',
  'void EnQueue(LinkQueue &Q, ElemType x) {',
  '    LNode *p = (LNode *)malloc(sizeof(LNode));',
  '    p->data = x; p->next = NULL;',
  '    if (Q.front == NULL) {',
  '        Q.front = p; Q.rear = p;   // 第一个元素，两个都要改',
  '    } else {',
  '        Q.rear->next = p;',
  '        Q.rear = p;',
  '    }',
  '}',
  '',
  'bool DeQueue(LinkQueue &Q, ElemType &x) {',
  '    if (Q.front == NULL) return false;',
  '    LNode *p = Q.front;',
  '    x = p->data;',
  '    Q.front = p->next; if (Q.front == NULL) Q.rear = NULL;',
  '    free(p);',
  '    return true;',
  '}',
]

function buildLinkQueue(vals, headNode) {
  const r = recorder()
  const nodes = headNode ? [{ id: 0, val: 'Ø', head: true, next: null }] : []
  let front = headNode ? 0 : null
  let rear = front

  function record(line, desc, note, extra = {}, vars = []) {
    const pointers = []
    if (front !== null)
      pointers.push({ id: front, label: rear === front ? 'front / rear' : 'front', tone: 'pri' })
    if (rear !== null && rear !== front) pointers.push({ id: rear, label: 'rear', tone: 'gold' })
    const address = (id) => (id === null ? 'NULL' : id === 0 ? '头结点' : '#' + id)
    r.add(
      line,
      desc,
      { kind: 'linked', nodes, pointers, note, emptyLabel: 'front = rear = NULL', ...extra },
      [
        { k: 'front', v: address(front) },
        { k: 'rear', v: address(rear) },
        { k: '元素个数', v: String(nodes.length - Number(headNode)) },
        ...vars,
      ],
    )
  }

  record(
    0,
    headNode
      ? '空队列保留一个头结点。front 和 rear 都指向它，头结点不计入队长。'
      : '不带头结点，空队列的两个指针都为空。',
    headNode ? 'front = rear = 头结点' : 'front = rear = NULL',
  )

  let id = 0
  for (const { name, value: v } of markOperations(vals, r)) {
    if (name === '入队') {
      id++
      const oldRear = rear
      if (oldRear === null) front = id
      else nodes.at(-1).next = id
      nodes.push({ id, val: v, head: false, next: null })
      rear = id
      record(
        headNode || oldRear === null ? 5 : 8,
        oldRear === null
          ? `入队 ${v}，front 和 rear 同时指向首个节点 #${id}。`
          : `入队 ${v}，原队尾的 next 接上新节点 #${id}，rear 移到新节点。front 保持不变。`,
        `入队 ${v}`,
        { active: id, newId: id, linkFrom: oldRear, linkTo: id },
        [{ k: '队尾', v: String(v) }],
      )
      continue
    }
    if (nodes.length === Number(headNode)) {
      record(
        headNode ? 9 : 13,
        (headNode ? 'front 和 rear 同指头结点' : 'front 为 NULL') + '，队空，出队返回 false。',
        '空队 · 出队失败',
        {},
        [{ k: '返回值', v: 'false' }],
      )
      continue
    }
    const [removed] = nodes.splice(headNode ? 1 : 0, 1)
    if (headNode) nodes[0].next = removed.next
    else front = removed.next
    const emptied = removed.id === rear
    if (emptied) rear = front
    const move = headNode ? '让头结点的 next 跳过原队头' : '让 front 指向原队头的后继'
    const reset = headNode ? '，rear 退回头结点' : '，front 和 rear 都为空'
    record(
      headNode ? 12 : 16,
      `取走队头 ${removed.val}，${move}${emptied ? reset : '，rear 不变'}。`,
      emptied ? '出队后为空队列' : `出队 ${removed.val}`,
      {},
      [{ k: '出队元素', v: String(removed.val) }],
    )
  }
  return r.frames
}

/* ============================ 双端队列 ============================ */
const dequeCode = [
  'const int MAXSIZE = 8; // 双端队列，保留一格',
  'typedef struct {',
  '    ElemType data[MAXSIZE];',
  '    int front, rear;',
  '} Deque;',
  'Deque D = {{}, 3, 3}; // 初始 front = rear = 3，保留一个空槽',
  '',
  'bool PushFront(Deque &D, ElemType x) {',
  '    if ((D.front - 1 + MAXSIZE) % MAXSIZE == D.rear) return false;',
  '    D.front = (D.front - 1 + MAXSIZE) % MAXSIZE;',
  '    D.data[D.front] = x;',
  '    return true;',
  '}',
  '',
  'bool PushRear(Deque &D, ElemType x) {',
  '    if ((D.rear + 1) % MAXSIZE == D.front) return false;',
  '    D.data[D.rear] = x;',
  '    D.rear = (D.rear + 1) % MAXSIZE;',
  '    return true;',
  '}',
  'int Length(const Deque &D) {',
  '    return (D.rear - D.front + MAXSIZE) % MAXSIZE;',
  '}',
  'bool PopFront(Deque &D, ElemType &x) {',
  '    if (D.front == D.rear) return false; // 队头出队判空',
  '    x = D.data[D.front]; D.front = (D.front + 1) % MAXSIZE;',
  '    return true;',
  '}',
  'bool PopRear(Deque &D, ElemType &x) {',
  '    if (D.front == D.rear) return false; // 队尾出队判空',
  '    D.rear = (D.rear - 1 + MAXSIZE) % MAXSIZE; x = D.data[D.rear];',
  '    return true;',
  '}',
]

function buildDeque(vals, custom) {
  const r = recorder()
  const max = 8
  const arr = new Array(max).fill(null)
  let front = 3
  let rear = 3

  const snap = (extra = {}) =>
    arrState(arr, {
      note: `front = ${front}　　rear = ${rear}`,
      queueFront: front,
      queueRear: rear,
      empty: arr.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0),
      ...extra,
    })

  r.add(
    statementIndex(dequeCode, 'Deque D ='),
    '双端队列保留一个空槽，最多存 7 项。队头入队时 front 左移，队尾入队时 rear 右移，出队时方向相反。',
    snap(),
    [
      { k: 'front', v: String(front) },
      { k: 'rear', v: String(rear) },
    ],
  )

  const vars = (...extra) => [
    { k: 'front', v: String(front) },
    { k: 'rear', v: String(rear) },
    ...extra,
  ]
  for (const { name, value: v } of markOperations(vals, r)) {
    const left = name.startsWith('队头')
    if (name.endsWith('出队')) {
      if (front === rear) {
        r.add(
          statementIndex(dequeCode, 'if (D.front == D.rear) return false; // ' + name),
          name + '失败：front 与 rear 相等，队空，返回 false。',
          snap(),
          vars({ k: '返回值', v: 'false' }),
        )
        continue
      }
      const slot = left ? front : (rear - 1 + max) % max
      const x = arr[slot]
      if (left) front = (front + 1) % max
      else rear = slot
      arr[slot] = null
      r.add(
        statementIndex(dequeCode, left ? 'x = D.data[D.front]' : 'D.rear = (D.rear -'),
        left
          ? `队头出队：先取走 data[${slot}] = ${x}，再让 front 前进到 ${front}。`
          : `队尾出队：先让 rear 回退到 ${rear}，再取走 data[${slot}] = ${x}。`,
        snap({ highlight: [slot], exitSide: left ? 'left' : 'right' }),
        vars({ k: 'x', v: String(x) }),
      )
      continue
    }
    if ((rear + 1) % max === front) {
      r.add(
        statementIndex(dequeCode, left ? 'if ((D.front' : 'if ((D.rear'),
        `${name} ${v} 失败：保留一个空槽，已满 7 项，返回 false。`,
        snap(),
        vars({ k: '返回值', v: 'false' }),
      )
      continue
    }
    if (!left) {
      const slot = rear
      arr[slot] = v
      r.add(
        statementIndex(dequeCode, 'D.data[D.rear]'),
        `PushRear(${v})：将 ${v} 写到 data[${slot}]，rear 暂不移动。`,
        snap({ highlight: [slot] }),
        vars({ k: 'x', v: String(v) }),
      )
      rear = (rear + 1) % max
      r.add(
        statementIndex(dequeCode, 'D.rear = (D.rear +'),
        `PushRear(${v})：rear 从 ${slot} 移到 (${slot} + 1) % 8 = ${rear}，指向下一写入位置。`,
        snap({ highlight: [slot] }),
        vars({ k: 'x', v: String(v) }),
      )
      continue
    }
    front = (front - 1 + max) % max
    r.add(
      statementIndex(dequeCode, 'D.front = (D.front'),
      `PushFront(${v})：front 先按模 8 左移到 ${front}，尚未写入。`,
      snap({ highlight: [front] }),
      vars({ k: 'x', v: String(v) }),
    )
    arr[front] = v
    r.add(
      statementIndex(dequeCode, 'D.data[D.front]'),
      `PushFront(${v})：将 ${v} 放入 data[${front}]，它成为新队头。`,
      snap({ highlight: [front] }),
      vars({ k: 'x', v: String(v) }),
    )
  }
  if (custom) return r.frames
  const contents = Array.from(
    { length: (rear - front + max) % max },
    (_, index) => arr[(front + index) % max],
  )
  r.add(
    statementIndex(dequeCode, 'return (D.rear - D.front'),
    `现在队列里顺序是 ${contents.join(' → ')}：队头进的两个排在最前面。`,
    snap(),
    [
      { k: '元素', v: contents.join(',') },
      { k: '长度', v: String(contents.length) },
    ],
  )

  return r.frames
}

export const stackQueueDemos = {
  'stack-array': {
    code: sqStackCode,
    def: [10, 20, 30, 40],
    input: '10,20,30,40',
    ...sequenceInput(buildSeqStack, 4, 'stack'),
  },
  'stack-link-head': {
    code: linkStackHeadCode,
    def: [10, 20, 30],
    input: '10,20,30',
    ...sequenceInput((vals) => buildLinkStack(vals, true), 4, 'stack', true),
  },
  'stack-link-no-head': {
    code: linkStackNoHeadCode,
    def: [10, 20, 30],
    input: '10,20,30',
    ...sequenceInput((vals) => buildLinkStack(vals, false), 4, 'stack', true),
  },
  'queue-array': {
    code: seqQueueCode,
    def: [10, 20, 30],
    input: '10,20,30',
    ...sequenceInput((vals, custom) => buildArrayQueue(vals, false, custom), 8, 'queue'),
  },
  'queue-link-head': {
    code: linkQueueHeadCode,
    def: [10, 20, 30],
    input: '10,20,30',
    ...sequenceInput((vals) => buildLinkQueue(vals, true), 3, 'queue', true),
  },
  'queue-link-no-head': {
    code: linkQueueNoHeadCode,
    def: [10, 20, 30],
    input: '10,20,30',
    ...sequenceInput((vals) => buildLinkQueue(vals, false), 3, 'queue', true),
  },
  'queue-circular': {
    code: circQueueCode,
    def: [10, 20, 30, 40, 50, 60, 70, 80],
    input: '10,20,30,40,50,60,70,80',
    ...sequenceInput((vals, custom) => buildArrayQueue(vals, true, custom), 8, 'circular'),
  },
  'queue-deque': {
    code: dequeCode,
    def: [10, 20],
    input: '10,20',
    ...sequenceInput(buildDeque, 5, 'deque'),
  },
}
