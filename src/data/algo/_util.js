/**
 * 帧生成公共工具
 * ------------------------------------------------------------
 * 所有算法的演示都产出同一种帧：
 *   { line, desc, state, vars }
 *   line —— 高亮的代码行（0 基）
 *   desc —— 这一步在做什么（一句话，中文）
 *   state —— 交给画布的完整快照（必须深拷贝，否则回放会串帧）
 *   vars —— 「主要变量」面板显示的键值对
 */

export const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)))

/** 帧记录器：add 时自动深拷贝 state，避免后续修改污染已生成的帧 */
export function recorder(maxFrames = 400) {
  const frames = []
  return {
    frames,
    add(line, desc, state, vars) {
      if (frames.length >= maxFrames) return
      frames.push({
        line,
        desc,
        state: clone(state),
        vars: vars ? clone(vars) : null,
      })
    },
  }
}

/** 数组状态快捷构造：只写差异，其余给默认值 */
export function arrState(arr, extra = {}) {
  return {
    kind: 'array',
    arr: arr.slice(),
    highlight: [],
    compare: [],
    sorted: [],
    markers: [],
    empty: [],
    note: '',
    ...extra,
  }
}

export function swapArrayEntries(values, ids, left, right) {
  const value = values[left]
  const id = ids[left]
  values[left] = values[right]
  ids[left] = ids[right]
  values[right] = value
  ids[right] = id
}

export function arrayMagnitude(values) {
  return Math.max(1, ...values.map((value) => Math.abs(Number(value) || 0)))
}

/** 指针标记快捷构造 */
export const mk = (i, label, tone = 'pri') => ({ i, label, tone })

/** 一维数组里找最大值的位数（基数排序用） */
export function maxDigits(arr) {
  return Math.max(1, ...arr.map((v) => String(Math.abs(Math.trunc(v))).length))
}

/** 把逗号/空格/中文逗号混写的输入解析成数字数组 */
export function parseNums(input, fallback = []) {
  const raw = String(input || '').replace(/[，、;；]/g, ',')
  const nums = raw
    .split(/[\s,]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n))
  return nums.length ? nums : fallback.slice()
}

/** 二叉树的层序建树：数组里 null 表示空位，返回 { nodes, root } */
export function buildLevelOrder(vals) {
  const nodes = []
  vals.forEach((v, i) => {
    if (v === null || v === undefined) return
    nodes.push({ id: i, val: v, left: null, right: null })
  })
  const byId = new Map(nodes.map((n) => [n.id, n]))
  vals.forEach((v, i) => {
    if (v === null || v === undefined) return
    const n = byId.get(i)
    const l = 2 * i + 1
    const r = 2 * i + 2
    if (byId.has(l)) n.left = l
    if (byId.has(r)) n.right = r
  })
  return { nodes, root: 0 }
}
