import { kmpDefaultSample, parseKmpInput } from '../algorithms/kmp.ts'
import type { KmpInput } from '../algorithms/kmp'
import { kmpWorkbenchDemo } from '../algorithms/kmp-workbench.ts'
import type { KmpPlayerFrame } from '../algorithms/kmp-workbench'

export type KmpQuizRecipe =
  | { readonly kind: 'kmp-mismatch-fallback-v1'; readonly text: string; readonly pattern: string }
  | { readonly kind: 'kmp-next-value-v1'; readonly text: string; readonly pattern: string }

export interface KmpTrack {
  readonly frames: readonly KmpPlayerFrame[]
  readonly code: readonly string[]
}

export interface KmpCourseQuiz {
  readonly id: KmpQuizRecipe['kind']
  readonly category: 'string'
  readonly categoryName: '串'
  readonly slug: 'string-kmp'
  readonly title: string
  readonly description: string
  readonly values: string
  readonly prompt: string
  readonly options: readonly string[]
  readonly answer: string
  readonly explanation: string
  readonly optionFeedback: Readonly<Record<string, string>>
  readonly reach: number
  readonly revealAt: number
  readonly frames: readonly KmpPlayerFrame[]
  readonly code: readonly string[]
  readonly recipe: KmpQuizRecipe
}

function resolveKmpTrack(
  input: KmpInput,
  track?: KmpTrack,
): { parsed: KmpInput; track: KmpTrack } | null {
  const parsed = parseKmpInput(input.text, input.pattern)
  if ('error' in parsed) return null
  if (track) return { parsed, track }
  return {
    parsed,
    track: {
      frames: kmpWorkbenchDemo.build(parsed),
      code: kmpWorkbenchDemo.code,
    },
  }
}

/**
 * 检查点 1：匹配阶段首次失配时，预测 i 是否回溯以及 j 的新值。
 * 若该输入全程没有失配回退，则返回 null。
 */
export function makeKmpFallbackQuiz(
  input: KmpInput = kmpDefaultSample,
  providedTrack?: KmpTrack,
): KmpCourseQuiz | null {
  const resolved = resolveKmpTrack(input, providedTrack)
  if (!resolved) return null
  const { parsed, track } = resolved

  const revealAt = track.frames.findIndex((frame) => frame.action.kind === 'matchFallback')
  const before = track.frames[revealAt - 1]
  const reveal = track.frames[revealAt]
  if (revealAt <= 0 || !before || reveal?.action.kind !== 'matchFallback') return null

  const { i, fromJ, toJ } = reveal.action
  const naiveI = i - fromJ + 1
  const textChar = parsed.text[i]
  const patternChar = parsed.pattern[fromJ]
  const answer = `i 保持 ${i}，j 退到 ${toJ}`

  const optionFeedback: Record<string, string> = {}
  const distractors: string[] = []

  // 干扰项 1：朴素匹配做法（i 回退到本轮起点下一位，j 归零）
  const naiveOption = `i 退回本轮起点下一位（${naiveI}），j 回到 0`
  distractors.push(naiveOption)
  optionFeedback[naiveOption] =
    `这是朴素模式匹配的做法。KMP 的关键是主串指针 i 绝不回溯，应保持 i = ${i}，只把 j 退到 next[${fromJ}] = ${toJ}。`

  // 干扰项 2：j 回到 0（当正确答案本身就是 j 退到 0 时，改为混淆哨兵 -1）
  const usedJ = new Set<number>([toJ])
  if (toJ !== 0) {
    const zeroOption = `i 保持 ${i}，j 回到 0`
    distractors.push(zeroOption)
    usedJ.add(0)
    optionFeedback[zeroOption] =
      toJ === -1
        ? `此时已在 T[0] 处失配，next[0] = -1；若把 j 留在 0 会重复比较同一位置，应退到 -1 以便下一步跳过 S[${i}]。`
        : `不需要把 j 无条件清零。next[${fromJ}] = ${toJ} 说明前 ${toJ} 位「${parsed.pattern.slice(0, toJ)}」已经匹配，直接令 j = ${toJ} 即可复用。`
  } else {
    const sentinelOption = `i 保持 ${i}，j 退到 -1`
    distractors.push(sentinelOption)
    usedJ.add(-1)
    optionFeedback[sentinelOption] =
      `只有 next[0] = -1 时 j 才退到 -1。这里 next[${fromJ}] = 0，应令 j 退到 0 重新比较 S[${i}] 与 T[0]。`
  }

  // 干扰项 3：查表偏移一位（优先 next[j] - 1）
  const offCandidates = [toJ - 1, toJ + 1, 1, -1]
  const offJ =
    offCandidates.find(
      (candidate) => candidate >= -1 && candidate <= fromJ && !usedJ.has(candidate),
    ) ?? toJ + 1
  const offOption = `i 保持 ${i}，j 退到 ${offJ}`
  distractors.push(offOption)
  optionFeedback[offOption] =
    offJ === toJ - 1
      ? `直接执行 j = next[${fromJ}] 即可得到 ${toJ}，不需要再减 1。`
      : `查 next 表得 next[${fromJ}] = ${toJ}，退到 ${offJ} 与表项不符。`

  const options = [naiveOption, answer, distractors[1], distractors[2]]

  return {
    id: 'kmp-mismatch-fallback-v1',
    category: 'string',
    categoryName: '串',
    slug: 'string-kmp',
    title: 'KMP · 失配后的指针去向',
    description: '比较字符发生失配。结合 next 表预测主串指针 i 是否回退，以及模式串指针 j 的新值。',
    values: `主串 ${parsed.text}，模式串 ${parsed.pattern}`,
    prompt: `当前 S[${i}] = '${textChar}' 与 T[${fromJ}] = '${patternChar}' 失配，下一步 i 和 j 分别会变成什么？`,
    options,
    answer,
    explanation: reveal.desc,
    optionFeedback,
    reach: revealAt - 1,
    revealAt,
    frames: track.frames,
    code: track.code,
    recipe: { kind: 'kmp-mismatch-fallback-v1', text: parsed.text, pattern: parsed.pattern },
  }
}

