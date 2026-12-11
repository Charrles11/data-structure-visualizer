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

/** 让基础排序的输入框和轨迹生成共用同一份约束。 */
export function withSortInput(build, maxItems, { nonNegative = false } = {}) {
  function validate(values) {
    if (!Array.isArray(values) || !values.length) return '请输入至少 1 个整数。'
    if (values.length > maxItems) return `此演示最多支持 ${maxItems} 个整数，当前有 ${values.length} 项。`
    const invalid = Array.from(values).findIndex((value) => !Number.isSafeInteger(value) || (nonNegative && value < 0))
    if (invalid < 0) return null
    return `第 ${invalid + 1} 项需要是${nonNegative ? '非负' : ''}整数，且不能超出安全整数范围。`
  }

  return {
    parseInput(text) {
      const source = text.trim()
      if (!source) return { error: validate([]) }
      const groups = source.split(/[,，、;；]/u).map((part) => part.trim())
      if (groups.includes('')) return { error: '分隔符两侧都需要整数。' }
      const values = groups.flatMap((part) => part.split(/\s+/u))
        .map((token) => /^[+-]?\d+$/u.test(token) ? Number(token) : NaN)
      const error = validate(values)
      return error ? { error } : { values }
    },
    build(values) {
      const error = validate(values)
      if (error) throw new RangeError(error)
      return build(values)
    },
  }
}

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
