/**
 * 第三批教学修复 · 栈应用组（Issue #24 / 17 括号匹配、18 表达式求值）
 *
 * 17 原失败：首字符变量写成 i=1，与代码下标 i=0 矛盾。
 * 18 原失败：读入 + 高亮 Pop 行、缺 # 哨兵、无输入指针、同级 + 遇 - 被误当括号弹栈导致结果算成 3。
 * 本脚本核对：下标/序号、入栈出栈配对与栈空、# 哨兵、5×2 归约、结果 9、代码高亮行。
 */
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
})
const { buildSteps: build } = await vite.ssrLoadModule('/src/data/algo/index.js')
let passed = 0

// ---- 17 括号匹配 ----
const bracket = build('stack-bracket').frames
const firstPush = bracket[1]
const iVar = firstPush.vars.find((v) => v.k === 'i（下标）')
const noVar = firstPush.vars.find((v) => v.k === '字符序号')
assert.equal(iVar?.v, '0', '17 首字符代码下标应为 0')
assert.equal(noVar?.v, '1', '17 首字符序号应为第 1 个')
const pops = bracket.filter((f) => f.vars?.some((v) => v.k === '弹出'))
assert.equal(pops.length, 4, '17 应有 4 次出栈配对')
for (const f of pops) {
  assert.equal(f.vars.find((v) => v.k === '配对').v, '成功')
  assert.equal(f.line + 1, 10, '17 出栈帧高亮 Pop/Match 行')
}
const bracketEnd = bracket.at(-1).vars
assert.equal(bracketEnd.find((v) => v.k === '栈').v, '空', '17 结束时栈应为空')
assert.equal(bracketEnd.find((v) => v.k === '结论').v, '匹配')
passed += 1
console.log('ok - 17 括号匹配下标/序号分离、4 次配对、栈空判定')