/**
 * 检查点 2：求 next 数组过程中，预测即将写入的 next[k]。
 * 优先选取下标 k >= 2 且值 > 0 的写入步（能体现公共前后缀长度）；若全为 0 则取最后一个 k >= 2 的写入步。
 * 若模式串长度 < 3（不存在 k >= 2 的写入），返回 null。
 */
export function makeKmpNextQuiz(
  input: KmpInput = kmpDefaultSample,
  providedTrack?: KmpTrack,
): KmpCourseQuiz | null {
  const resolved = resolveKmpTrack(input, providedTrack)
  if (!resolved) return null
  const { parsed, track } = resolved

  let revealAt = -1
  for (let idx = 0; idx < track.frames.length; idx += 1) {
    const action = track.frames[idx].action
    if (action.kind === 'nextWrite' && action.index >= 2 && action.value > 0) {
      revealAt = idx
    }
  }
  if (revealAt < 0) {
    for (let idx = 0; idx < track.frames.length; idx += 1) {
      const action = track.frames[idx].action
      if (action.kind === 'nextWrite' && action.index >= 2) {
        revealAt = idx
      }
    }
  }

  const before = track.frames[revealAt - 1]
  const reveal = track.frames[revealAt]
  if (revealAt <= 0 || !before || reveal?.action.kind !== 'nextWrite') return null

  const { index, value, fromReset, prevI, prevJ } = reveal.action
  const prefixSubstr = parsed.pattern.slice(0, index)
  const answer = String(value)

  const optionFeedback: Record<string, string> = {}
  const wrongValues: number[] = []

  // 干扰项 1：少算一位（value - 1）
  const lessOne = value - 1
  wrongValues.push(lessOne)
  optionFeedback[String(lessOne)] = fromReset
    ? `当前 j = -1，执行 next[++i] = ++j 会先把 j 加 1 变为 0，再写入 next[${index}] = 0，不是 ${lessOne}。`
    : `T[${prevI}] 与 T[${prevJ}] 相等，公共前后缀长度在 j = ${prevJ} 的基础上加 1 得 ${value}，${lessOne} 少算了一位。`

  // 干扰项 2：多算一位（value + 1）
  const plusOne = value + 1
  wrongValues.push(plusOne)
  optionFeedback[String(plusOne)] =
    `next[${index}] 对应子串「${prefixSubstr}」的最长相等真前后缀长度，应为 ${value}，${plusOne} 多算了一位。`

  // 干扰项 3：混淆哨兵 -1（若 -1 已占，则改用 value + 2）
  const third = !wrongValues.includes(-1) && value !== -1 ? -1 : value + 2
  wrongValues.push(third)
  optionFeedback[String(third)] =
    third === -1
      ? `只有哨兵位 next[0] 为 -1，当 k ≥ 1 时 next[k] 表示真前后缀长度，不会是 -1。`
      : `子串「${prefixSubstr}」不存在长度为 ${third} 的相等真前后缀，正确值为 ${value}。`

  const options = [value, ...wrongValues].sort((a, b) => a - b).map(String)

  const contextHint = fromReset
    ? `当前 i = ${prevI}、j 已回退到 -1`
    : `刚比较完 T[${prevI}] = '${parsed.pattern[prevI]}' 与 T[${prevJ}] = '${parsed.pattern[prevJ]}' 相等`

  return {
    id: 'kmp-next-value-v1',
    category: 'string',
    categoryName: '串',
    slug: 'string-kmp',
    title: 'KMP · 推导 next 表项',
    description: '求 next 过程中根据前缀与后缀的匹配情况，预测即将写入的 next[k]。',
    values: `主串 ${parsed.text}，模式串 ${parsed.pattern}`,
    prompt: `在 GetNext 阶段，${contextHint}。执行 next[++i] = ++j 后，写入的 next[${index}] 是多少？`,
    options,
    answer,
    explanation: reveal.desc,
    optionFeedback,
    reach: revealAt - 1,
    revealAt,
    frames: track.frames,
    code: track.code,
    recipe: { kind: 'kmp-next-value-v1', text: parsed.text, pattern: parsed.pattern },
  }
}

