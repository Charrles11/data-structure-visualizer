/**
 * 栈和队列 · 后 3 个应用
 *   栈-括号匹配 / 栈-表达式计算 / 队列-层次遍历
 */
import { fullTree, treeLesson } from './treeInput'
import { bracketFields, fields } from './lessonFields'
import { recorder, arrState, mk } from './_util'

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

function parseExpression([source]) {
  const expr = source.replace(/\s/g, '')
  const fail = (error) => ({ index: 0, error })
  if (!expr || expr.length > 11) return fail('请输入 1–11 个字符，空白不计。')
  let operand = true,
    depth = 0
  for (const [i, ch] of [...expr].entries()) {
    if (operand && /[0-9]/.test(ch)) operand = false
    else if (operand && ch === '(') depth++
    else if (!operand && '+-*/'.includes(ch)) operand = true
    else if (!operand && ch === ')' && depth) depth--
    else return fail('第 ' + (i + 1) + ' 个字符有误，请使用单个数字、四则运算和配对的英文括号。')
  }
  if (depth || operand) return fail('请补齐操作数或右括号。')
  try {
    return { args: [buildExpr(expr)] }
  } catch (e) {
    if (e instanceof RangeError) return fail(e.message)
    throw e
  }
}
function buildExpr(expr) {
  const r = recorder(36)
  const nums = [] // OPND 操作数栈
  const ops = ['#'] // OPTR 运算符栈，栈底先压哨兵 #
  const precedence = { '#': 0, '+': 1, '-': 1, '*': 2, '/': 2, '(': 0 }
  // 教材 Precede：只有「栈顶 ( 遇 )」或「# 遇 #」才是 =（配对/结束弹栈）；
  // 其余同级（+ 遇 -）按栈顶优先先归约，不能当括号配对直接弹掉。
  const precede = (a, b) => {
    if (a === '(' && b === ')') return '='
    if (a === '#' && b === '#') return '='
    if (b === '(') return '<'
    if (b === ')') return '>'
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
  while (true) {
    if (++guard > 32) throw new RangeError('表达式步骤过多。')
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
        `i = ${p}，读到「${ch}」。OPTR 栈顶 '${top}'，${ch === '(' ? '左括号单独入栈' : ch + ' 优先级更高，压栈'}。`,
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
      if (theta === '/' && b === 0) throw new RangeError('除数为零，请修改表达式。')
      const val = theta === '+' ? a + b : theta === '-' ? a - b : theta === '*' ? a * b : a / b
      r.add(
        11,
        `i = ${p}，读到「${ch}」。OPTR 栈顶 '${theta}' 需要先归约，弹出 '${theta}' 与操作数 ${a}、${b}。`,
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
      ops.pop()
      p++
      r.add(
        13,
        `左右括号配对，弹出左括号，跳过右括号，i 从 ${p - 1} 推进到 ${p}。`,
        state(p, '括号配对 · i 前进'),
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

function buildLevelOrder({ nodes, root }) {
  const r = recorder(),
    byId = new Map(nodes.map((n) => [n.id, n]))
  const queue = [root],
    visited = []
  function step(line, desc, active = null, visitId = null) {
    const seq = visited.join(' → ') || '尚未访问'
    r.add(
      line,
      desc,
      {
        kind: 'tree',
        nodes,
        root,
        visited,
        queue,
        path: [],
        active,
        visitId,
        traversal: 'level',
        level: byId.get(active)?.level,
        note: '层序 · ' + seq,
      },
      [
        { k: '队列', v: queue.join(',') || '空' },
        { k: '当前', v: String(active ?? '—') },
        { k: '访问序列', v: visited.join(',') || '—' },
      ],
    )
  }
  step(3, '把根节点 ' + root + ' 入队。', root)
  while (queue.length) {
    const id = queue.shift()
    step(5, '队首 ' + id + ' 出队，下一步访问它。', id)
    visited.push(id)
    step(6, '访问 ' + id + '，按先左后右的次序检查孩子。', id, id)
    for (const side of ['left', 'right']) {
      const child = byId.get(id)[side]
      if (child == null) continue
      queue.push(child)
      step(
        side === 'left' ? 7 : 8,
        id +
          ' 的' +
          (side === 'left' ? '左' : '右') +
          '孩子 ' +
          child +
          ' 入队，队首为 ' +
          queue[0] +
          '。',
        child,
      )
    }
  }
  step(4, '队列空，遍历结束。访问顺序 ' + visited.join(' → ') + '。')
  return r.frames
}

export const stackQueueDemos2 = {
  'stack-bracket': {
    code: bracketCode,
    ...bracketFields(buildBracket),
  },
  'stack-expression': {
    code: exprCode,
    ...fields(
      [{ label: '表达式', initial: '3+5*2-4', hint: '单个数字、+-*/ 和英文括号，最多 11 字符' }],
      parseExpression,
      (frames) => frames,
    ),
  },
  'queue-level-order': {
    code: levelCode,
    ...treeLesson(fullTree, buildLevelOrder),
  },
}
