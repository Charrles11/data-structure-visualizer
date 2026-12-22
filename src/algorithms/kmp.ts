import type { AlgorithmStep } from './step'

/**
 * KMP 字符串匹配的教学轨迹（纯函数，不依赖 DOM）。
 * 覆盖 GetNext 与 Index_KMP 两个阶段，语义与基础演示的 kmpCode 逐行一致：
 *   - next 下标从 0 开始，next[0] = -1；
 *   - 匹配失配时仅回退 j = next[j]，主串指针 i 绝不回溯；
 *   - 匹配成功返回 i - m，失败返回 -1。
 */

export const kmpRules = {
  minTextLength: 1,
  maxTextLength: 20,
  minPatternLength: 1,
  maxPatternLength: 8,
} as const

export interface KmpInput {
  readonly text: string
  readonly pattern: string
}

export interface KmpPreset extends KmpInput {
  readonly id: string
  readonly label: string
  readonly description: string
}

export const kmpDefaultSample: KmpInput = {
  text: 'ABABABCABAB',
  pattern: 'ABABC',
}

export const kmpPresets: readonly KmpPreset[] = [
  {
    id: 'default',
    label: '经典失配复用',
    description: '默认样例，在下标 4 失配后 j 退到 2 复用前缀 AB，最终匹配于下标 2。',
    text: 'ABABABCABAB',
    pattern: 'ABABC',
  },
  {
    id: 'not-found',
    label: '匹配失败',
    description: '主串始终缺少结尾字符 C，展示多次失配回退后返回 -1。',
    text: 'ABABABABAB',
    pattern: 'ABABC',
  },
  {
    id: 'next-multi-fallback',
    label: 'next 多次回退',
    description: '求 next 时在 B 处连续回退多次（3→2→1→0→-1），匹配阶段也有回退。',
    text: 'AAAAABAAAABA',
    pattern: 'AAAABA',
  },
] as const

export const kmpAnchors = [
  'kmp.init',
  'kmp.nextInit',
  'kmp.nextCompare',
  'kmp.nextWrite',
  'kmp.nextFallback',
  'kmp.matchInit',
  'kmp.matchCompare',
  'kmp.matchAdvance',
  'kmp.matchResetAdvance',
  'kmp.matchFallback',
  'kmp.matchFound',
  'kmp.matchNotFound',
] as const

export type KmpAnchor = (typeof kmpAnchors)[number]

export type KmpParseResult = KmpInput | { readonly error: string }

function validateUppercaseString(
  raw: unknown,
  label: string,
  minLen: number,
  maxLen: number,
): { readonly value: string } | { readonly error: string } {
  if (typeof raw !== 'string') return { error: `${label}必须是字符串。` }
  const value = raw.trim()
  if (value.length < minLen) {
    return { error: `${label}不能为空，需输入 ${minLen}–${maxLen} 个大写字母（A–Z）。` }
  }
  for (let index = 0; index < value.length; index += 1) {
    const ch = value[index]
    if (ch < 'A' || ch > 'Z') {
      const position = index + 1
      if (ch >= 'a' && ch <= 'z') {
        return { error: `${label}第 ${position} 个字符「${ch}」是小写字母，只允许大写字母 A–Z。` }
      }
      if (ch >= '0' && ch <= '9') {
        return { error: `${label}第 ${position} 个字符「${ch}」是数字，只允许大写字母 A–Z。` }
      }
      return { error: `${label}第 ${position} 个字符「${ch}」不是大写字母，只允许 A–Z。` }
    }
  }
  if (value.length > maxLen) {
    return { error: `${label}长度不能超过 ${maxLen} 个字符，当前有 ${value.length} 个。` }
  }
  return { value }
}

/**
 * 解析 KMP 输入，支持三种调用方式：
 *   1. parseKmpInput(text, pattern)
 *   2. parseKmpInput({ text, pattern })
 *   3. parseKmpInput('ABABABCABAB, ABABC')（逗号或空白分隔的两段字符串）
 * 返回 { text, pattern } 或 { error }，绝不抛异常。
 */
