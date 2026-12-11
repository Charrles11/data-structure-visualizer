/**
 * 栈和队列 · 前 8 个基础操作
 *   栈-顺序表 / 栈-链表-带头 / 栈-链表-不带头 /
 *   队列-顺序表 / 队列-链表-带头 / 队列-链表-不带头 /
 *   队列-顺序表-循环队列 / 队列-双端队列
 */
import { withIntegerInput, recorder, arrState, mk } from './_util'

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

  const snap = (extra = {}) =>
    arrState(arr, {
      note: `top = ${top}　　MAXSIZE = ${max}`,
      stackTop: top >= 0 ? top : null,
      empty: arr.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0),
      ...extra,
    })

  r.add(3, '空栈：top = −1，没有元素。top 永远指向栈顶元素的下标，不是栈顶的下一个位置。', snap(), [
    { k: 'top', v: '-1' },
    { k: '判空', v: 'top == -1' },
  ])

  vals.forEach((v, i) => {
    top += 1
    arr[top] = v
    r.add(8, `Push(${v})：先 top++ 变成 ${top}，再写 data[${top}] = ${v}。顺序反了会把旧的栈顶覆盖。`, snap({
      highlight: [top],
      markers: [mk(top, 'top', 'gold')],
    }), [{ k: 'top', v: String(top) }, { k: '栈顶', v: String(v) }])
  })

  r.add(7, `继续压栈会把 top 推到 MAXSIZE−1 = ${max - 1}，此时 top == MAXSIZE−1 判定栈满，再 Push 直接返回 false。`, snap({
    markers: [mk(top, 'top', 'gold')],
  }), [{ k: 'top', v: String(top) }, { k: '栈满', v: '否' }])

  // 出栈一次
  const popped = arr[top]
  arr[top] = null
  r.add(14, `Pop()：先取出 data[${top}] = ${popped}，再 top-- 变成 ${top - 1}。`, snap({
    highlight: [top],
    markers: [mk(top, 'top', 'gold')],
  }), [{ k: 'x', v: String(popped) }, { k: 'top', v: String(top - 1) }])
  top -= 1

  r.add(13, `出栈后 top = ${top}，原来 ${popped} 位置上还留着数据，但它已经不在栈里了——栈只看 top，不看那里有什么。`, snap({
    markers: [mk(Math.max(top, 0), 'top', 'gold')],
  }), [{ k: 'top', v: String(top) }, { k: '元素个数', v: String(top + 1) }])

  return r.frames
}

/* ============================ 栈-链表 ============================ */
const linkStackHeadCode = [
  '// 带头结点：头插即压栈，头删即出栈',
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
  '// 不带头结点：S 本身就是栈顶指针',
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

  r.add(2, headNode
    ? '带头结点的链栈：S 指向头结点，真正的栈顶是 S->next。空栈时 S->next == NULL。'
    : '不带头结点的链栈：S 直接指向栈顶元素，空栈时 S == NULL。少一个结点，但出栈到空时要记得把 S 置空。', {
    kind: 'linked',
    nodes: nodes.slice(),
    pointers: topPtr(),
    note: headNode ? 'S->next == NULL，栈空' : 'S == NULL，栈空',
  }, [{ k: '栈空', v: '是' }])

  vals.forEach((v, i) => {
    const id = nextId++
    if (headNode) {
      const n = { id, val: v, head: false, next: nodes[0].next }
      nodes.push(n)
      const oldHeadNext = nodes[0].next
      nodes[0].next = id
      r.add(5, `Push(${v})：新节点 next 接住原来的栈顶${oldHeadNext ? '' : '（NULL）'}，再让头结点指向它。头插法，O(1)。`, {
        kind: 'linked',
        nodes: nodes.slice(),
        pointers: topPtr(),
        active: id,
        newId: id,
        linkFrom: 0,
        linkTo: id,
        note: 'S->next = p',
      }, [{ k: '栈顶', v: String(v) }, { k: '元素个数', v: String(i + 1) }])
    } else {
      const prevTop = nodes.length ? nodes[0].id : null
      const n = { id, val: v, head: false, next: prevTop }
      nodes.unshift(n)
      r.add(5, `Push(${v})：新节点 next 指向原栈顶${prevTop === null ? '（NULL）' : ''}，然后把 S 移到新节点。`, {
        kind: 'linked',
        nodes: nodes.slice(),
        pointers: topPtr(),
        active: id,
        newId: id,
        linkFrom: id,
        linkTo: prevTop,
        note: 'p->next = S; S = p',
      }, [{ k: 'S', v: String(v) }, { k: '元素个数', v: String(i + 1) }])
    }
  })

  // 出栈
  if (nodes.length) {
    const topNode = headNode ? nodes.find((n) => n.id === nodes[0].next) : nodes[0]
    const after = nodes.filter((n) => n.id !== topNode.id).map((n) => ({ ...n }))
    if (headNode) {
      const h = after.find((n) => n.id === 0)
      if (h) h.next = topNode.next ?? null
    }
    if (!headNode) after.forEach((n, i) => { if (i === 0) n.head = false })

    r.add(13, `Pop()：取走栈顶 ${topNode.val}，让 ${headNode ? '头结点' : 'S'} 跳到它的后继。`, {
      kind: 'linked',
      nodes: after,
      pointers: headNode ? [{ id: 0, label: 'S', tone: 'pri' }] : after.length ? [{ id: after[0].id, label: 'S（栈顶）', tone: 'pri' }] : [],
      note: `x = ${topNode.val}`,
    }, [{ k: 'x', v: String(topNode.val) }, { k: '元素个数', v: String(after.length - (headNode ? 1 : 0)) }])
  }

  return r.frames
}

