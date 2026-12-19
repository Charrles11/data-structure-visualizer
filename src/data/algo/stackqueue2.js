/**
 * 栈和队列 · 后 3 个应用
 *   栈-括号匹配 / 栈-表达式计算 / 队列-层次遍历
 */
import { recorder, arrState, mk, buildLevelOrder as makeTree } from './_util'

/* ======================== 栈-括号匹配 ======================== */
const bracketCode = [
  '// 括号匹配：左括号入栈，右括号比对栈顶',
  'bool BracketCheck(char str[], int length) {',
  '    SqStack S; InitStack(S);',
  '    for (int i = 0; i < length; i++) {',
  "        if (str[i] == '(' || str[i] == '[' || str[i] == '{')",
  '            Push(S, str[i]);                  // 左括号进栈',
  '        else {',
  '            if (StackEmpty(S)) return false;  // 右括号多余',
  '            char top; Pop(S, top);',
  '            if (!Match(top, str[i])) return false;  // 类型不匹配',
  '        }',
  '    }',
  '    return StackEmpty(S);                     // 左括号是否多余',
  '}',
]

function buildBracket() {
  const r = recorder()
  const text = '{[()]}()'
  const stack = []
  const push = (v) => stack.push(v)
  const pop = () => stack.pop()

  const snap = (i, extra = {}) =>
    arrState(stack.length ? stack : [null], {
      note: `扫描到第 ${i + 1} 个字符 '${text[i]}'　　栈顶：${stack.length ? stack[stack.length - 1] : '空'}`,
      stackTop: stack.length ? stack.length - 1 : null,
      markers: stack.length ? [mk(stack.length - 1, 'top', 'gold')] : [],
      ...extra,
    })

  r.add(1, '要检查的串是 ' + text + '。规则只有一条：左括号压栈，右括号必须和栈顶配对。', snap(0), [
    { k: '串', v: text },
    { k: '栈', v: '空' },
  ])

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if ('([{'.includes(ch)) {
      push(ch)
      r.add(5, `第 ${i + 1} 个是左括号 '${ch}'，压栈。`, snap(i), [
        { k: 'i', v: String(i + 1) },
        { k: '栈深', v: String(stack.length) },
      ])
    } else {
      const top = pop()
      const ok =
        (top === '(' && ch === ')') || (top === '[' && ch === ']') || (top === '{' && ch === '}')
      r.add(
        ok ? 9 : 9,
        ok
          ? `第 ${i + 1} 个是右括号 '${ch}'，弹出栈顶 '${top}'——正好配对，继续。`
          : `第 ${i + 1} 个是 '${ch}'，栈顶却是 '${top}'，不匹配，直接返回 false。`,
        snap(i),
        [
          { k: '弹出', v: top || '—' },
          { k: '配对', v: ok ? '成功' : '失败' },
        ],
      )
    }
  }

  r.add(
    12,
    `串扫完了，栈${stack.length ? '里还有 ' + stack.join('') + '，说明左括号多余' : '为空，说明左右完全配对'}。最后这一步别忘：只看中间过程不够，栈必须清空才算通过。`,
    snap(text.length - 1),
    [
      { k: '栈', v: stack.length ? stack.join('') : '空' },
      { k: '结论', v: stack.length ? '不匹配' : '匹配' },
    ],
  )

  return r.frames
}

/* ======================== 栈-表达式计算 ======================== */
const exprCode = [
  '// 中缀转后缀再求值：运算符栈 OPND / 操作数栈 OPTR',
  'double Evaluate(char expr[]) {',
  "    InitStack(OPTR); Push(OPTR, '#');",
  '    InitStack(OPND);',
  "    while (expr[i] != '#' || GetTop(OPTR) != '#') {",
  '        if (isdigit(expr[i])) {',
  '            Push(OPND, ReadNumber());      // 数字直接进操作数栈',
  '        } else {',
  '            int cmp = Precede(GetTop(OPTR), expr[i]);',
  '            if (cmp < 0) Push(OPTR, expr[i]);       // 优先级高，入栈',
  '            else if (cmp > 0) {                     // 栈顶优先级高，先算',
  '                Pop(OPTR, theta); Pop(OPND, b); Pop(OPND, a);',
  '                Push(OPND, Operate(a, theta, b));',
  '            } else { Pop(OPTR, theta); }            // 括号配对，弹出',
  '        }',
  '    }',
  '    return GetTop(OPND);',
  '}',
]