// ---- 18 表达式求值 ----
const expr = build('stack-expression').frames
assert.equal(expr[0].vars.find((v) => v.k === 'OPTR').v, '#', '18 OPTR 栈底应有哨兵 #')
assert.match(expr[0].desc, /输入末尾补一个 #/, '18 首帧应说明末尾哨兵 #')
// B 复核第 1 条：首帧必须显式给出 i 初始化与数字消费/入栈推进/归约不动的规则
assert.match(expr[0].desc, /i 从 0 开始/, '18 首帧应说明 i 从 0 开始')
assert.match(
  expr[0].desc,
  /ReadNumber\(expr, &i\)/,
  '18 首帧应说明数字由 ReadNumber(expr, &i) 按引用消费并推进 i',
)
assert.match(expr[0].desc, /入栈后 i 推进/, '18 首帧应说明入栈后推进 i')
// B 第二轮复验：教学代码数字分支必须按引用更新 i，无参 ReadNumber() 无法推进调用者的 i
const exprSrc = build('stack-expression').code.join('\n')
assert.match(
  exprSrc,
  /ReadNumber\(expr, &i\)/,
  '18 教学代码必须用 ReadNumber(expr, &i) 按引用更新 i',
)
assert(!/ReadNumber\(\)/.test(exprSrc), '18 教学代码不应出现无参 ReadNumber()（无法推进 i）')
assert.match(expr[0].desc, /归约时 i 不动/, '18 首帧应说明归约时保留 i')
const final = expr.at(-1).vars.find((v) => v.k === '结果')
assert.equal(final?.v, '9', '18 表达式 3+5*2-4 结果应为 9')

// 读入 + 的帧：高亮 Push(OPTR) 行（line index 9 → L10），不是 Pop 行（L12）
const pushPlus = expr.find(
  (f) => f.desc.includes('读到「+」') && f.vars?.some((v) => v.k === '比较'),
)
assert(pushPlus, '18 应有读入 + 的压栈帧')
assert.equal(pushPlus.line + 1, 10, '18 读入 + 应高亮 Push(OPTR) 行 L10，不是 Pop 行')

// 5×2 进入归约：有帧说明弹出 5 * 2，并有帧算出 10
const reduceFrame = expr.find((f) => f.vars?.some((v) => v.k === '弹出' && v.v === '5 * 2'))
assert(reduceFrame, '18 应有 5×2 的归约弹栈帧')
assert.equal(reduceFrame.line + 1, 12, '18 归约弹栈帧应高亮 Pop 三连行 L12')
const reduceResult = expr.find((f) => f.vars?.some((v) => v.k === '计算' && v.v === '5 * 2 = 10'))
assert(reduceResult, '18 应算出 5 * 2 = 10')
assert.equal(reduceResult.line + 1, 13, '18 归约结果帧应高亮 Operate 压回行 L13')

// B 复核第 1 条：读入 + 之后下一帧必须是读 5 且 i 推进到 2，不能重复读 +
const idxPlus = expr.findIndex((f) =>
  f.vars?.some((v) => v.k === '当前字符' && v.v === '+' && v.k === '当前字符'),
)
const afterPlus = expr[idxPlus + 1]
assert.equal(afterPlus.vars.find((v) => v.k === 'i（下标）').v, '2', '18 读入 + 后 i 应推进到 2')
assert.equal(
  afterPlus.vars.find((v) => v.k === '当前字符').v,
  '5',
  '18 读 + 后下一帧应读 5，不重复读 +',
)
// B 复核第 2 条：归约提示按当前操作数和运算符生成，不能每帧都写死 5×2
const valueAt = (frame, key) => frame.vars.find((variable) => variable.k === key)?.v
const digits = expr.filter((frame) => /ReadNumber/.test(exprSrc.split('\n')[frame.line]))
assert.deepEqual(
  digits.map((frame) => [valueAt(frame, 'i（下标）'), valueAt(frame, '当前字符')]),
  [
    ['0', '3'],
    ['2', '5'],
    ['4', '2'],
    ['6', '4'],
  ],
  '18 数字帧应依次读取 3、5、2、4',
)
for (const frame of digits) {
  const next = expr[expr.indexOf(frame) + 1]
  assert.equal(Number(valueAt(next, 'i（下标）')), Number(valueAt(frame, 'i（下标）')) + 1)
}
const reductions = expr.filter((frame) => valueAt(frame, '计算'))
assert.deepEqual(
  reductions.map((frame) => [
    valueAt(frame, 'i（下标）'),
    valueAt(frame, '当前字符'),
    valueAt(frame, '计算'),
    valueAt(frame, 'OPND'),
  ]),
  [
    ['5', '-', '5 * 2 = 10', '3 10'],
    ['5', '-', '3 + 10 = 13', '13'],
    ['7', '#', '13 - 4 = 9', '9'],
  ],
)
assert.equal(valueAt(expr.at(-1), 'i（下标）'), '7')
assert.match(exprSrc.split('\n')[expr.at(-1).line], /return GetTop\(OPND\)/)
const reduceNotes = expr
  .filter((f) => f.vars?.some((v) => v.k === '归约'))
  .map((f) => f.vars.find((v) => v.k === '归约').v)
assert.deepEqual(
  reduceNotes,
  ['5*2 在此进入归约', '3+10 在此进入归约', '13-4 在此进入归约'],
  '18 归约提示应按当前操作数生成',
)
assert(!reduceNotes.some((n) => n.includes('5×2')), '18 归约提示不应再写死 5×2')

// 首帧的表达式/OPTR/i 单独核对；其余每帧都有 i（下标）与当前字符，体现输入指针推进
assert(
  expr[0].vars.some((v) => v.k === '表达式'),
  '18 首帧应给出表达式',
)
for (const f of expr.slice(1, -1)) {
  assert(
    f.vars?.some((v) => v.k === 'i（下标）'),
    '18 每帧应有输入指针 i',
  )
  assert(
    f.vars?.some((v) => v.k === '当前字符'),
    '18 每帧应有当前字符',
  )
  assert(
    f.vars?.some((v) => v.k === 'OPTR'),
    '18 每帧应有 OPTR',
  )
  assert(
    f.vars?.some((v) => v.k === 'OPND'),
    '18 每帧应有 OPND',
  )
}
assert(
  expr.at(-1).vars.some((v) => v.k === '结果'),
  '18 末帧应返回结果',
)
assert(
  expr.at(-1).vars.some((v) => v.k === 'i（下标）'),
  '18 末帧应保留输入指针',
)
passed += 1
console.log('ok - 18 表达式 # 哨兵、指针推进、+ 压栈高亮、5×2 归约、结果 9')

await vite.close()
console.log(`Verified round3 stack applications: ${passed} cases passed.`)
