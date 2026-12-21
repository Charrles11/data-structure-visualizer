import { toPlayerFrames } from '../workbench/track.ts'
import { createKmpSteps, kmpDefaultSample, kmpPresets, parseKmpInput } from './kmp.ts'
import type { KmpAnchor, KmpInput, KmpSnapshot, KmpStep } from './kmp'

export { kmpDefaultSample, kmpPresets, parseKmpInput }

// 沿用基础演示 string.js 的 C 源码清单，不修改原文件。
export const kmpCode = [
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
] as const

export const kmpAnchorLines = {
  'kmp.init': 0,
  'kmp.nextInit': 3,
  'kmp.nextCompare': 5,
  'kmp.nextWrite': 5,
  'kmp.nextFallback': 6,
  'kmp.matchInit': 11,
  'kmp.matchCompare': 13,
  'kmp.matchAdvance': 14,
  'kmp.matchResetAdvance': 14,
  'kmp.matchFallback': 16,
  'kmp.matchFound': 18,
  'kmp.matchNotFound': 19,
} as const satisfies Record<KmpAnchor, number>

function buildNote(step: KmpStep) {
  const { action, snapshot } = step
  if (action.kind === 'init') return `主串 ${snapshot.text}，模式串 ${snapshot.pattern}`
  if (snapshot.phase === 'next') {
    if (action.kind === 'nextWrite') {
      return `求 next：写入 next[${action.index}] = ${action.value}（i = ${snapshot.nextI}，j = ${snapshot.nextJ}）`
    }
    if (action.kind === 'nextFallback') {
      return `求 next：j 从 ${action.fromJ} 退到 next[${action.fromJ}] = ${action.toJ}`
    }
    return `求 next：i = ${snapshot.nextI}，j = ${snapshot.nextJ}`
  }
  if (action.kind === 'matchFound') return `匹配成功：起点 i - m = ${action.startIndex}`
  if (action.kind === 'matchNotFound') return '匹配失败：返回 -1'
  if (action.kind === 'matchFallback') {
    return `失配回退：i 保持 ${action.i}，j 从 ${action.fromJ} 退到 ${action.toJ}`
  }
  return `匹配阶段：i = ${snapshot.matchI}，j = ${snapshot.matchJ}，对齐起点 ${snapshot.alignment}`
}

function toState(step: KmpStep) {
  const { snapshot } = step
  const inMatch = snapshot.phase === 'match'
  const ti = inMatch ? snapshot.matchI : 0
  const pi = inMatch ? snapshot.matchJ : 0

  return {
    // 兼容现有 CvString.vue 读取的字段
    kind: 'string' as const,
    text: snapshot.text,
    pattern: snapshot.pattern,
    ti,
    pi,
    matched: inMatch ? Array.from({ length: snapshot.matchedLength }, (_, index) => index) : [],
    fail: snapshot.failPair ? { ...snapshot.failPair } : null,
    next: snapshot.next.map((value) => (value === null ? '—' : value)),
    ...(snapshot.activeNextIndex !== null ? { nextOn: snapshot.activeNextIndex } : {}),
    note: buildNote(step),

    // 扩展教学轨迹字段（供后续画布增强消费）
    phase: snapshot.phase,
    alignment: snapshot.alignment,
    textIds: [...snapshot.textIds],
    patternIds: [...snapshot.patternIds],
    nextI: snapshot.nextI,
    nextJ: snapshot.nextJ,
    nextValues: [...snapshot.next],
    nextComparisons: snapshot.nextComparisons,
    matchComparisons: snapshot.matchComparisons,
    comparePair: snapshot.comparePair ? { ...snapshot.comparePair } : null,
    foundIndex: snapshot.foundIndex,
  }
}

function toVars(snapshot: KmpSnapshot) {
  const vars: { k: string; v: string | number }[] = [
    { k: '阶段', v: snapshot.phase === 'next' ? '求 next' : '主串匹配' },
    { k: 'i', v: snapshot.phase === 'next' ? snapshot.nextI : snapshot.matchI },
    { k: 'j', v: snapshot.phase === 'next' ? snapshot.nextJ : snapshot.matchJ },
    { k: '对齐起点', v: snapshot.phase === 'match' ? snapshot.alignment : '—' },
    { k: 'next 比较', v: snapshot.nextComparisons },
    { k: '匹配比较', v: snapshot.matchComparisons },
  ]
  if (snapshot.foundIndex !== null) {
    vars.push({
      k: '匹配结果',
      v: snapshot.foundIndex >= 0 ? `起点 ${snapshot.foundIndex}` : '未找到 (-1)',
    })
  }
  return vars
}

export type KmpBuildInput = KmpInput | readonly [string, string] | readonly string[] | string

function build(input: KmpBuildInput = kmpDefaultSample) {
  const parsed = parseKmpInput(input)
  if ('error' in parsed) throw new RangeError(parsed.error)
  return toPlayerFrames(createKmpSteps(parsed), {
    anchorLines: kmpAnchorLines,
    toState,
    toVars: (step) => toVars(step.snapshot),
  })
}

export type KmpPlayerFrame = ReturnType<typeof build>[number]

export const kmpWorkbenchDemo = {
  code: [...kmpCode],
  // 采用 [text, pattern] 二元数组，兼容现有 buildSteps 与 player.load 的数组传参约定。
  def: [kmpDefaultSample.text, kmpDefaultSample.pattern] as readonly [string, string],
  input: `${kmpDefaultSample.text}, ${kmpDefaultSample.pattern}`,
  presets: kmpPresets,
  parseInput: parseKmpInput,
  build,
}