export function parseKmpInput(first: unknown, second?: unknown): KmpParseResult {
  let rawText: unknown
  let rawPattern: unknown

  if (second !== undefined) {
    rawText = first
    rawPattern = second
  } else if (first && typeof first === 'object' && !Array.isArray(first)) {
    const pair = first as { text?: unknown; pattern?: unknown }
    rawText = pair.text
    rawPattern = pair.pattern
  } else if (Array.isArray(first)) {
    if (first.length !== 2) {
      return { error: '请提供主串和模式串两项字符串。' }
    }
    rawText = first[0]
    rawPattern = first[1]
  } else if (typeof first === 'string') {
    const trimmed = first.trim()
    if (!trimmed) {
      return { error: '请输入主串和模式串（用逗号或空格分隔）。' }
    }
    const groups = trimmed.split(/[,，、;；|]/u).map((part) => part.trim())
    if (groups.length > 2 || (groups.length === 2 && groups.includes(''))) {
      return { error: '分隔符两侧都需要填写字符串：左侧为主串，右侧为模式串。' }
    }
    if (groups.length === 2) {
      rawText = groups[0]
      rawPattern = groups[1]
    } else {
      const parts = trimmed.split(/\s+/u)
      if (parts.length !== 2) {
        return { error: '请用逗号或空格分隔主串与模式串，例如 ABABABCABAB, ABABC。' }
      }
      rawText = parts[0]
      rawPattern = parts[1]
    }
  } else {
    return { error: '请输入主串和模式串。' }
  }

  const textResult = validateUppercaseString(
    rawText,
    '主串',
    kmpRules.minTextLength,
    kmpRules.maxTextLength,
  )
  if ('error' in textResult) return textResult

  const patternResult = validateUppercaseString(
    rawPattern,
    '模式串',
    kmpRules.minPatternLength,
    kmpRules.maxPatternLength,
  )
  if ('error' in patternResult) return patternResult

  if (patternResult.value.length > textResult.value.length) {
    return {
      error: `模式串长度（${patternResult.value.length}）不能大于主串长度（${textResult.value.length}）。`,
    }
  }

  return { text: textResult.value, pattern: patternResult.value }
}

export type KmpPhase = 'next' | 'match'

export interface KmpCharPair {
  readonly ti: number
  readonly pi: number
  readonly textChar: string
  readonly patternChar: string
  readonly equal: boolean
}

export interface KmpSnapshot {
  readonly phase: KmpPhase
  readonly text: string
  readonly pattern: string
  /** 主串每个字符的稳定 ID（t0, t1, …）。 */
  readonly textIds: readonly string[]
  /** 模式串每个字符的稳定 ID（p0, p1, …）。 */
  readonly patternIds: readonly string[]
  /** 已求出的 next 值，尚未计算的位置为 null。 */
  readonly next: readonly (number | null)[]
  /** GetNext 阶段的扫描指针 i。 */
  readonly nextI: number
  /** GetNext 阶段的前缀指针 j（可为 -1）。 */
  readonly nextJ: number
  /** Index_KMP 阶段的主串指针 i。 */
  readonly matchI: number
  /** Index_KMP 阶段的模式串指针 j（可为 -1）。 */
  readonly matchJ: number
  /** 本步模式串相对主串的对齐起点 i - j（求 next 阶段为 0）。 */
  readonly alignment: number
  /** 当前已匹配的模式串前缀长度。 */
  readonly matchedLength: number
  /** 求 next 阶段的字符比较次数。 */
  readonly nextComparisons: number
  /** 匹配阶段的字符比较次数。 */
  readonly matchComparisons: number
  /** 当前正在比较的字符对（匹配阶段）。 */
  readonly comparePair: KmpCharPair | null
  /** 失配位置（用于高亮提示）。 */
  readonly failPair: { readonly ti: number; readonly pi: number } | null
  /** 当前读取或写入的 next 下标。 */
  readonly activeNextIndex: number | null
  /** 匹配结果：找到时为起点下标，失败时为 -1，进行中为 null。 */
  readonly foundIndex: number | null
}

export type KmpAction =
  | { readonly kind: 'init' }
  | { readonly kind: 'nextInit' }
  | {
      readonly kind: 'nextCompare'
      readonly i: number
      readonly j: number
      readonly leftChar: string
      readonly rightChar: string
      readonly equal: boolean
    }
  | {
      readonly kind: 'nextWrite'
      readonly index: number
      readonly value: number
      readonly fromReset: boolean
      readonly prevI: number
      readonly prevJ: number
    }
  | {
      readonly kind: 'nextFallback'
      readonly i: number
      readonly fromJ: number
      readonly toJ: number
    }
  | { readonly kind: 'startMatch'; readonly next: readonly number[] }
  | {
      readonly kind: 'matchCompare'
      readonly i: number
      readonly j: number
      readonly textChar: string
      readonly patternChar: string
      readonly equal: boolean
    }
  | {
      readonly kind: 'matchAdvance'
      readonly fromI: number
      readonly fromJ: number
      readonly toI: number
      readonly toJ: number
    }
  | {
      readonly kind: 'matchResetAdvance'
      readonly fromI: number
      readonly toI: number
      readonly toJ: number
    }
  | {
      readonly kind: 'matchFallback'
      readonly i: number
      readonly fromJ: number
      readonly toJ: number
      readonly nextUsedIndex: number
    }
  | {
      readonly kind: 'matchFound'
      readonly startIndex: number
      readonly comparisons: number
    }
  | {
      readonly kind: 'matchNotFound'
      readonly comparisons: number
    }

