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

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
})
const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
let passed = 0

const { objectEvents } = await vite.ssrLoadModule('/src/workbench/inspection.js')
for (const key of [
  'insert-sort',
  'binary-insert-sort',
  'shell-sort',
  'quick-sort',
  'heap-sort',
  'merge-sort',
  'radix-sort',
]) {
  const { frames } = buildSteps(key, [2, 3, 2, 1])
  const histories = frames[0].state.elementIds.map((id) =>
    objectEvents(frames, { array: true, id }),
  )
  let count = 0
  for (const [index, { state }] of frames.entries()) {
    const id = state.held?.id ?? state.bucketWrite?.id ?? state.buffer?.[state.bufferSlot]?.origin
    if (id == null) continue
    count++
    assert.ok(histories[id].includes(index), key + ' 暂存遗漏 ' + index)
    if (state.held && !frames[index + 1]?.state.held) {
      assert.ok(histories[id].includes(index + 1), key + ' 放回遗漏 ' + index)
    }
  }
  assert.ok(count > 0, key + ' 未产生暂存步骤')
}
passed += 1

// 独立按前缀中的逆序对计数。进入内层时，除后移比较外，若有前驱还要比较一次才停止。
for (let size = 3; size <= 6; size++) {
  for (let seed = 0; seed < 3 ** size; seed++) {
    const input = Array.from({ length: size }, (_, i) => Math.floor(seed / 3 ** i) % 3)
    let comparisons = size - 1
    for (let i = 1; i < size; i++) {
      const greater = input.slice(0, i).filter((value) => value > input[i]).length
      if (greater) comparisons += greater + Number(greater < i)
    }
    const direct = buildSteps('insert-sort', input).frames.at(-1)
    const binary = buildSteps('binary-insert-sort', input).frames.at(-1)
    const metric = (frame, key) => Number(frame.vars.find((item) => item.k === key).v)
    assert.equal(metric(direct, '比较'), comparisons, '51 ' + input)
    assert.equal(metric(binary, '直接比较'), comparisons, '52 ' + input)
    const diff = metric(binary, '折半比较') - comparisons
    assert.ok(
      binary.desc.includes(
        '直接插入的 ' + comparisons + ' 次' + (diff < 0 ? '少' : diff > 0 ? '多' : '一样'),
      ),
    )
  }
}
const stop = buildSteps('insert-sort', [1, 3, 2])
const failed = stop.frames.find((f) => f.line === 6)
assert.match(stop.code[failed.line], /A\[j\] > temp/)
assert.match(failed.desc, /1 ≤ 2/)
assert.equal(failed.vars.find((v) => v.k === '比较').v, '4')
assert.match(buildSteps('binary-insert-sort', [1, 3, 2]).frames.at(-1).desc, /比直接插入的 4 次少/)
passed += 1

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
// B 复核第 4 条：逆序 4,3,2,1 第 11 帧要说清「N 个元素各右移 1 格」，不能说「整体后移 N 格」
// 新增逐次右移帧，按写回语句定位同一轮。
const binMove11 = buildSteps('binary-insert-sort', [4, 3, 2, 1]).frames.filter(
  (f) => f.line === 12,
)[2]
assert.match(binMove11.desc, /3 个元素各右移 1 格/, '52 应区分位移(1 格)与移动次数(3 次)')
assert.match(binMove11.desc, /合计移动 3 次/, '52 应给出合计移动次数')
assert(!/整体后移 3 格/.test(binMove11.desc), '52 不能再写「整体后移 3 格」')
passed += 1
console.log('ok - 52 折半 5 次 vs 直接 3 次结论按实测、无反向区间')