/* ============================ 队列-顺序表 ============================ */
const seqQueueCode = [
  '#define MAXSIZE 8',
  'typedef struct {',
  '    ElemType data[MAXSIZE];',
  '    int front, rear;         // front 队头，rear 队尾的下一位',
  '} SqQueue;',
  '',
  'bool EnQueue(SqQueue &Q, ElemType x) {',
  '    if (Q.rear == MAXSIZE) return false;      // 判满',
  '    Q.data[Q.rear++] = x;',
  '    return true;',
  '}',
  '',
  'bool DeQueue(SqQueue &Q, ElemType &x) {',
  '    if (Q.front == Q.rear) return false;      // 判空',
  '    x = Q.data[Q.front++];',
  '    return true;',
  '}',
]

function buildSeqQueue(vals) {
  const r = recorder()
  const max = 8
  const arr = new Array(max).fill(null)
  let front = 0
  let rear = 0

  const snap = (extra = {}) =>
    arrState(arr, {
      note: `front = ${front}　　rear = ${rear}`,
      queueFront: front,
      queueRear: Math.min(rear, max - 1),
      empty: arr.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0),
      ...extra,
    })

  r.add(4, '空队列：front == rear == 0。注意 rear 指的是「队尾元素的下一位」，不是队尾本身。', snap(), [
    { k: 'front', v: '0' },
    { k: 'rear', v: '0' },
  ])

  vals.forEach((v) => {
    arr[rear] = v
    r.add(8, `EnQueue(${v})：放进 data[${rear}]，然后 rear++ 变成 ${rear + 1}。`, snap({ highlight: [rear] }), [
      { k: 'rear', v: String(rear + 1) },
      { k: '队尾元素', v: String(v) },
    ])
    rear += 1
  })

  arr[front] = null
  r.add(14, `DeQueue()：取走 data[${front}] = ${vals[0]}，front++ 变成 ${front + 1}。队头位置空出来但没人回收。`, snap({ highlight: [front] }), [
    { k: 'front', v: String(front + 1) },
    { k: '出队元素', v: String(vals[0]) },
  ])
  front += 1

  r.add(7, `问题来了：rear 一路往后走，到 MAXSIZE 就判满，可前面明明还有空位。这叫「假溢出」——正是循环队列要解决的。`, snap(), [
    { k: 'front', v: String(front) },
    { k: 'rear', v: String(rear) },
    { k: '可用空间', v: String(front) },
  ])

  return r.frames
}

/* ============================ 循环队列 ============================ */
const circQueueCode = [
  '#define MAXSIZE 8',
  'typedef struct {',
  '    ElemType data[MAXSIZE];',
  '    int front, rear;',
  '} SqQueue;',
  '',
  'bool EnQueue(SqQueue &Q, ElemType x) {',
  '    if ((Q.rear + 1) % MAXSIZE == Q.front) return false;  // 判满',
  '    Q.data[Q.rear] = x;',
  '    Q.rear = (Q.rear + 1) % MAXSIZE;                      // 取模绕回',
  '    return true;',
  '}',
  '',
  'bool DeQueue(SqQueue &Q, ElemType &x) {',
  '    if (Q.front == Q.rear) return false;                  // 判空',
  '    x = Q.data[Q.front];',
  '    Q.front = (Q.front + 1) % MAXSIZE;',
  '    return true;',
  '}',
]

