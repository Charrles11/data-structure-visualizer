/**
 * 栈和队列 · 后 3 个应用
 *   栈-括号匹配 / 栈-表达式计算 / 队列-层次遍历
 */
import { bracketFields } from './lessonFields'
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

function buildBracket(text) {
  const r = recorder()
  const stack = []
  const push = (v) => stack.push(v)
  const contents = () => ({ k: '栈', v: stack.join('') || '空' })
  const pop = () => stack.pop()

  const snap = (i, action) =>
    arrState(stack.length ? stack : [null], {
      note: action,
      expression: { input: text, pointer: i, brackets: [...stack], action },
      stackTop: stack.length ? stack.length - 1 : null,
      markers: stack.length ? [mk(stack.length - 1, 'top', 'gold')] : [],
    })

  r.add(
    2,
    '要检查的串是 ' + text + '。规则只有一条：左括号压栈，右括号必须和栈顶配对。',
    snap(0, '初始化 · 空栈'),
    [
      { k: '串', v: text },
      { k: '栈', v: '空' },
    ],
  )

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if ('([{'.includes(ch)) {
      push(ch)
      r.add(
        5,
        `代码下标 i = ${i}（第 ${i + 1} 个）是左括号 '${ch}'，压栈。`,
        snap(i, `压栈 · ${ch}`),
        [
          contents(),
          { k: 'i（下标）', v: String(i) },
          { k: '字符序号', v: String(i + 1) },
          { k: '栈深', v: String(stack.length) },
        ],
      )
    } else {
      if (!stack.length) {
        r.add(
          7,
          `下标 i = ${i} 遇到右括号 '${ch}'，栈为空，无法配对，立即返回 false。`,
          snap(i, '右括号多余 · 不匹配'),
          [
            { k: 'i（下标）', v: String(i) },
            { k: '当前字符', v: ch },
            { k: '栈', v: '空' },
            { k: '结论', v: '不匹配' },
          ],
        )
        return r.frames
      }
      const top = pop()
      const ok =
        (top === '(' && ch === ')') || (top === '[' && ch === ']') || (top === '{' && ch === '}')
      r.add(
        9,
        ok
          ? `代码下标 i = ${i}（第 ${i + 1} 个）是右括号 '${ch}'，弹出栈顶 '${top}'——正好配对，继续。`
          : `代码下标 i = ${i}（第 ${i + 1} 个）是 '${ch}'，栈顶却是 '${top}'，不匹配，直接返回 false。`,
        snap(i, `弹出 ${top} · 与 ${ch} ${ok ? '配对' : '不匹配'}`),
        [
          { k: 'i（下标）', v: String(i) },
          { k: '字符序号', v: String(i + 1) },
          { k: '弹出', v: top || '—' },
          { k: '配对', v: ok ? '成功' : '失败' },
          contents(),
          { k: '栈深', v: String(stack.length) },
          ...(!ok ? [{ k: '结论', v: '不匹配' }] : []),
        ],
      )
      if (!ok) return r.frames
    }
  }

  r.add(
    12,
    `串扫完了，栈${stack.length ? '里还有 ' + stack.join('') + '，说明左括号多余' : '为空，说明左右完全配对'}。最后这一步别忘：只看中间过程不够，栈必须清空才算通过。`,
    snap(text.length, stack.length ? '扫描结束 · 不匹配' : '扫描结束 · 栈空，匹配'),
    [
      { k: 'i（下标）', v: String(text.length) },
      { k: '栈', v: stack.length ? stack.join('') : '空' },
      { k: '结论', v: stack.length ? '不匹配' : '匹配' },
    ],
  )

  return r.frames
}

/* ======================== 栈-表达式计算 ======================== */
const exprCode = [
  '// 中缀直接求值：运算符栈 OPTR（栈底哨兵 #）/ 操作数栈 OPND',
  'double Evaluate(char expr[]) {',
  "    InitStack(OPTR); Push(OPTR, '#');",
  '    InitStack(OPND); int i = 0;      // 输入指针从 0 开始',
  "    while (expr[i] != '#' || GetTop(OPTR) != '#') {",
  '        if (isdigit(expr[i])) {',
  '            Push(OPND, ReadNumber(expr, &i)); // 读取数字并按引用推进 i',
  '        } else {',
  '            int cmp = Precede(GetTop(OPTR), expr[i]);',
  '            if (cmp < 0) { Push(OPTR, expr[i]); i++; }  // 入栈后 i 推进',
  '            else if (cmp > 0) {                     // 栈顶优先级高，先算',
  '                Pop(OPTR, theta); Pop(OPND, b); Pop(OPND, a);',
  '                Push(OPND, Operate(a, theta, b));  // 归约时 i 不动',
  '            } else { Pop(OPTR, theta); i++; }      // 括号配对后 i 推进',
  '        }',
  '    }',
  '    return GetTop(OPND);',
  '}',
]

