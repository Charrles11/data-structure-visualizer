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

  r.add(2, `主串 ${TEXT}，模式串 ${PAT}。朴素匹配的思路最直白：从头开始一个一个比，对不上就整个窗口右移一位。`, st(), [
    { k: 'i', v: '0' },
    { k: 'j', v: '0' },
    { k: '比较次数', v: '0' },
  ])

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
      r.add(7, `S[${i}] = '${TEXT[i]}' ≠ T[${j}] = '${PAT[j]}'，失配。i 退回本轮起点 ${i - j} 的下一位 = ${i - j + 1}，j 归零。`, st({
        fail: { ti: i, pi: j },
      }), [
        { k: 'i', v: `${i} → ${i - j + 1}` },
        { k: 'j', v: `${j} → 0` },
        { k: '比较次数', v: String(compare) },
      ])
      i = i - j + 1
      j = 0
    }
  }

  r.add(10, `匹配成功，模式串起点是 ${i - PAT.length}。总共比了 ${compare} 次——注意开头那几次失配，主串指针被迫退回去重比，这就是朴素算法的浪费。`, st({
    matched: PAT.split('').map((_, k) => k),
  }), [
    { k: '起点', v: String(i - PAT.length) },
    { k: '比较次数', v: String(compare) },
  ])

  return r.frames
}

/* ==================== KMP ==================== */
const kmpCode = [
  '// KMP：失配时 i 不回溯，只把 j 退到 next[j]',
  'void GetNext(char T[], int next[]) {',
  '    int i = 0, j = -1;',
  '    next[0] = -1;',
  '    while (i < T.length - 1) {',
  '        if (j == -1 || T[i] == T[j]) next[++i] = ++j;',
  '        else j = next[j];',
  '    }',
  '}',
  '',
  'int Index_KMP(char S[], char T[], int next[]) {',
  '    int i = 0, j = 0;',
  '    while (i < S.length && j < T.length) {',
  '        if (j == -1 || S[i] == T[j]) { i++; j++; }',
  '        else j = next[j];               // 只退 j，i 不动',
  '    }',
  '    if (j >= T.length) return i - T.length;',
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

  r.add(1, `模式串 ${PAT} 的 next 数组是 [${next.join(', ')}]。它的含义是：第 j 位失配时，前面已经有一段自力更生的重复前缀，不用从头比。`, {
    kind: 'string',
    text: TEXT,
    pattern: PAT,
    ti: 0,
    pi: 0,
    matched: [],
    next,
    note: 'next[j] = 失配时 j 该退到的位置',
  }, [{ k: 'next', v: next.join(',') }])

  let i = 0
  let j = 0
  let compare = 0
  const st = (extra = {}) => ({
    kind: 'string',
    text: TEXT,
    pattern: PAT,
    ti: i,
    pi: j,
    matched: Array.from({ length: Math.max(j, 0) }, (_, k) => k),
    next,
    nextOn: Math.max(j, 0),
    ...extra,
  })

  r.add(13, '开始匹配。i 只管往前，永远不回头——这是 KMP 和朴素算法的唯一本质区别。', st(), [
    { k: 'i', v: '0' },
    { k: 'j', v: '0' },
    { k: '比较次数', v: '0' },
  ])

  let guard = 0
  while (i < TEXT.length && j < PAT.length && guard++ < 60) {
    if (TEXT[i] === PAT[j]) {
      compare += 1
      r.add(14, `S[${i}] = '${TEXT[i]}' 与 T[${j}] = '${PAT[j]}' 相等，两个都后移。`, st(), [
        { k: 'i', v: String(i) },
        { k: 'j', v: String(j) },
        { k: '比较次数', v: String(compare) },
      ])
      i += 1
      j += 1
    } else {
      compare += 1
      const back = next[j]
      if (back < 0) {
        r.add(15, `S[${i}] = '${TEXT[i]}' ≠ T[${j}] = '${PAT[j]}'，而 next[${j}] = -1。这意味着模式串连首字符都对不上，i 后移一位，j 归零。`, st({
          fail: { ti: i, pi: j },
        }), [
          { k: 'next[j]', v: '-1' },
          { k: '比较次数', v: String(compare) },
        ])
        i += 1
        j = 0
      } else {
        r.add(15, `S[${i}] = '${TEXT[i]}' ≠ T[${j}] = '${PAT[j]}'，失配。i 不动，j 退到 next[${j}] = ${back}。已经比过的 ${back} 个字符被直接复用。`, st({
          fail: { ti: i, pi: j },
        }), [
          { k: 'i', v: `${i}（不动）` },
          { k: 'j', v: `${j} → ${back}` },
          { k: '比较次数', v: String(compare) },
        ])
        j = back
      }
    }
  }

  r.add(16, `匹配成功，起点 ${i - PAT.length}。总共比了 ${compare} 次，而且 i 一次都没退过。主串越长，这个差距越明显。`, st({
    matched: PAT.split('').map((_, k) => k),
  }), [
    { k: '起点', v: String(i - PAT.length) },
    { k: '比较次数', v: String(compare) },
    { k: 'i 回溯', v: '0 次' },
  ])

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