function buildCircQueue(vals) {
  const r = recorder()
  const max = 8
  const arr = new Array(max).fill(null)
  let front = 0
  let rear = 0

  const snap = (extra = {}) =>
    arrState(arr, {
      note: `front = ${front}　　rear = ${rear}　　(rear+1)%${max} ${(rear + 1) % max === front ? '==' : '!='} front`,
      queueFront: front,
      queueRear: rear,
      empty: arr.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0),
      ...extra,
    })

  r.add(4, '循环队列把数组看成首尾相接的环。判空还是 front == rear，但判满改成 (rear+1)%MAXSIZE == front，代价是牺牲一个单元。', snap(), [
    { k: 'front', v: '0' },
    { k: 'rear', v: '0' },
    { k: '判满', v: '(rear+1)%8 == front' },
  ])

  const seq = [...vals, ...vals.slice(0, 3)]
  seq.forEach((v, i) => {
    const wrap = rear === max - 1
    arr[rear] = v
    r.add(9, wrap
      ? `EnQueue(${v})：rear 已经在 ${max - 1}，取模后绕回 0。这就是「循环」的全部含义。`
      : `EnQueue(${v})：放进 data[${rear}]，rear = (${rear}+1) % ${max} = ${(rear + 1) % max}。`, snap({ highlight: [rear] }), [
      { k: 'rear', v: String((rear + 1) % max) },
      { k: '元素个数', v: String((rear - front + max) % max + 1) },
    ])
    rear = (rear + 1) % max

    if (i === 2) {
      arr[front] = null
      r.add(16, `DeQueue()：取走 data[${front}]，front 也取模后移。前面腾出的位置，后面还能绕回来用。`, snap({ highlight: [front] }), [
        { k: 'front', v: String((front + 1) % max) },
        { k: '元素个数', v: String((rear - ((front + 1) % max) + max) % max) },
      ])
      front = (front + 1) % max
    }
  })

  r.add(8, '判满公式的代价：永远空着一个格子，因为如果存满，rear 会和 front 相等，就分不清是空是满了。', snap(), [
    { k: 'front', v: String(front) },
    { k: 'rear', v: String(rear) },
    { k: '实际容量', v: String(max - 1) },
  ])

  return r.frames
}

/* ============================ 队列-链表 ============================ */
const linkQueueHeadCode = [
  '// 带头结点：front 指向头结点，rear 指向队尾',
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
  '    Q.front->next = p->next;  // 头结点跳过 p',
  '    if (Q.rear == p) Q.rear = Q.front;  // 只剩一个元素时',
  '    free(p);',
  '    return true;',
  '}',
]

const linkQueueNoHeadCode = [
  '// 不带头结点：空队列时 front == rear == NULL',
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
  '    Q.front = p->next;',
  '    if (Q.front == NULL) Q.rear = NULL;',
  '    free(p);',
  '    return true;',
  '}',
]

function buildLinkQueue(vals, headNode) {
  const r = recorder()
  const nodes = []

  r.add(2, headNode
    ? '带头结点的链队列：front 指向头结点，rear 指向队尾元素。空队列时 front == rear，都指着头结点。'
    : '不带头结点的链队列：空队列时 front == rear == NULL。入队第一个元素要同时改两个指针，这是它最容易出错的地方。', {
    kind: 'linked',
    nodes: [],
    pointers: [],
    note: headNode ? 'front == rear == 头结点' : 'front == rear == NULL',
  }, [{ k: '队空', v: '是' }])

  let frontId = headNode ? 0 : null
  let rearId = headNode ? 0 : null
  if (headNode) nodes.push({ id: 0, val: 'Ø', head: true, next: null })

  const ptrs = () => {
    const out = []
    if (frontId !== null) out.push({ id: frontId, label: rearId === frontId ? 'front / rear' : 'front', tone: 'pri' })
    if (rearId !== null && rearId !== frontId) out.push({ id: rearId, label: 'rear', tone: 'gold' })
    return out
  }

  vals.forEach((v, i) => {
    const id = i + 1
    const n = { id, val: v, head: false, next: null }
    nodes.push(n)
    if (rearId !== null) nodes.find((x) => x.id === rearId).next = id
    const first = i === 0 && !headNode
    if (first) frontId = id
    r.add(headNode ? 5 : first ? 6 : 9, headNode
      ? `EnQueue(${v})：新节点挂在 rear 后面，然后 rear 后移。front 一直不动，它只负责出队。`
      : first
        ? `EnQueue(${v})：队列本来是空的，front 和 rear 必须同时指向这一个节点，只改一个就错了。`
        : `EnQueue(${v})：挂到 rear 后面，rear 后移。`, {
      kind: 'linked',
      nodes: nodes.slice(),
      pointers: ptrs(),
      active: id,
      newId: id,
      linkFrom: rearId,
      linkTo: id,
      note: `入队 ${v}`,
    }, [{ k: '队尾', v: String(v) }, { k: '元素个数', v: String(i + 1) }])
    rearId = id
  })

  // 出队
  const outId = headNode ? nodes[1].id : frontId
  const outNode = nodes.find((n) => n.id === outId)
  const remain = nodes.filter((n) => n.id !== outId).map((n) => ({ ...n }))
  if (headNode) {
    const h = remain.find((n) => n.id === 0)
    if (h) h.next = outNode.next
  }
  frontId = headNode ? 0 : remain[0]?.id ?? null
  if (rearId === outId) rearId = frontId

  r.add(headNode ? 14 : 16, `DeQueue()：取走队头 ${outNode.val}，让 front 跳过它。${headNode ? '注意如果它是唯一元素，rear 要退回 front，否则 rear 就成了野指针。' : ''}`, {
    kind: 'linked',
    nodes: remain,
    pointers: frontId !== null ? [{ id: frontId, label: frontId === rearId ? 'front / rear' : 'front', tone: 'pri' }].concat(rearId !== frontId ? [{ id: rearId, label: 'rear', tone: 'gold' }] : []) : [],
    note: `出队 ${outNode.val}`,
  }, [{ k: '出队元素', v: String(outNode.val) }])

  return r.frames
}