// ---- 53 希尔排序 ----
const shell = buildSteps('shell-sort', [49, 38, 65, 97, 76, 13, 27, 49]).frames
const frame12 = shell.filter((f) => f.line !== 8)[11] // 排除新增的组内后移帧，定位原第 12 帧
assert.match(frame12.desc, /已处理的前 2\/4 个 27, 49 有序/, '53 第 12 帧只能声明已处理前缀有序')
assert(!/27, 49, 76, 65.*有序/.test(frame12.desc), '53 第 12 帧不能宣称整组有序')
// 组内插入帧：未到组内总数时限定「已处理前缀」；到总数时必须改口「整组有序」
const groupFrames = shell.filter((x) => x.line + 1 === 10)
for (const f of groupFrames) {
  assert(
    f.vars.some((v) => v.k === '已处理'),
    '53 组内帧应标注已处理数量',
  )
  const done = f.vars.find((v) => v.k === '已处理').v
  const [a, b] = done.split('/').map(Number)
  const conclusion = f.vars.find((v) => v.k === '结论')?.v
  if (a < b) {
    assert.match(f.desc, /已处理的前/, '53 未处理完应限定已处理前缀')
    assert.equal(conclusion, '仅前缀有序', '53 未处理完结论应为仅前缀有序')
    assert(!/全部处理完/.test(f.desc), '53 未处理完不能宣称整组做完')
  } else {
    assert.match(f.desc, /整组有序/, '53 处理到组内总数应改口整组有序')
    assert.equal(conclusion, '整组有序', '53 整组完成结论应为整组有序')
    assert(!/后面的还没处理/.test(f.desc), '53 整组完成后不能再提示后面没处理')
  }
}
// B 复核第 5 条：2/2 与 4/4 帧的旧文案「后面的还没处理」必须消失
assert(
  shell.some((f) => /2\/2 个全部处理完.*整组有序/.test(f.desc)),
  '53 2/2 帧应声明整组有序',
)
assert(
  shell.some((f) => /4\/4 个全部处理完.*整组有序/.test(f.desc)),
  '53 4/4 帧应声明整组有序',
)
passed += 1
console.log('ok - 53 希尔前缀/整组结论按已处理数量生成，末帧不再误报')

// ---- 55 首元素快排 ----
const cases = [
  [[2, 2], '等值'],
  [[1, 2, 3, 4], '有序'],
  [[4, 3, 2, 1], '逆序'],
  [[5, 5, 5, 5], '全等'],
  [[3, 1, 3, 2, 1], '重复值'],
]
for (const [vals, label] of cases) {
  const { frames, code } = buildSteps('quick-sort', vals)
  for (const f of frames) {
    assert(
      f.vars?.some((v) => v.k === 'low'),
      `55 ${label} 每帧应显示 low`,
    )
    assert(
      f.vars?.some((v) => v.k === 'high'),
      `55 ${label} 每帧应显示 high`,
    )
    assert(
      f.vars?.some((v) => v.k === 'p'),
      `55 ${label} 每帧应显示 p`,
    )
  }
  const end = frames.at(-1)
  assert.notEqual(end.line + 1, 3, `55 ${label} 结束帧不应高亮取枢轴行 L3`)
  assert.match(
    code[end.line],
    /return; .*所有子区间处理完毕/,
    `55 ${label} 结束帧应高亮整次排序的返回行`,
  )
  assert.match(code[10], /return low;/)
  assert.deepEqual(
    end.state.arr,
    [...vals].sort((a, b) => a - b),
    `55 ${label} 结果应有序`,
  )
}
// 等值描述不能与「严格小于」矛盾
const eq = buildSteps('quick-sort', [2, 2]).frames
assert(
  eq.some((f) => f.desc.includes('等值也留在')),
  '55 等值分区说明应明确允许等值',
)
// B 复核第 6 条：2,2 末帧 low/high 应沿用末次划分相遇位置(0/0)，不再跳回 high=1
const eqEnd = eq.at(-1)
assert.equal(eqEnd.vars.find((v) => v.k === 'low').v, '0', '55 末帧 low 应为末次划分相遇位置 0')
assert.equal(eqEnd.vars.find((v) => v.k === 'high').v, '0', '55 末帧 high 应为 0，不再跳成 n-1=1')
assert.equal(eq.at(-2).vars.find((v) => v.k === 'high').v, '0', '55 归位帧 high 应为 0')
passed += 1
console.log('ok - 55 快排 low/high/p 每帧可见、末帧不取枢轴、有序/逆序/全等/重复值/等值')

// 逐个对照实际写入与原地分支，期望语句独立于锚点映射。
for (const input of [
  [3, 1, 2],
  [1, 2, 2],
]) {
  const { frames, code } = buildSteps('quick-sort-lomuto', input)
  for (const { action, line } of frames) {
    if (action.kind === 'swap')
      assert.equal(code[line].trim(), action.inPlace ? 'if (i != j) {' : 'arr[j] = value;')
    if (action.kind === 'placePivot')
      assert.equal(code[line].trim(), action.moved ? 'arr[k] = pivot;' : 'if (k != high) {')
  }
}
// Lomuto 课程不受影响
const lomuto = buildSteps('quick-sort-lomuto', [7, 2, 6, 3, 5]).frames
assert(lomuto.length > 0, 'Lomuto 课程应仍有帧')
assert.deepEqual(lomuto.at(-1).state.arr, [2, 3, 5, 6, 7], 'Lomuto 课程末帧仍有序')
assert.equal(lomuto.at(-1).action?.kind, 'done', 'Lomuto 课程结束动作保持')
passed += 1
console.log('ok - Lomuto 快排课程回归不受影响')

await vite.close()
console.log(`Verified round3 sorting: ${passed} cases passed.`)
