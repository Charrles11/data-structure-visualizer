/**
 * 串 · 2 个：朴素模式匹配 / KMP
 */
import { recorder } from './_util'

const TEXT = 'ABABABCABAB'
const PAT = 'ABABC'

/* ==================== 朴素模式匹配 ==================== */
const naiveCode = [
  '// 朴素匹配：失配时主串指针 i 回溯',
  'int Index(char S[], char T[]) {',
  '    int i = 0, j = 0;',
  '    while (i < S.length && j < T.length) {',
  '        if (S[i] == T[j]) { i++; j++; }   // 相等，两个都后移',
  '        else {',
  '            i = i - j + 1;                // i 退回本轮起点的下一位',
  '            j = 0;                        // j 从头再来',
  '        }',
  '    }',
  '    if (j >= T.length) return i - T.length;  // 匹配成功',
  '    return -1;',
  '}',
]

function buildNaive() {
  const r = recorder()
  let i = 0
  let j = 0
  let compare = 0

  const st = (extra = {}) => ({
    kind: 'string',
    text: TEXT,
    pattern: PAT,
    ti: i,
    pi: j,
    matched: Array.from({ length: j }, (_, k) => k),
    ...extra,
  })

  r.add(
    2,
    `主串 ${TEXT}，模式串 ${PAT}。朴素匹配的思路最直白：从头开始一个一个比，对不上就整个窗口右移一位。`,
    st(),
    [
      { k: 'i', v: '0' },
      { k: 'j', v: '0' },
      { k: '比较次数', v: '0' },
    ],
  )

  let guard = 0
  while (i < TEXT.length && j < PAT.length && guard++ < 60) {
    if (TEXT[i] === PAT[j]) {
      compare += 1
      r.add(4, `S[${i}] = '${TEXT[i]}' 与 T[${j}] = '${PAT[j]}' 相等，i、j 同时后移。`, st(), [
        { k: 'i', v: String(i) },
        { k: 'j', v: String(j) },
        { k: '比较次数', v: String(compare) },
      ])
      i += 1
      j += 1
    } else {
      compare += 1
      r.add(
        7,
        `S[${i}] = '${TEXT[i]}' ≠ T[${j}] = '${PAT[j]}'，失配。i 退回本轮起点 ${i - j} 的下一位 = ${i - j + 1}，j 归零。`,
        st({
          fail: { ti: i, pi: j },
        }),
        [
          { k: 'i', v: `${i} → ${i - j + 1}` },
          { k: 'j', v: `${j} → 0` },
          { k: '比较次数', v: String(compare) },
        ],
      )
      i = i - j + 1
      j = 0
    }
  }

  r.add(
    10,
    `匹配成功，模式串起点是 ${i - PAT.length}。总共比了 ${compare} 次——注意开头那几次失配，主串指针被迫退回去重比，这就是朴素算法的浪费。`,
    st({
      matched: PAT.split('').map((_, k) => k),
    }),
    [
      { k: '起点', v: String(i - PAT.length) },
      { k: '比较次数', v: String(compare) },
    ],
  )

  return r.frames
}

/* ==================== KMP ==================== */
const kmpCode = [
  '// KMP：失配时 i 不回溯，只把 j 退到 next[j]',
  'void GetNext(char T[], int m, int next[]) {',
  '    int i = 0, j = -1;',
  '    next[0] = -1;',
  '    while (i < m - 1) {',
  '        if (j == -1 || T[i] == T[j]) next[++i] = ++j;',
  '        else j = next[j];',
  '    }',
  '}',
  '',
  'int Index_KMP(char S[], int n, char T[], int m, int next[]) {',
  '    int i = 0, j = 0;',
  '    while (i < n && j < m) {',
  '        if (j == -1 || S[i] == T[j]) {',
  '            i++; j++;',
  '        }',
  '        else j = next[j];               // 只退 j，i 不动',
  '    }',
  '    if (j >= m) return i - m;',
  '    return -1;',
  '}',
]

function calcNext(p) {
  const next = [-1]
  let i = 0
  let j = -1
  while (i < p.length - 1) {
    if (j === -1 || p[i] === p[j]) {
      i += 1
      j += 1
      next[i] = j
    } else {
      j = next[j]
    }
  }
  return next
}

function buildKmp() {
  const r = recorder()
  const next = calcNext(PAT)
  let i = 0
  let j = 0
  let compare = 0
  // 每帧记录语句执行后的指针。失配位置单独保留，避免把旧下标画到新窗口。
  const snapshot = (note, extra = {}) => ({
    kind: 'string',
    text: TEXT,
    pattern: PAT,
    ti: i,
    pi: j,
    next,
    note,
    matched: Array.from({ length: Math.max(j, 0) }, (_, k) => k),
    ...extra,
  })
  const variables = () => [
    { k: 'i', v: String(i) },
    { k: 'j', v: String(j) },
    { k: '比较次数', v: String(compare) },
  ]

  r.add(
    1,
    `先对模式串 ${PAT} 计算 next 数组 [${next.join(', ')}]。失配时，next[j] 指出模式串接下来要比较的下标，-1 表示需要跳过当前主串字符。`,
    snapshot('预处理模式串，计算 next 表'),
    [{ k: 'next', v: next.join(',') }],
  )
  r.add(11, '从两个字符串的下标 0 开始匹配。', snapshot('i = 0，j = 0'), variables())

  while (i < TEXT.length && j < PAT.length) {
    const ti = i
    const pi = j
    if (j !== -1) compare += 1
    if (j === -1 || TEXT[i] === PAT[j]) {
      i += 1
      j += 1
      const reason =
        pi === -1 ? 'j = -1，跳过当前字符，不比较' : `S[${ti}] 与 T[${pi}] 相等，都是 '${TEXT[ti]}'`
      const move = `i 从 ${ti} 到 ${i}，j 从 ${pi} 到 ${j}`
      r.add(14, `${reason}。${move}。`, snapshot(move), variables())
    } else {
      j = next[pi]
      const move = `i 保持 ${i}，j 从 ${pi} 退到 next[${pi}] = ${j}`
      r.add(
        16,
        `S[${ti}] = '${TEXT[ti]}' ≠ T[${pi}] = '${PAT[pi]}'，失配。${move}。${j > 0 ? '复用已匹配的前缀 ' + PAT.slice(0, j) + '。' : ''}`,
        snapshot(move, { fail: { ti, pi }, nextOn: pi }),
        variables(),
      )
    }
  }

  if (j === PAT.length) {
    const start = i - j
    r.add(
      18,
      `匹配成功，起点 ${start}。共比较 ${compare} 次，主串指针没有回退。`,
      snapshot(`起点 i - m = ${start}`),
      [...variables(), { k: '起点', v: String(start) }],
    )
  } else {
    r.add(19, '主串已遍历完，未匹配到完整模式串。', snapshot('返回 -1'), variables())
  }
  return r.frames
}

export const stringDemos = {
  'string-naive': {
    code: naiveCode,
    def: [],
    input: '',
    noInput: true,
    build: () => buildNaive(),
  },
  'string-kmp': {
    code: kmpCode,
    def: [],
    input: '',
    noInput: true,
    build: () => buildKmp(),
  },
}