/* ============================ 双端队列 ============================ */
const dequeCode = [
  '// 双端队列：两端都能进能出',
  'typedef struct {',
  '    ElemType data[MAXSIZE];',
  '    int front, rear;',
  '} Deque;',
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
]

function buildDeque(vals) {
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

  r.add(5, '双端队列 front 和 rear 都能动：从队头进 front 左移，从队尾进 rear 右移。它既能当栈用，也能当队列用。', snap(), [
    { k: 'front', v: String(front) },
    { k: 'rear', v: String(rear) },
  ])

  vals.forEach((v) => {
    const slot = rear
    arr[slot] = v
    rear = (rear + 1) % max
    r.add(13, `PushRear(${v})：放到 data[${slot}]，rear 右移。和普通队列一样。`, snap({ highlight: [slot] }), [
      { k: 'rear', v: String(rear) },
    ])
  })

  // 队头进 2 个
  ;[5, 1].forEach((v) => {
    front = (front - 1 + max) % max
    arr[front] = v
    r.add(7, `PushFront(${v})：front 先左移再存。注意下标减到负数要加 MAXSIZE 再取模，否则越界。`, snap({ highlight: [front] }), [
      { k: 'front', v: String(front) },
    ])
  })

  const contents = Array.from({ length: (rear - front + max) % max }, (_, index) => arr[(front + index) % max])
  r.add(5, `现在队列里顺序是 ${contents.join(' → ')}：队头进的两个排在最前面。`, snap(), [
    { k: '元素', v: contents.join(',') },
    { k: '长度', v: String(contents.length) },
  ])

  return r.frames
}

export const stackQueueDemos = {
  'stack-array': {
    code: sqStackCode,
    def: [10, 20, 30, 40],
    input: '10,20,30,40',
    ...withIntegerInput(buildSeqStack, 4),
  },
  'stack-link-head': {
    code: linkStackHeadCode,
    def: [10, 20, 30],
    input: '10,20,30',
    ...withIntegerInput((vals) => buildLinkStack(vals, true), 4),
  },
  'stack-link-no-head': {
    code: linkStackNoHeadCode,
    def: [10, 20, 30],
    input: '10,20,30',
    ...withIntegerInput((vals) => buildLinkStack(vals, false), 4),
  },
  'queue-array': {
    code: seqQueueCode,
    def: [10, 20, 30],
    input: '10,20,30',
    ...withIntegerInput(buildSeqQueue, 3),
  },
  'queue-link-head': {
    code: linkQueueHeadCode,
    def: [10, 20, 30],
    input: '10,20,30',
    ...withIntegerInput((vals) => buildLinkQueue(vals, true), 3),
  },
  'queue-link-no-head': {
    code: linkQueueNoHeadCode,
    def: [10, 20, 30],
    input: '10,20,30',
    ...withIntegerInput((vals) => buildLinkQueue(vals, false), 3),
  },
  'queue-circular': {
    code: circQueueCode,
    def: [10, 20, 30, 40, 50],
    input: '10,20,30,40,50',
    ...withIntegerInput(buildCircQueue, 5),
  },
  'queue-deque': {
    code: dequeCode,
    def: [10, 20],
    input: '10,20',
    ...withIntegerInput(buildDeque, 5),
  },
}