function parseRecipeObject(raw: unknown): Record<string, unknown> | null {
  if (typeof raw === 'string') {
    if (raw.length === 0 || raw.length > 240) return null
    try {
      const parsed: unknown = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
      return parsed as Record<string, unknown>
    } catch {
      return null
    }
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  return null
}

export function restoreKmpFallbackQuiz(raw: unknown): KmpCourseQuiz | null {
  const recipe = parseRecipeObject(raw)
  if (!recipe || recipe.kind !== 'kmp-mismatch-fallback-v1') return null
  if (typeof recipe.text !== 'string' || typeof recipe.pattern !== 'string') return null
  return makeKmpFallbackQuiz({ text: recipe.text, pattern: recipe.pattern })
}

export function restoreKmpNextQuiz(raw: unknown): KmpCourseQuiz | null {
  const recipe = parseRecipeObject(raw)
  if (!recipe || recipe.kind !== 'kmp-next-value-v1') return null
  if (typeof recipe.text !== 'string' || typeof recipe.pattern !== 'string') return null
  return makeKmpNextQuiz({ text: recipe.text, pattern: recipe.pattern })
}

export function restoreKmpQuiz(id: unknown, raw: unknown): KmpCourseQuiz | null {
  if (id === 'kmp-mismatch-fallback-v1') return restoreKmpFallbackQuiz(raw)
  if (id === 'kmp-next-value-v1') return restoreKmpNextQuiz(raw)
  return null
}

const defaultFallbackQuiz = makeKmpFallbackQuiz(kmpDefaultSample)
const defaultNextQuiz = makeKmpNextQuiz(kmpDefaultSample)
if (!defaultFallbackQuiz || !defaultNextQuiz) {
  throw new Error('Default KMP sample must produce both KMP prediction quizzes.')
}

export const kmpQuizzes: readonly KmpCourseQuiz[] = [defaultFallbackQuiz, defaultNextQuiz]
