import { recorder } from './_util'

// i、j 从 1 开始。slot 是实际存储偏移，k 是课程公式使用的下标。
export function mapping(kind, i, j) {
  const row = Math.max(i, j),
    col = Math.min(i, j)
  if (kind === 'sym') {
    const k = (row * (row - 1)) / 2 + col
    return { slot: k - 1, k, line: i >= j ? 5 : 7, formula: row + '*' + (row - 1) + '/2 + ' + col }
  }
  if (kind === 'band') {
    if (Math.abs(i - j) > 1) return { slot: -1, line: 4 }
    const k = 2 * i + j - 2
    return { slot: k - 1, k, line: 5, formula: '2*' + i + ' + ' + j + ' − 2' }
  }
  const lower = kind === 'lower'
  if (lower ? i < j : i > j) return { slot: 10, k: 10, line: lower ? 10 : 6, shared: true }
  const k = lower ? (i * (i - 1)) / 2 + j - 1 : (i - 1) * 4 - ((i - 1) * i) / 2 + j - 1
  return {
    slot: k,
    k,
    line: lower ? 9 : 5,
    formula: lower
      ? i + '*' + (i - 1) + '/2 + ' + j + ' − 1'
      : '(' + i + '−1)*4 − (' + i + '−1)*' + i + '/2 + ' + j + ' − 1',
  }
}
export function matrixPreset(kind) {
  if (kind === 'store') return [1, 2, 'row', 1000, 4]
  const n = kind === 'band' ? 5 : 4
  const data = []
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= n; j++) {
      if (kind === 'sym' && i < j) continue
      const { slot, shared } = mapping(kind, i, j)
      if (slot >= 0) data[slot] = shared ? 0 : i * 10 + j
    }
  return [1, 1, kind, ...data]
}
export function compressedDemo(kind, code) {
  const n = kind === 'band' ? 5 : 4
  const labels = Array.from({ length: n }, (_, i) => String(i + 1))
  const sample = matrixPreset(kind)
  function build(input = []) {
    const custom = input.length > 0
    const [x, y, mode, ...data] = custom ? input : sample
    const lower = mode === 'lower',
      tri = kind === 'upper',
      sym = kind === 'sym'
    if (
      !(mode === kind || (tri && lower)) ||
      ![x, y].every((v) => Number.isInteger(v) && v >= 1 && v <= n) ||
      data.length !== sample.length - 3 ||
      !data.every((v) => Number.isInteger(v) && Math.abs(v) <= 99)
    )
      throw new RangeError('矩阵参数无效')
    const r = recorder()
    const name = tri ? (lower ? '下三角' : '上三角') : sym ? '对称矩阵' : '三对角矩阵'
    function snapshot(note, points = [], reverseMapping = false) {
      const selected = new Set(points.map(([i, j]) => mapping(mode, i, j).slot))
      const cells = labels.map((_, a) =>
        labels.map((_, b) => {
          const i = a + 1,
            j = b + 1
          const { slot, shared } = mapping(mode, i, j)
          const dim = slot === -1 || shared || (sym && i < j)
          return {
            v: data[slot] ?? 0,
            state: points.some(([u, v]) => u === i && v === j) ? 'on' : dim ? 'dim' : 'hi',
          }
        }),
      )
      return {
        kind: 'matrix',
        rows: n,
        cols: n,
        cells,
        note,
        rowLabels: labels,
        colLabels: labels,
        reverseMapping,
        linear: data.map((v, s) => ({ i: tri ? s : s + 1, v, on: selected.has(s) })),
      }
    }
    const intro = sym
      ? '对称位置共用一格。只存含主对角线的下三角，4×5/2 = 10 格，B 从 1 开始。'
      : tri
        ? name + '按行存 10 格，另一侧共用常数 B[10] = ' + data[10] + '。B 从 0 开始。'
        : '按行存三条对角带，首尾行各 2 格，中间每行 3 格，共 3×5 − 2 = 13 格。带内允许存 0，B 从 1 开始。'
    r.add(1, intro, snapshot(name + ' · ' + data.length + ' 个存储单元'), [
      { k: 'n', v: String(n) },
      { k: '空间', v: String(data.length) },
    ])
    function lookup(i, j, reverse = false) {
      const { slot, k, line, formula, shared } = mapping(mode, i, j)
      const value = data[slot] ?? 0
      const pos = 'a[' + i + '][' + j + ']'
      const points = [[i, j]]
      if (sym && i !== j) points.push([j, i])
      const vars = [{ k: 'i,j', v: i + ',' + j }]
      if (slot < 0) {
        r.add(
          line,
          pos + ' 位于带外，|' + i + '−' + j + '| > 1，直接返回 0，不访问 B。',
          snapshot(pos + ' → 0', points),
          [...vars, { k: '返回值', v: '0' }],
        )
        return
      }
      const address = 'B[' + k + ']'
      const note = reverse ? address + ' 反推 → ' + pos : pos + ' → ' + address + ' = ' + value
      const reason = shared
        ? '常数区共用 B[10]'
        : (sym && i < j ? '交换下标用 a[' + j + '][' + i + ']，' : '') +
          'k = ' +
          formula +
          ' = ' +
          k
      r.add(
        line,
        (reverse ? '反推：' + address + ' 对应 ' + pos : '取 ' + pos) +
          '，' +
          reason +
          '，读出 ' +
          value +
          '。',
        snapshot(note, points, reverse),
        [...vars, { k: 'k', v: String(k) }, { k: '返回值', v: String(value) }],
      )
    }
    function row(i) {
      const points = labels
        .map((_, j) => [i, j + 1])
        .filter(([a, b]) => (sym ? b <= a : !mapping(mode, a, b).shared))
      const first = mapping(mode, ...points[0])
      const end = first.k + points.length - 1
      r.add(
        first.line,
        `铺第 ${i} 行：这一行有 ${points.length} 个元素，下标从 ${first.k} 连续排到 ${end}。前面已存 ${first.slot} 项。`,
        snapshot('第 ' + i + ' 行 → B[' + first.k + ' … ' + end + ']', points),
        [
          { k: '当前行', v: String(i) },
          { k: '行起点', v: String(first.k) },
          { k: '本行元素', v: String(points.length) },
        ],
      )
    }
    if (custom) {
      lookup(x, y)
      if (sym && x !== y) lookup(y, x)
      if (tri && !mapping(mode, x, y).shared) lookup(x, y, true)
      if (tri || sym) row(x)
      else if (x !== 1 || y !== 1) lookup(1, 1)
      if (!sym && !tri) lookup(n, n)
    } else if (sym) {
      lookup(2, 1)
      lookup(3, 3)
      lookup(4, 2)
      for (let i = 1; i <= n; i++) row(i)
      lookup(1, 4)
    } else if (tri) {
      lookup(1, 3)
      lookup(2, 4)
      lookup(4, 1)
      for (let i = 1; i <= n; i++) row(i)
      lookup(2, 3, true)
    } else {
      lookup(2, 2)
      lookup(3, 4)
      lookup(4, 3)
      lookup(1, 4)
    }
    return r.frames
  }
  return { code, canvas: kind, def: [], build }
}