function buildExpr() {
  const r = recorder()
  const expr = '3+5*2-4'
  const nums = []
  const ops = []
  const state = (note, extra = {}) =>
    arrState(nums.length ? nums : [null], {
      note,
      stackTop: nums.length ? nums.length - 1 : null,
      markers: nums.length ? [mk(nums.length - 1, 'OPND 栈顶', 'gold')] : [],
      ...extra,
    })

  r.add(
    1,
    `计算 ${expr}。需要两个栈：OPTR 存运算符，OPND 存数字。核心是「优先级高的先算」。`,
    state(`表达式：${expr}　　运算符栈：(空)`),
    [
      { k: '表达式', v: expr },
      { k: 'OPTR', v: '空' },
    ],
  )

  nums.push(3)
  r.add(6, '读入数字 3，直接压进 OPND。', state(`表达式：${expr}　　运算符栈：(空)`), [
    { k: 'OPND', v: '3' },
    { k: 'OPTR', v: '空' },
  ])

  ops.push('+')
  r.add(11, '读入「+」。OPTR 空，没有可比的，先压栈。', state(`表达式：${expr}　　运算符栈：+`), [
    { k: 'OPTR', v: '+' },
  ])

  nums.push(5)
  r.add(6, '读入数字 5，压进 OPND。', state(`表达式：${expr}　　运算符栈：+`), [
    { k: 'OPND', v: '3, 5' },
  ])

  r.add(
    9,
    '读入「*」。栈顶是「+」，* 的优先级更高，所以先不计算，把 * 压栈。',
    state(`表达式：${expr}　　运算符栈：+ *`),
    [
      { k: 'OPTR', v: '+ *' },
      { k: '比较', v: '* > +  → 入栈' },
    ],
  )
  ops.push('*')

  nums.push(2)
  r.add(6, '读入数字 2，压进 OPND。', state(`表达式：${expr}　　运算符栈：+ *`), [
    { k: 'OPND', v: '3, 5, 2' },
  ])

  // 遇到 -
  const b1 = nums.pop()
  const a1 = nums.pop()
  ops.pop()
  nums.push(a1 * b1)
  r.add(
    13,
    `读入「−」。栈顶是 *，优先级更高，先算：5 * 2 = ${a1 * b1}，结果压回 OPND。`,
    state(`表达式：${expr}　　运算符栈：+`),
    [
      { k: '计算', v: `${a1} * ${b1} = ${a1 * b1}` },
      { k: 'OPND', v: `${nums[0]}, ${a1 * b1}` },
    ],
  )

  const b2 = nums.pop()
  const a2 = nums.pop()
  ops.pop()
  nums.push(a2 + b2)
  r.add(
    13,
    `现在栈顶是 +，− 的优先级比它低（同级也算先算），再算：3 + ${b2} = ${a2 + b2}。`,
    state(`表达式：${expr}　　运算符栈：(空)`),
    [
      { k: '计算', v: `${a2} + ${b2} = ${a2 + b2}` },
      { k: 'OPND', v: String(a2 + b2) },
    ],
  )

  ops.push('-')
  r.add(
    11,
    '两个栈都清空了，把「−」压栈。',
    state(`表达式：${expr}　　运算符栈：-`, { stackTop: 0 }),
    [{ k: 'OPTR', v: '-' }],
  )

  nums.push(4)
  r.add(6, '读入数字 4，压进 OPND。', state(`表达式：${expr}　　运算符栈：-`), [
    { k: 'OPND', v: `${nums[0]}, 4` },
  ])

  const b3 = nums.pop()
  const a3 = nums.pop()
  ops.pop()
  nums.push(a3 - b3)
  r.add(
    13,
    `表达式读完，栈里还剩「−」，算最后的 ${a3} − ${b3} = ${a3 - b3}。`,
    state(`表达式：${expr}　　运算符栈：(空)`),
    [{ k: '计算', v: `${a3} - ${b3} = ${a3 - b3}` }],
  )

  r.add(
    17,
    `OPTR 空、OPND 只剩一个数，它就是结果：${expr} = ${a3 - b3}。`,
    state(`结果 = ${a3 - b3}`, {
      arr: [a3 - b3],
      sorted: [0],
    }),
    [{ k: '结果', v: String(a3 - b3) }],
  )

  return r.frames
}

