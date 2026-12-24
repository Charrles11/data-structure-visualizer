/**
 * 数组 · 5 个：存储结构 / 对称矩阵 / 三角矩阵 / 三对角矩阵 / 稀疏矩阵
 * 全部用矩阵渲染器 + 底部一维压缩条展示「二维 → 一维」的映射
 */
import { recorder } from './_util'

const mkCells = (rows, cols, fn) =>
  Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => fn(r, c)))

/* ==================== 数组-存储结构 ==================== */
const storeCode = [
  '// 二维数组按行优先映射到一维',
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

function buildStore() {
  const r = recorder()
  const rows = 3
  const cols = 4
  const L = 4
  const base = 1000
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

function buildSym() {
  const r = recorder()
  const n = 4

  const value = (i, j) => Math.max(i, j) * 10 + Math.min(i, j)
  const cells = (hi, hj) =>
    mkCells(n, n, (i, j) => ({
      v: value(i + 1, j + 1),
      state: hi !== null && i + 1 === hi && j + 1 === hj ? 'on' : i >= j ? 'hi' : 'dim',
    }))

  // 一维条按「行优先、只取下三角」的真实值铺开：k = i(i-1)/2 + j（i,j 从 1 起）
  const linear = (k, last = k) => {
    const out = []
    for (let i = 1; i <= n; i += 1) {
      for (let j = 1; j <= i; j += 1) {
        const pos = (i * (i - 1)) / 2 + j
        out.push({ i: pos, v: value(i, j), on: pos >= k && pos <= last })
      }
    }
    return out
  }

  r.add(
    1,
    `对称矩阵满足 a[i][j] == a[j][i]，存两遍是浪费。只留下三角（含对角线）就够，需要 ${n}×${n + 1}/2 = ${(n * (n + 1)) / 2} 个单元。`,
    {
      kind: 'matrix',
      rows: n,
      cols: n,
      cells: cells(null, null),
      rowLabels: ['1', '2', '3', '4'],
      colLabels: ['1', '2', '3', '4'],
      note: '浅色是下三角（要存的），灰色是上三角（靠对称取）',
      linear: linear(-1),
    },
    [
      { k: 'n', v: String(n) },
      { k: '空间', v: `${(n * (n + 1)) / 2}` },
    ],
  )

  ;[
    [2, 1],
    [3, 3],
    [4, 2],
  ].forEach(([i, j]) => {
    const k = (i * (i - 1)) / 2 + j
    r.add(
      5,
      `取 a[${i}][${j}]：i≥j 在下三角，k = ${i}*${i - 1}/2 + ${j} = ${k}。`,
      {
        kind: 'matrix',
        rows: n,
        cols: n,
        cells: cells(i, j),
        rowLabels: ['1', '2', '3', '4'],
        colLabels: ['1', '2', '3', '4'],
        note: `a[${i}][${j}] → B[${k}]`,
        linear: linear(k),
      },
      [
        { k: 'i,j', v: `${i},${j}` },
        { k: 'k', v: String(k) },
      ],
    )
  })

  /* ---------- 逐行压入：看清 1、2、3… 这种三角数是怎么来的 ---------- */
  let acc = 0
  for (let i = 1; i <= n; i += 1) {
    const from = acc + 1
    acc += i
    r.add(
      5,
      `铺第 ${i} 行：这一行有 ${i} 个元素，排进 B[${from} … ${acc}]。前面 ${i - 1} 行一共占了 ${from - 1} 个位置，也就是 1+2+…+${i - 1} = ${from - 1}，这正是公式里 i(i−1)/2 的由来——三角数的累加。`,
      {
        kind: 'matrix',
        rows: n,
        cols: n,
        cells: mkCells(n, n, (ri, cj) => ({
          v: value(ri + 1, cj + 1),
          state: ri + 1 === i && cj + 1 <= i ? 'on' : ri >= cj ? 'hi' : 'dim',
        })),
        rowLabels: ['1', '2', '3', '4'],
        colLabels: ['1', '2', '3', '4'],
        note: `第 ${i} 行 → B[${from} … ${acc}]`,
        linear: linear(from, acc),
      },
      [
        { k: '当前行', v: String(i) },
        { k: '行起点', v: String(from) },
        { k: '累计', v: String(acc) },
      ],
    )
  }

  r.add(
    7,
    `取 a[1][4]：i<j 在上三角，不能直接算。交换下标用 a[4][1]，k = 4*3/2 + 1 = 7。这就是 else 分支存在的理由。`,
    {
      kind: 'matrix',
      rows: n,
      cols: n,
      cells: mkCells(n, n, (i, j) => ({
        v: value(i + 1, j + 1),
        state: (i === 0 && j === 3) || (i === 3 && j === 0) ? 'on' : i >= j ? 'hi' : 'dim',
      })),
      rowLabels: ['1', '2', '3', '4'],
      colLabels: ['1', '2', '3', '4'],
      note: 'a[1][4] 与 a[4][1] 是同一个值',
      linear: linear(7),
    },
    [
      { k: 'a[1][4]', v: '= a[4][1]' },
      { k: 'k', v: '7' },
    ],
  )

  return r.frames
}

/* ==================== 压缩存储-三角矩阵 ==================== */
const triCode = [
  '// 上三角矩阵：只存上三角，下三角全为常数 c',
  '// i、j 从 1 开始，B 从 0 开始，长度 n(n+1)/2 + 1（多一个放常数）',
  '',
  'int GetTri(int i, int j) {',
  '    if (i <= j)                                     // 上三角',
  '        return B[(i - 1) * n - (i - 1) * i / 2 + j - 1];',
  '    return B[n * (n + 1) / 2];                  // 常数区',
  '}',
]

function buildTri() {
  const r = recorder()
  const n = 4

  const rowStart = (i) => ((i - 1) * (2 * n - i + 2)) / 2
  const index = (i, j) => (i <= j ? rowStart(i) + (j - i) : (n * (n + 1)) / 2)
  const cells = (hi, hj) =>
    mkCells(n, n, (i, j) => ({
      v: i <= j ? (i + 1) * 10 + (j + 1) : 0,
      state: hi !== null && i + 1 === hi && j + 1 === hj ? 'on' : i <= j ? 'hi' : 'dim',
    }))

  // 上三角按行铺：k = (i-1)*n - (i-1)*i/2 + j - 1，末尾再补一个常数位
  const linear = (k, last = k) => {
    const out = []
    for (let i = 1; i <= n; i += 1) {
      for (let j = i; j <= n; j += 1) {
        const pos = index(i, j)
        out.push({ i: pos, v: i * 10 + j, on: pos >= k && pos <= last })
      }
    }
    const cPos = (n * (n + 1)) / 2
    out.push({ i: cPos, v: 0, on: cPos === k })
    return out
  }

  r.add(
    1,
    `上三角矩阵的上三角部分是有效数据，下三角全是同一个常数。所以只存上三角 ${(n * (n + 1)) / 2} 个加 1 个常数位。`,
    {
      kind: 'matrix',
      rows: n,
      cols: n,
      cells: cells(null, null),
      rowLabels: ['1', '2', '3', '4'],
      colLabels: ['1', '2', '3', '4'],
      note: '左下角的 0 全部相同，只留一个常数位',
      linear: linear(-1),
    },
    [
      { k: 'n', v: String(n) },
      { k: '空间', v: `${(n * (n + 1)) / 2 + 1}` },
    ],
  )

  ;[
    [1, 3],
    [2, 4],
    [4, 1],
  ].forEach(([i, j]) => {
    const up = i <= j
    const k = index(i, j)
    r.add(
      up ? 5 : 6,
      up
        ? `取 a[${i}][${j}]：在上三角，按行累加 k = ${k}。`
        : `取 a[${i}][${j}]：在下三角，直接读常数位 B[${k}] = 0。`,
      {
        kind: 'matrix',
        rows: n,
        cols: n,
        cells: cells(i, j),
        rowLabels: ['1', '2', '3', '4'],
        colLabels: ['1', '2', '3', '4'],
        note: up ? `a[${i}][${j}] → B[${k}]` : `下三角 → B[${k}] = 0`,
        linear: linear(k),
      },
      [
        { k: '位置', v: up ? '上三角' : '下三角' },
        { k: 'k', v: String(k) },
      ],
    )
  })

  /* ---------- 逐行压入：看清 k 是怎么一行一行累加出来的 ---------- */
  for (let i = 1; i <= n; i += 1) {
    const from = rowStart(i)
    const cnt = n - i + 1
    r.add(
      5,
      `铺第 ${i} 行：这一行有 ${cnt} 个元素（第 ${i} 列到第 ${n} 列），它们的下标从 ${from} 连续排到 ${from + cnt - 1}。前面 ${i - 1} 行一共占了 ${from} 个位置，所以这一行的起点就是 ${from}。`,
      {
        kind: 'matrix',
        rows: n,
        cols: n,
        cells: mkCells(n, n, (ri, cj) => ({
          v: ri <= cj ? (ri + 1) * 10 + (cj + 1) : 0,
          state: ri + 1 === i && cj >= ri ? 'on' : ri <= cj ? 'hi' : 'dim',
        })),
        rowLabels: ['1', '2', '3', '4'],
        colLabels: ['1', '2', '3', '4'],
        note: `第 ${i} 行压入 B[${from} … ${from + cnt - 1}]`,
        linear: linear(from, from + cnt - 1),
      },
      [
        { k: '当前行', v: String(i) },
        { k: '行起点', v: String(from) },
        { k: '本行元素', v: String(cnt) },
      ],
    )
  }

  /* ---------- 反推：给 k 求 i、j ---------- */
  const sample = 5
  let ri = 1
  let acc = 0
  while (acc + (n - ri + 1) <= sample) {
    acc += n - ri + 1
    ri += 1
  }
  const rj = ri + (sample - acc)
  r.add(
    5,
    `考试常考反推：已知存进 B[${sample}]，问对应矩阵的哪一行哪一列？做法是从第 1 行开始减，减掉 ${ri - 1} 行（共 ${acc} 个）还剩 ${sample - acc}，落在第 ${ri} 行，再往后数 ${sample - acc} 个就是第 ${rj} 列。`,
    {
      kind: 'matrix',
      rows: n,
      cols: n,
      cells: cells(ri, rj),
      rowLabels: ['1', '2', '3', '4'],
      colLabels: ['1', '2', '3', '4'],
      note: `B[${sample}] 反推 → a[${ri}][${rj}]`,
      linear: linear(sample),
      reverseMapping: true,
    },
    [
      { k: 'k', v: String(sample) },
      { k: '反推', v: `a[${ri}][${rj}]` },
    ],
  )

  return r.frames
}

/* ==================== 压缩存储-三对角矩阵 ==================== */
const triDiagCode = [
  '// 三对角矩阵：只有主对角线和上下各一条对角线非零',
  '// i、j 和 B 均从 1 开始，共 3n - 2 个非零元素',
  '',
  'int GetTriD(int i, int j) {',
  '    if (abs(i - j) > 1) return 0;          // 三条带之外全是 0',
  '    return B[2 * i + j - 2];               // 按行压缩，k = 2i + j - 2',
  '}',
]

function buildTriDiag() {
  const r = recorder()
  const n = 5

  const cells = (hi, hj) =>
    mkCells(n, n, (i, j) => ({
      v: Math.abs(i - j) > 1 ? 0 : (i + 1) * 10 + (j + 1),
      state:
        hi !== null && i + 1 === hi && j + 1 === hj ? 'on' : Math.abs(i - j) <= 1 ? 'hi' : 'dim',
    }))

  // k = 2i + j - 2（i、j 从 1 起），共 3n-2 个
  const linear = (k) => {
    const out = []
    for (let i = 1; i <= n; i += 1) {
      for (let j = Math.max(1, i - 1); j <= Math.min(n, i + 1); j += 1) {
        const pos = 2 * i + j - 2
        out.push({ i: pos, v: i * 10 + j, on: pos === k })
      }
    }
    return out
  }

  r.add(
    1,
    `三对角矩阵只有 a[i][i-1]、a[i][i]、a[i][i+1] 三条线非零，共 3×${n} − 2 = ${3 * n - 2} 个。其余全是 0，一个都不用存。`,
    {
      kind: 'matrix',
      rows: n,
      cols: n,
      cells: cells(null, null),
      rowLabels: ['1', '2', '3', '4', '5'],
      colLabels: ['1', '2', '3', '4', '5'],
      note: '只有中间三条带是数据',
      linear: linear(-1),
    },
    [
      { k: 'n', v: String(n) },
      { k: '非零个数', v: String(3 * n - 2) },
    ],
  )

  ;[
    [2, 2],
    [3, 4],
    [4, 3],
  ].forEach(([i, j]) => {
    const k = 2 * i + j - 2
    r.add(
      5,
      `取 a[${i}][${j}]：|${i}−${j}| ≤ 1 在带内，k = 2*${i} + ${j} − 2 = ${k}。`,
      {
        kind: 'matrix',
        rows: n,
        cols: n,
        cells: cells(i, j),
        rowLabels: ['1', '2', '3', '4', '5'],
        colLabels: ['1', '2', '3', '4', '5'],
        note: `a[${i}][${j}] → B[${k}]`,
        linear: linear(k),
      },
      [
        { k: 'i,j', v: `${i},${j}` },
        { k: 'k', v: String(k) },
      ],
    )
  })

  r.add(
    4,
    '带外的元素（比如 a[1][4]）连算都不用算，直接返回 0。压缩存储的关键就是：先判在不在存储范围内，再套公式。',
    {
      kind: 'matrix',
      rows: n,
      cols: n,
      cells: mkCells(n, n, (i, j) => ({
        v: Math.abs(i - j) > 1 ? 0 : (i + 1) * 10 + (j + 1),
        state: i === 0 && j === 3 ? 'on' : Math.abs(i - j) <= 1 ? 'hi' : 'dim',
      })),
      rowLabels: ['1', '2', '3', '4', '5'],
      colLabels: ['1', '2', '3', '4', '5'],
      note: 'a[1][4]：|1−4| = 3 > 1，直接返回 0',
      linear: linear(-1),
    },
    [{ k: 'a[1][4]', v: '0' }],
  )

  return r.frames
}

/* ==================== 稀疏矩阵-三元组 ==================== */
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
    def: [],
    input: '',
    noInput: true,
    build: () => buildStore(),
  },
  'matrix-symmetric': {
    code: symCode,
    def: [],
    input: '',
    noInput: true,
    build: () => buildSym(),
  },
  'matrix-triangle': {
    code: triCode,
    def: [],
    input: '',
    noInput: true,
    build: () => buildTri(),
  },
  'matrix-tridiagonal': {
    code: triDiagCode,
    def: [],
    input: '',
    noInput: true,
    build: () => buildTriDiag(),
  },
  'matrix-sparse': {
    code: sparseCode,
    canvas: 'sparse',
    def: [0, 12, 0, 0, 0, 0, 0, 0, 7, 0, -3, 0, 0, 0, 0, 0, 0, 0, 0, 9],
    build: buildSparse,
  },
}
