/**
 * 串 · 2 个：朴素模式匹配 / KMP
 */
import { recorder } from './_util'

import { stringFields } from './lessonFields'

const naiveCode = [
  '// 朴素匹配：失配时主串指针 i 回溯',
  'int Index(const char S[], int n, const char T[], int m) {',
  '    int i = 0, j = 0;',
  '    while (i < n && j < m) {',
  '        if (S[i] == T[j]) { i++; j++; }',
  '        else {',
  '            i = i - j + 1; j = 0;  // 从下一个起点重试',
  '        }',
  '    }',
  '    if (j == m) return i - m;',
  '    return -1;',
  '}',
]

function buildNaive(text, pattern) {
  const r = recorder()
  let i = 0,
    j = 0,
    count = 0
  const record = (line, desc, fail, result) =>
    r.add(
      line,
      desc,
      {
        kind: 'string',
        text,
        pattern,
        ti: i,
        pi: j,
        fail,
        matched: Array.from({ length: j }, (_, k) => k),
      },
      [
        { k: 'i', v: String(i) },
        { k: 'j', v: String(j) },
        { k: '比较次数', v: String(count) },
        ...(result === undefined ? [] : [{ k: '返回值', v: String(result) }]),
      ],
    )
  record(2, `主串 ${text}，模式串 ${pattern}。从下标 0 开始，失配时窗口右移一位。`)
  while (i < text.length && j < pattern.length) {
    const ti = i,
      pi = j
    count++
    if (text[i] === pattern[j]) {
      i++
      j++
      record(4, `S[${ti}] 与 T[${pi}] 相等，都是 '${text[ti]}'。i 前进到 ${i}，j 前进到 ${j}。`)
    } else {
      i = ti - pi + 1
      j = 0
      record(
        6,
        `S[${ti}] = '${text[ti]}' ≠ T[${pi}] = '${pattern[pi]}'，失配。起点从 ${ti - pi} 移到 ${i}，i = ${i}，j 归零。`,
        { ti, pi },
      )
    }
  }
  if (j === pattern.length)
    record(9, `匹配成功，起点 i − m = ${i - j}，共比较 ${count} 次。`, undefined, i - j)
  else record(10, `主串已扫描完，未匹配到完整模式串，共比较 ${count} 次，返回 -1。`, undefined, -1)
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

function buildKmp(TEXT, PAT) {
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
    r.add(19, '主串已遍历完，未匹配到完整模式串，返回 -1。', snapshot('返回 -1'), [
      ...variables(),
      { k: '返回值', v: '-1' },
    ])
  }
  return r.frames
}

// 整条轨迹共用坐标系。模式串在主串末尾失配时也应完整显示。
function aligned(build) {
  return stringFields((text, pattern) => {
    const frames = build(text, pattern)
    const columns = Math.max(
      text.length,
      ...frames.map(({ state }) => state.ti - state.pi + pattern.length),
    )
    for (const { state } of frames) state.columns = columns
    return frames
  })
}

export const stringDemos = {
  'string-naive': {
    code: naiveCode,
    ...aligned(buildNaive),
  },
  'string-kmp': {
    code: kmpCode,
    ...aligned(buildKmp),
  },
}