/* ======================== 队列-层次遍历 ======================== */
const levelCode = [
  '// 层次遍历：借助队列，一层一层扩展',
  'void LevelOrder(BiTree T) {',
  '    InitQueue(Q);',
  '    if (T != NULL) EnQueue(Q, T);      // 根入队',
  '    while (!IsEmpty(Q)) {',
  '        DeQueue(Q, p);                  // 出队一个',
  '        visit(p);',
  '        if (p->lchild) EnQueue(Q, p->lchild);',
  '        if (p->rchild) EnQueue(Q, p->rchild);',
  '    }',
  '}',
]

function buildLevelOrder() {
  const { nodes, root } = makeTree([1, 2, 3, 4, 5, 6, 7])
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const visited = []
  const queue = []
  const r2 = recorder()

  const st = (note, extra = {}) => ({
    kind: 'tree',
    nodes: nodes.map((n) => ({ ...n })),
    root,
    visited: visited.slice(),
    path: [],
    active: extra.active ?? null,
    note,
    ...extra,
  })

  r2.add(
    3,
    '把根节点 1 入队。队列是层次遍历的心脏——它保证「先进先出」，也就是按层从左到右。',
    st('队列：[1]'),
    [
      { k: '队列', v: '1' },
      { k: '已访问', v: '0' },
    ],
  )

  queue.push(root)
  while (queue.length) {
    const id = queue.shift()
    const n = byId.get(id)
    visited.push(id)
    r2.add(
      6,
      `出队 ${n.val}，访问它。然后把它的左右孩子依次入队${n.left != null || n.right != null ? '' : '（它是叶子，没有孩子）'}。`,
      st(`出队 ${n.val}　　队列：[${queue.map((q) => byId.get(q).val).join(', ') || '空'}]`, {
        active: id,
      }),
      [
        { k: '当前', v: String(n.val) },
        { k: '已访问', v: String(visited.length) },
      ],
    )

    if (n.left != null) queue.push(n.left)
    if (n.right != null) queue.push(n.right)
    if (n.left != null || n.right != null) {
      r2.add(
        7,
        `孩子入队后队列变成 [${queue.map((q) => byId.get(q).val).join(', ')}]。注意顺序：左孩子先进，所以下一层也是从左往右访问。`,
        st(`队列：[${queue.map((q) => byId.get(q).val).join(', ')}]`, { active: id }),
        [{ k: '队列长度', v: String(queue.length) }],
      )
    }
  }

  r2.add(
    10,
    `队列空，遍历结束。访问顺序 ${visited.map((v) => byId.get(v).val).join(' → ')} 正好是按层从左到右。`,
    st('队列空，全部访问完毕', { active: null }),
    [{ k: '访问序列', v: visited.map((v) => byId.get(v).val).join(',') }],
  )

  return r2.frames
}

export const stackQueueDemos2 = {
  'stack-bracket': {
    code: bracketCode,
    def: [],
    input: '',
    noInput: true,
    build: () => buildBracket(),
  },
  'stack-expression': {
    code: exprCode,
    def: [],
    input: '',
    noInput: true,
    build: () => buildExpr(),
  },
  'queue-level-order': {
    code: levelCode,
    def: [],
    input: '',
    noInput: true,
    build: () => buildLevelOrder(),
  },
}