export type KmpStep = AlgorithmStep<KmpSnapshot, KmpAction>

export function createKmpSteps(input: KmpInput = kmpDefaultSample): KmpStep[] {
  const parsed = parseKmpInput(input.text, input.pattern)
  if ('error' in parsed) throw new RangeError(parsed.error)

  const { text, pattern } = parsed
  const n = text.length
  const m = pattern.length
  const textIds = Array.from({ length: n }, (_, index) => `t${index}`)
  const patternIds = Array.from({ length: m }, (_, index) => `p${index}`)
  const next: (number | null)[] = Array.from({ length: m }, () => null)

  let phase: KmpPhase = 'next'
  let nextI = 0
  let nextJ = -1
  let matchI = 0
  let matchJ = 0
  let nextComparisons = 0
  let matchComparisons = 0
  let comparePair: KmpCharPair | null = null
  let failPair: { ti: number; pi: number } | null = null
  let activeNextIndex: number | null = null
  let foundIndex: number | null = null

  const steps: KmpStep[] = []

  function snapshot(): KmpSnapshot {
    const alignment = phase === 'match' ? matchI - matchJ : 0
    const matchedLength = phase === 'match' ? Math.max(matchJ, 0) : 0
    return {
      phase,
      text,
      pattern,
      textIds: [...textIds],
      patternIds: [...patternIds],
      next: [...next],
      nextI,
      nextJ,
      matchI,
      matchJ,
      alignment,
      matchedLength,
      nextComparisons,
      matchComparisons,
      comparePair: comparePair ? { ...comparePair } : null,
      failPair: failPair ? { ...failPair } : null,
      activeNextIndex,
      foundIndex,
    }
  }

  function emit(
    action: KmpAction,
    codeAnchors: readonly KmpAnchor[],
    explanation: string,
    milestone?: { readonly label: string; readonly group?: string },
  ) {
    steps.push({
      snapshot: snapshot(),
      codeAnchors: [...codeAnchors],
      explanation,
      action,
      ...(milestone ? { milestone } : {}),
    })
  }

  // 第 0 步：完整初始状态
  emit(
    { kind: 'init' },
    ['kmp.init'],
    `主串 ${text}（长 ${n}），模式串 ${pattern}（长 ${m}）。先计算模式串的 next 数组，再进行不回溯匹配。`,
  )

  // 阶段一：GetNext
  next[0] = -1
  activeNextIndex = 0
  emit({ kind: 'nextInit' }, ['kmp.nextInit'], `初始化 i = 0、j = -1，并设哨兵 next[0] = -1。`)

  while (nextI < m - 1) {
    if (nextJ === -1) {
      const prevI = nextI
      const prevJ = nextJ
      nextI += 1
      nextJ += 1
      next[nextI] = nextJ
      activeNextIndex = nextI
      emit(
        { kind: 'nextWrite', index: nextI, value: nextJ, fromReset: true, prevI, prevJ },
        ['kmp.nextWrite'],
        `当前 j = -1，无需比较字符；执行 next[++i] = ++j，写入 next[${nextI}] = ${nextJ}。`,
      )
    } else {
      const leftChar = pattern[nextI]
      const rightChar = pattern[nextJ]
      const equal = leftChar === rightChar
      nextComparisons += 1
      activeNextIndex = null
      emit(
        { kind: 'nextCompare', i: nextI, j: nextJ, leftChar, rightChar, equal },
        ['kmp.nextCompare'],
        equal
          ? `比较 T[${nextI}] = '${leftChar}' 与 T[${nextJ}] = '${rightChar}'，相等，准备扩展公共前后缀。`
          : `比较 T[${nextI}] = '${leftChar}' 与 T[${nextJ}] = '${rightChar}'，不等，需按 next[${nextJ}] 回退 j。`,
      )
      if (equal) {
        const prevI = nextI
        const prevJ = nextJ
        nextI += 1
        nextJ += 1
        next[nextI] = nextJ
        activeNextIndex = nextI
        emit(
          { kind: 'nextWrite', index: nextI, value: nextJ, fromReset: false, prevI, prevJ },
          ['kmp.nextWrite'],
          `匹配延续，执行 next[++i] = ++j，写入 next[${nextI}] = ${nextJ}。`,
        )
      } else {
        const fromJ = nextJ
        const toJ = next[fromJ]!
        nextJ = toJ
        activeNextIndex = fromJ
        emit(
          { kind: 'nextFallback', i: nextI, fromJ, toJ },
          ['kmp.nextFallback'],
          `i 保持 ${nextI}，j 从 ${fromJ} 回退到 next[${fromJ}] = ${toJ}。`,
        )
      }
    }
  }

  // 阶段切换里程碑
  const finalizedNext = next.map((value) => value as number)
  phase = 'match'
  matchI = 0
  matchJ = 0
  comparePair = null
  failPair = null
  activeNextIndex = null
  emit(
    { kind: 'startMatch', next: [...finalizedNext] },
    ['kmp.matchInit'],
    `next 数组求毕：[${finalizedNext.join(', ')}]（共比较 ${nextComparisons} 次）。进入匹配阶段，令 i = 0、j = 0。`,
    { label: 'next 表构建完成，开始主串匹配', group: 'phase' },
  )

  // 阶段二：Index_KMP
  let fallbackSeen = 0
  while (matchI < n && matchJ < m) {
    if (matchJ === -1) {
      const fromI = matchI
      matchI += 1
      matchJ += 1
      comparePair = null
      failPair = null
      activeNextIndex = null
      emit(
        { kind: 'matchResetAdvance', fromI, toI: matchI, toJ: matchJ },
        ['kmp.matchResetAdvance'],
        `j = -1，跳过当前主串字符 S[${fromI}]，i 与 j 同时加 1（i = ${matchI}，j = ${matchJ}）。`,
      )
    } else {
      const ti = matchI
      const pi = matchJ
      const textChar = text[ti]
      const patternChar = pattern[pi]
      const equal = textChar === patternChar
      matchComparisons += 1
      comparePair = { ti, pi, textChar, patternChar, equal }
      failPair = equal ? null : { ti, pi }
      activeNextIndex = equal ? null : pi
      emit(
        { kind: 'matchCompare', i: ti, j: pi, textChar, patternChar, equal },
        ['kmp.matchCompare'],
        equal
          ? `比较 S[${ti}] = '${textChar}' 与 T[${pi}] = '${patternChar}'，相等。`
          : `比较 S[${ti}] = '${textChar}' 与 T[${pi}] = '${patternChar}'，失配，准备查 next[${pi}]。`,
      )

      if (equal) {
        const fromI = matchI
        const fromJ = matchJ
        matchI += 1
        matchJ += 1
        comparePair = null
        failPair = null
        activeNextIndex = null
        emit(
          { kind: 'matchAdvance', fromI, fromJ, toI: matchI, toJ: matchJ },
          ['kmp.matchAdvance'],
          `字符相等，i 从 ${fromI} 移到 ${matchI}，j 从 ${fromJ} 移到 ${matchJ}。`,
        )
      } else {
        const fromJ = matchJ
        const toJ = finalizedNext[fromJ]
        matchJ = toJ
        comparePair = null
        failPair = { ti: matchI, pi: fromJ }
        activeNextIndex = fromJ
        fallbackSeen += 1
        const reuse =
          toJ > 0
            ? `，复用已匹配前缀 ${pattern.slice(0, toJ)}`
            : toJ === -1
              ? '，下一步将跳过当前主串字符'
              : ''
        emit(
          { kind: 'matchFallback', i: matchI, fromJ, toJ, nextUsedIndex: fromJ },
          ['kmp.matchFallback'],
          `失配回退：主串指针 i 保持 ${matchI} 不动，j 从 ${fromJ} 退到 next[${fromJ}] = ${toJ}${reuse}。`,
          fallbackSeen === 1
            ? { label: `首次失配回退：i = ${matchI} 不动，j → ${toJ}`, group: 'fallback' }
            : undefined,
        )
      }
    }
  }

  comparePair = null
  failPair = null
  activeNextIndex = null
  if (matchJ >= m) {
    foundIndex = matchI - m
    emit(
      { kind: 'matchFound', startIndex: foundIndex, comparisons: matchComparisons },
      ['kmp.matchFound'],
      `匹配成功，返回起点 i - m = ${foundIndex}。匹配阶段共比较 ${matchComparisons} 次，主串指针未回溯。`,
      { label: `匹配成功（起点 ${foundIndex}）`, group: 'result' },
    )
  } else {
    foundIndex = -1
    emit(
      { kind: 'matchNotFound', comparisons: matchComparisons },
      ['kmp.matchNotFound'],
      `主串扫描结束仍未凑齐模式串，返回 -1。匹配阶段共比较 ${matchComparisons} 次。`,
      { label: '匹配失败（返回 -1）', group: 'result' },
    )
  }

  return steps
}