function buildExpr() {
  const r = recorder()
  const expr = '3+5*2-4'
  const nums = [] // OPND 操作数栈
  const ops = ['#'] // OPTR 运算符栈，栈底先压哨兵 #
  const precedence = { '#': 0, '+': 1, '-': 1, '*': 2, '/': 2, '(': 0 }
  // 教材 Precede：只有「栈顶 ( 遇 )」或「# 遇 #」才是 =（配对/结束弹栈）；
  // 其余同级（+ 遇 -）按栈顶优先先归约，不能当括号配对直接弹掉。
  const precede = (a, b) => {
    if (a === '(' && b === ')') return '='
    if (a === '#' && b === '#') return '='
    return precedence[a] >= precedence[b] ? '>' : '<'
  }

  // p 是输入指针（0 基下标），读到末尾时 expr[p] 为结束哨兵 '#'
  const state = (p, note, extra = {}) =>
    arrState(nums.length ? nums : [null], {
      expression: {
        input: expr + '#',
        pointer: p,
        operators: ops.slice(),
        operands: nums.slice(),
        action: extra.stackAction ?? note,
      },
      note: `输入指针 i = ${p}，当前 '${expr[p] ?? '#'}'　　OPTR：${ops.join(' ') || '(空)'}　　OPND：${nums.join(' ') || '(空)'}\n${note}`,
      stackTop: nums.length ? nums.length - 1 : null,
      markers: nums.length ? [mk(nums.length - 1, 'OPND 栈顶', 'gold')] : [],
      ...extra,
    })
  const vars = (p) => [
    { k: 'i（下标）', v: String(p) },
    { k: '当前字符', v: expr[p] ?? '#' },
    { k: 'OPTR', v: ops.join(' ') },
    { k: 'OPND', v: nums.join(' ') },
  ]

  r.add(
    1,
    `计算 ${expr}。两个栈：OPTR 先压哨兵 #，OPND 存数字。输入指针 i 从 0 开始。规则是「右边优先级更高就入栈，否则拿栈顶先算」。数字由 ReadNumber(expr, &i) 读取并按引用把 i 推进到下一字符；运算符入栈后 i 推进，归约时 i 不动，继续拿同一字符和新栈顶比。输入末尾补一个 #。`,
    state(0, '初始化：OPTR 压入哨兵 #，i = 0，输入指针指向第一个字符。', {
      stackAction: '初始化 · # 为栈底哨兵',
    }),
    [
      { k: '表达式', v: expr + '#' },
      { k: 'OPTR', v: '#' },
      { k: 'i（下标）', v: '0' },
    ],
  )

  let p = 0
  let guard = 0
  while (guard++ < 40) {
    const ch = expr[p] ?? '#'
    if (ch === '#' && ops.length === 1 && ops[0] === '#') break

    if (/\d/.test(ch)) {
      nums.push(Number(ch))
      r.add(
        6,
        `i = ${p}，读到数字 '${ch}'，直接压进 OPND。`,
        state(p, `数字 '${ch}' 入 OPND。`),
        vars(p),
      )
      p += 1
      continue
    }

    const top = ops[ops.length - 1]
    const cmp = precede(top, ch)
    if (cmp === '<') {
      // 右边优先级更高 → 入栈（对应代码第 9 行 Push(OPTR)）
      ops.push(ch)
      r.add(
        9,
        `i = ${p}，读到「${ch}」。OPTR 栈顶 '${top}'，${ch} 优先级更高，压栈。`,
        state(p, `Precede('${top}', '${ch}') = '<'，${ch} 入 OPTR。`, {
          stackAction: `${ch} 入 OPTR`,
        }),
        [...vars(p), { k: '比较', v: `${top} < ${ch}` }],
      )
      p += 1
    } else if (cmp === '>') {
      // 栈顶优先级高 → 先归约（对应代码第 11 行 Pop 三连 + 第 12 行 Operate 压回）
      const theta = ops.pop()
      const b = nums.pop()
      const a = nums.pop()
      const val = theta === '+' ? a + b : theta === '-' ? a - b : theta === '*' ? a * b : a / b
      r.add(
        11,
        `i = ${p}，读到「${ch}」。OPTR 栈顶 '${theta}' 优先级更高，弹出 '${theta}' 与操作数 ${a}、${b}。`,
        state(p, `Precede('${theta}', '${ch}') = '>'，先算栈顶。`, {
          stackAction: `弹出 ${a} ${theta} ${b}`,
        }),
        [...vars(p), { k: '弹出', v: `${a} ${theta} ${b}` }],
      )
      nums.push(val)
      r.add(
        12,
        `算 ${a} ${theta} ${b} = ${val}，结果压回 OPND；指针 i 不动，继续拿「${ch}」和新的栈顶比。`,
        state(p, `${a} ${theta} ${b} = ${val} 入 OPND。`),
        [
          ...vars(p),
          { k: '计算', v: `${a} ${theta} ${b} = ${val}` },
          { k: '归约', v: `${a}${theta}${b} 在此进入归约` },
        ],
      )
    } else {
      // 同级/括号配对 → 弹栈（对应代码第 13 行）
      const theta = ops.pop()
      r.add(
        13,
        `OPTR 栈顶 '${top}' 与「${ch}」同优先级或括号配对，弹出 '${theta}'，i 不动。`,
        state(p, `Precede = '='，弹栈。`),
        vars(p),
      )
    }
  }

  const result = nums[0]
  r.add(
    16,
    `OPTR 只剩哨兵 #、OPND 只剩一个数，它就是结果：${expr} = ${result}。`,
    state(p, `扫描结束，返回 OPND 栈顶。`, {
      stackAction: `返回栈顶 · 结果 ${result}`,
      arr: [result],
      sorted: [0],
    }),
    [
      { k: '结果', v: String(result) },
      { k: 'i（下标）', v: String(p) },
    ],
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
    ...bracketFields(buildBracket),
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
