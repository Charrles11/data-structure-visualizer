/**
 * 第三批教学修复 · 排序组（Issue #24 / 52 折半插入、53 希尔、55 首元素快排）
 *
 * 52 原失败：有序 1,2,3,4 折半比较 5 次却称「比直接插入少」（直接只要 3 次）；空区间显示「把 [1,0] 后移」。
 * 53 原失败：第 12 帧只处理到组前缀 27,49 就宣称整组 27,49,76,65 有序。
 * 55 原失败：push() 丢掉 vars，low/high/p 不显示；结束帧高亮取枢轴行；等值 2,2 描述与严格分区矛盾。
 * 本脚本核对：比较次数结论按实测生成、无移动无反向区间、前缀有序、low/high/p 每帧可见、末帧不定位取枢轴、等值分区。
 */
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
let passed = 0

// ---- 52 折半插入 ----
const bin = buildSteps('binary-insert-sort', [1, 2, 3, 4]).frames
const binEnd = bin.at(-1)
assert.equal(binEnd.vars.find((v) => v.k === '折半比较').v, '5', '52 折半应实测 5 次比较')
assert.equal(binEnd.vars.find((v) => v.k === '直接比较').v, '3', '52 直接插入对照应为 3 次')
assert.match(binEnd.desc, /比直接插入的 3 次多/, '52 结论必须按实测：折半比直接多')
assert(!/比直接插入少/.test(binEnd.desc), '52 不能再一概说「比直接插入少」')
const moveFrames = bin.filter((f) => f.line + 1 === 13)
for (const f of moveFrames) {
  assert.match(f.desc, /无需移动|不用移/, '52 插入点在末尾不应显示反向区间后移')
  assert(!/整体后移/.test(f.desc), '52 无移动时不该说「整体后移」')
}
// 逆序输入要保证结论随数据变化，不能写死
const binDesc = buildSteps('binary-insert-sort', [4, 3, 2, 1]).frames.at(-1)
assert.match(binDesc.desc, /折半查找共比较/, '52 结论随实测比较次数生成')
passed += 1
console.log('ok - 52 折半 5 次 vs 直接 3 次结论按实测、无反向区间')

// ---- 53 希尔排序 ----
const shell = buildSteps('shell-sort', [49, 38, 65, 97, 76, 13, 27, 49]).frames
const frame12 = shell[11] // 原第 12 帧
assert.match(frame12.desc, /已处理的前 2 个 27, 49 有序/, '53 第 12 帧只能声明已处理前缀有序')
assert(!/27, 49, 76, 65.*有序/.test(frame12.desc), '53 第 12 帧不能宣称整组有序')
// 所有组内插入帧都必须限定为「已处理前缀」，不能宣称整组
for (const f of shell.filter((x) => x.line + 1 === 10)) {
  assert.match(f.desc, /已处理的前/, '53 组内帧应限定已处理前缀')
  assert(f.vars.some((v) => v.k === '已处理'), '53 组内帧应标注已处理数量')
}
passed += 1
console.log('ok - 53 希尔第 12 帧只标已处理前缀、整组结论后移')

// ---- 55 首元素快排 ----
const cases = [
  [[2, 2], '等值'],
  [[1, 2, 3, 4], '有序'],
  [[4, 3, 2, 1], '逆序'],
  [[5, 5, 5, 5], '全等'],
  [[3, 1, 3, 2, 1], '重复值'],
]
for (const [vals, label] of cases) {
  const frames = buildSteps('quick-sort', vals).frames
  for (const f of frames) {
    assert(f.vars?.some((v) => v.k === 'low'), `55 ${label} 每帧应显示 low`)
    assert(f.vars?.some((v) => v.k === 'high'), `55 ${label} 每帧应显示 high`)
    assert(f.vars?.some((v) => v.k === 'p'), `55 ${label} 每帧应显示 p`)
  }
  const end = frames.at(-1)
  assert.notEqual(end.line + 1, 3, `55 ${label} 结束帧不应高亮取枢轴行 L3`)
  assert.equal(end.line + 1, 11, `55 ${label} 结束帧应高亮 return low 行 L11`)
  assert.deepEqual(end.state.arr, [...vals].sort((a, b) => a - b), `55 ${label} 结果应有序`)
}
// 等值描述不能与「严格小于」矛盾
const eq = buildSteps('quick-sort', [2, 2]).frames
assert(eq.some((f) => f.desc.includes('等值也留在')), '55 等值分区说明应明确允许等值')
passed += 1
console.log('ok - 55 快排 low/high/p 每帧可见、末帧不取枢轴、有序/逆序/全等/重复值/等值')

// Lomuto 课程不受影响
const lomuto = buildSteps('quick-sort-lomuto', [7, 2, 6, 3, 5]).frames
assert(lomuto.length > 0, 'Lomuto 课程应仍有帧')
assert.deepEqual(lomuto.at(-1).state.arr, [2, 3, 5, 6, 7], 'Lomuto 课程末帧仍有序')
assert.equal(lomuto.at(-1).action?.kind, 'done', 'Lomuto 课程结束动作保持')
passed += 1
console.log('ok - Lomuto 快排课程回归不受影响')

await vite.close()
console.log(`Verified round3 sorting: ${passed} cases passed.`)
