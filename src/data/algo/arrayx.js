/**
 * 数组 · 5 个：存储结构 / 对称矩阵 / 三角矩阵 / 三对角矩阵 / 稀疏矩阵
 * 全部用矩阵渲染器 + 底部一维压缩条展示「二维 → 一维」的映射
 */
import { compressedDemo } from './matrixMapping'
import { recorder } from './_util'

const mkCells = (rows, cols, fn) =>
  Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => fn(r, c)))

/* ==================== 数组-存储结构 ==================== */
const storeCode = [
  '// 二维数组按行或列优先映射到一维，下标从 0 开始',
  '#define n 4        // 列数',
  '#define m 3        // 行数',
  '',
  'int Loc(int i, int j, int base, int L) {',
  '    return base + (i * n + j) * L;',
  '}',
  '',
  'int LocColumn(int i, int j, int base, int L) {',
  '    return base + (j * m + i) * L;',
  '}',
]

function buildStore(input = []) {
  const r = recorder()
  const rows = 3
  const cols = 4
  const [row, col, order, base = 1000, L = 4] = input
  if (
    input.length &&
    (input.length !== 5 ||
      !Number.isInteger(row) ||
      row < 0 ||
      row >= rows ||
      !Number.isInteger(col) ||
      col < 0 ||
      col >= cols ||
      !['row', 'column'].includes(order) ||
      !Number.isInteger(base) ||
      base < 0 ||
      base > 999999 ||
      ![1, 2, 4, 8].includes(L))
  )
    throw new RangeError('行列、基址或元素宽度无效')
  const value = (i, j) => i * cols + j
  const labels = (length) => Array.from({ length }, (_, i) => String(i))

  function snapshot(note, start = -1, length = 1, column = false) {
    const index = (i, j) => (column ? j * rows + i : i * cols + j)
    const selected = (k) => k >= start && k < start + length
    const linear = []
    const cells = mkCells(rows, cols, (i, j) => {
      const k = index(i, j)
      const v = value(i, j)
      linear[k] = { i: k, v, on: selected(k) }
      return { v, state: selected(k) ? 'on' : k < start ? 'hi' : '' }
    })
    return {
      kind: 'matrix',
      rows,
      cols,
      cells,
      linear,
      note,
      rowLabels: labels(rows),
      colLabels: labels(cols),
      linearTitle: column ? '列优先' : '行优先',
    }
  }

  if (!input.length)
    r.add(
      1,
      `数组有 ${rows} 行 ${cols} 列，每个元素占 ${L} 字节，起始地址为 ${base}。行优先存储时，每行连续存放 n 个元素。`,
      snapshot('行优先，先排第 0 行，再排第 1 行'),
      [
        { k: 'base', v: String(base) },
        { k: 'L', v: String(L) },
        { k: 'n', v: String(cols) },
      ],
    )

  function locate(i, j, column = false) {
    const k = column ? j * rows + i : i * cols + j
    const formula = column ? `${j} × ${rows} + ${i}` : `${i} × ${cols} + ${j}`
    const address = base + k * L
    const name = `a[${i}][${j}]`
    const order = column ? '列优先' : '行优先'
    r.add(
      column ? 9 : 5,
      `${order}存储时，${name} 的一维下标为 ${formula} = ${k}，地址 = ${base} + ${k} × ${L} = ${address}。`,
      snapshot(`${name} → 下标 ${k} → 地址 ${address}`, k, 1, column),
      [
        { k: 'i,j', v: `${i},${j}` },
        { k: '一维下标', v: String(k) },
        { k: '地址', v: String(address) },
      ],
    )
  }
  if (input.length) {
    const column = order === 'column'
    r.add(
      column ? 2 : 1,
      `下标从 0 开始，基址 ${base}，每个元素 ${L} 字节。${column ? '列优先，每列 3 项' : '行优先，每行 4 项'}。`,
      snapshot(column ? '先排第 0 列' : '先排第 0 行', -1, 1, column),
      [
        { k: 'base', v: String(base) },
        { k: 'L', v: String(L) },
      ],
    )
    locate(row, col, column)
    locate(row, col, !column)
    return r.frames
  }
  locate(0, 0)
  locate(1, 2)
  locate(2, 3)
  locate(1, 2, true)

  for (let i = 0; i < rows; i += 1) {
    const start = i * cols
    const end = start + cols - 1
    r.add(
      5,
      `按行优先，第 ${i} 行之前已有 ${start} 个元素。本行 j 从 0 到 ${cols - 1}，对应一维下标 ${start} 到 ${end}。`,
      snapshot(`第 ${i} 行 → 一维 [${start} … ${end}]`, start, cols),
      [
        { k: '当前行', v: String(i) },
        { k: '已有元素', v: String(start) },
      ],
    )
  }

  r.add(
    9,
    '两种映射的完整对照。a[1][2] 的值始终是 6，行优先下标为 6、地址为 1024，列优先下标为 7、地址为 1028。',
    snapshot('行优先 i × n + j ｜ 列优先 j × m + i', 7, 1, true),
    [
      { k: '行优先', v: '1×4+2 = 6' },
      { k: '列优先', v: '2×3+1 = 7' },
    ],
  )
  return r.frames
}

/* ==================== 压缩存储-对称矩阵 ==================== */
const symCode = [
  '// 对称矩阵：只存下三角，a[i][j] == a[j][i]',
  '// 一维数组 B 从下标 1 开始，长度 n(n+1)/2',
  '',
  'int GetSym(int i, int j) {',
  '    if (i >= j)                                  // 下三角',
  '        return B[i * (i - 1) / 2 + j];',
  '    else                                         // 上三角，转成对称位置',
  '        return B[j * (j - 1) / 2 + i];',
  '}',
  '',
  '// i >= j 时：k = i(i-1)/2 + j',
]

const triCode = [
  '// 选择上三角用 GetTri，下三角用 GetLower；另一侧共用常数 c',
  '// i、j 从 1 开始，B 从 0 开始，长度 n(n+1)/2 + 1（多一个放常数）',
  '',
  'int GetTri(int i, int j) {',
  '    if (i <= j)                                     // 上三角',
  '        return B[(i - 1) * n - (i - 1) * i / 2 + j - 1];',
  '    return B[n * (n + 1) / 2];                  // 常数区',
  '}',
  'int GetLower(int i, int j) {',
  '    if (i >= j) return B[i * (i - 1) / 2 + j - 1];',
  '    return B[n * (n + 1) / 2]; // 常数区',
  '}',
]

const triDiagCode = [
  '// 三对角矩阵：只存主对角线和上下各一条对角线',
  '// i、j 和 B 均从 1 开始，共 3n - 2 个存储位',
  '',
  'int GetTriD(int i, int j) {',
  '    if (abs(i - j) > 1) return 0;          // 三条带之外全是 0',
  '    return B[2 * i + j - 2];               // 按行压缩，k = 2i + j - 2',
  '}',
]

const sparseCode = [
  'constexpr int MAXSIZE = 20;',
  'struct Triple { int i, j, v; };',
  'struct TSMatrix { Triple data[MAXSIZE]; int mu, nu, tu; };',
  'void Demo(const int M[4][5], TSMatrix &A, TSMatrix &B) {',
  '    A.mu = 4; A.nu = 5; A.tu = 0;',
  '    for (int i = 1; i <= A.mu; ++i)',
  '        for (int j = 1; j <= A.nu; ++j)',
  '            if (M[i-1][j-1] != 0)',
  '                A.data[A.tu++] = {i, j, M[i-1][j-1]};',
  '    B.mu = A.nu; B.nu = A.mu; B.tu = 0;',
  '    for (int col = 1; col <= A.nu; ++col)',
  '        for (int p = 0; p < A.tu; ++p) {',
  '            Triple t = A.data[p];',
  '            if (t.j == col)',
  '                B.data[B.tu++] = {t.j, t.i, t.v};',
  '        }',
  '    return;',
  '}',
]
function buildSparse(values) {
  if (values.length !== 20 || !values.every((x) => Number.isInteger(x) && Math.abs(x) <= 999))
    throw new RangeError('需要 4×5 个 −999 至 999 的整数。')
  const r = recorder(),
    a = [],
    b = []
  function record(line, desc, output, active, extra = []) {
    const rows = output ? 5 : 4,
      cols = output ? 4 : 5,
      table = output ? b : a,
      name = output ? 'B' : 'A'
    const cells = mkCells(rows, cols, (i, j) => {
      const v = output
        ? (b.find((t) => t[0] === i + 1 && t[1] === j + 1)?.[2] ?? 0)
        : values[i * 5 + j]
      return {
        v,
        state: active && active[0] === i + 1 && active[1] === j + 1 ? 'on' : v ? 'hi' : 'dim',
      }
    })
    r.add(
      line,
      desc,
      {
        kind: 'matrix',
        rows,
        cols,
        cells,
        sparse: name,
        linear: table.map((t, i) => ({ i, v: t.join(','), on: t === active })),
        note: name + ' · ' + rows + '×' + cols,
      },
      [
        { k: name + '.tu', v: String(table.length) },
        { k: '行×列', v: rows + '×' + cols },
        ...extra,
      ],
    )
  }
  record(4, '按行扫描原矩阵，坐标从 1 开始。只把非零值写入 A，表下标从 0 开始。', false)
  values.forEach((v, k) => {
    if (!v) return
    const i = Math.floor(k / 5) + 1,
      j = (k % 5) + 1,
      t = [i, j, v]
    a.push(t)
    record(8, `第 ${i} 行第 ${j} 列非零，写入 A.data[${a.length - 1}] = (${t})。`, false, t, [
      { k: 'i', v: String(i) },
      { k: 'j', v: String(j) },
      { k: '值', v: String(v) },
    ])
  })
  record(9, `A 共 ${a.length} 个非零元。交换行列数，初始化 5×4 的 B，按 A 的列序扫描。`, true)
  for (let col = 1; col <= 5; col++)
    a.forEach(([i, j, v], p) => {
      if (j !== col) return
      const t = [j, i, v]
      b.push(t)
      record(
        14,
        `原第 ${col} 列：A.data[${p}] = (${i},${j},${v})，交换行列写入 B.data[${b.length - 1}] = (${t})。`,
        true,
        t,
        [
          { k: 'col', v: String(col) },
          { k: 'p', v: String(p) },
          { k: '值', v: String(v) },
        ],
      )
    })
  record(
    16,
    `转置完成，B 为 5×4，${b.length ? '按行、列递增存放 ' + b.length + ' 个三元组' : '全零矩阵的三元组表为空'}。`,
    true,
  )
  return r.frames
}

export const arrayDemos = {
  'array-store': {
    code: storeCode,
    canvas: 'store',
    def: [],
    build: buildStore,
  },
  'matrix-symmetric': compressedDemo('sym', symCode),
  'matrix-triangle': compressedDemo('upper', triCode),
  'matrix-tridiagonal': compressedDemo('band', triDiagCode),
  'matrix-sparse': {
    code: sparseCode,
    canvas: 'sparse',
    def: [0, 12, 0, 0, 0, 0, 0, 0, 7, 0, -3, 0, 0, 0, 0, 0, 0, 0, 0, 9],
    build: buildSparse,
  },
}
