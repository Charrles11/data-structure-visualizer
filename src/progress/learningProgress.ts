import { createBfsSteps, parseBfsInput } from '../algorithms/bfs.ts'
import type { BfsInput, Edge, NeighborOrder } from '../algorithms/bfs'
import { bfsPresets } from '../algorithms/bfs-presets.ts'

/** BFS 沿用原有存档键，链表与快排使用独立的课程键，见 trackProgress.js。 */
export const PROGRESS_KEY = 'tuzhan.progress.v1'
export const PROGRESS_VERSION = 1

/** 使用 BFS 图输入的课程。courseId 与工作台路由的 `category/slug` 对应。 */
export const progressCourses = {
  'graph/bfs': {
    title: '广度优先搜索 BFS',
    to: { name: 'workbench', params: { category: 'graph', slug: 'bfs' } },
    path: '/algorithms/graph/bfs',
  },
} as const

export type CourseId = keyof typeof progressCourses
export const BFS_COURSE_ID: CourseId = 'graph/bfs'

export interface StoredBfsInput {
  readonly nodes: readonly string[]
  /** 原样保存边的书写顺序；邻居顺序由 order 决定。 */
  readonly edges: readonly Edge[]
  readonly start: string
  readonly order: NeighborOrder
  /** 来自哪个预设；自定义输入为 null。 */
  readonly presetId: string | null
}

export interface ProgressRecord {
  readonly version: typeof PROGRESS_VERSION
  readonly courseId: CourseId
  readonly input: StoredBfsInput
  /** 最近一次已提交（落定）的步号，0 是初始状态。 */
  readonly step: number
  /** ISO 8601 时间。 */
  readonly updatedAt: string
}

export type InvalidReason = 'json' | 'shape' | 'version' | 'course' | 'input' | 'step'

export type ProgressLoadResult =
  | {
      readonly status: 'ok'
      readonly record: ProgressRecord
      readonly input: BfsInput
      readonly total: number
    }
  | { readonly status: 'empty' }
  | { readonly status: 'invalid'; readonly reason: InvalidReason }

/** localStorage 需要的最小接口，测试可以传假对象。 */
export interface ProgressStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** 拿到 localStorage；浏览器禁用存储时连访问属性都可能抛错，这时返回 null。 */
export function defaultStorage(): ProgressStorage | null {
  try {
    return typeof window === 'undefined' ? null : (window.localStorage ?? null)
  } catch {
    return null
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isEdgeArray(value: unknown): value is Edge[] {
  return Array.isArray(value) && value.every((edge) => isStringArray(edge) && edge.length === 2)
}

function presetMatches(presetId: string, input: StoredBfsInput) {
  const preset = bfsPresets.find((item) => item.id === presetId)
  if (!preset) return false
  return (
    JSON.stringify([preset.nodes, preset.edges, preset.start]) ===
    JSON.stringify([input.nodes, input.edges, input.start])
  )
}

/** 只校验，不读写存储。 */
export function validateProgress(raw: string | null): ProgressLoadResult {
  if (raw === null) return { status: 'empty' }
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return { status: 'invalid', reason: 'json' }
  }
  if (!isObject(data)) return { status: 'invalid', reason: 'shape' }
  if (data.version !== undefined && data.version !== PROGRESS_VERSION)
    return { status: 'invalid', reason: 'version' }
  if (typeof data.courseId !== 'string' || !Object.hasOwn(progressCourses, data.courseId)) {
    return { status: 'invalid', reason: 'course' }
  }
  const stored = data.input
  if (
    !isObject(stored) ||
    !isStringArray(stored.nodes) ||
    !isEdgeArray(stored.edges) ||
    typeof stored.start !== 'string' ||
    (stored.order !== 'asc' && stored.order !== 'desc') ||
    !(stored.presetId === null || typeof stored.presetId === 'string') ||
    !Number.isSafeInteger(data.step) ||
    typeof data.updatedAt !== 'string' ||
    !Number.isFinite(Date.parse(data.updatedAt))
  ) {
    return { status: 'invalid', reason: 'shape' }
  }

  // 走和「自定义输入」同一个解析器；解析结果必须和保存的内容逐项一致。
  const parsed = parseBfsInput(
    {
      nodes: stored.nodes.join(' '),
      edges: stored.edges.map((edge) => edge.join('-')).join(' '),
      start: stored.start,
    },
    stored.order,
  )
  if (
    'errors' in parsed ||
    JSON.stringify([parsed.input.nodes, parsed.input.edges, parsed.input.start]) !==
      JSON.stringify([stored.nodes, stored.edges, stored.start])
  ) {
    return { status: 'invalid', reason: 'input' }
  }

  const total = createBfsSteps(parsed.input).length - 1
  const step = data.step as number
  if (step < 0 || step > total) return { status: 'invalid', reason: 'step' }

  const presetId =
    stored.presetId && presetMatches(stored.presetId, stored as unknown as StoredBfsInput)
      ? stored.presetId
      : null
  const record: ProgressRecord = {
    version: PROGRESS_VERSION,
    courseId: data.courseId as CourseId,
    input: { ...parsed.input, presetId },
    step,
    updatedAt: data.updatedAt,
  }
  return { status: 'ok', record, input: parsed.input, total }
}

function readRaw(storage: ProgressStorage | null): string | null {
  if (!storage) return null
  try {
    return storage.getItem(PROGRESS_KEY)
  } catch {
    return null
  }
}

/** 清掉进度记录。存储不可用时静默返回 false。 */
export function clearProgress(storage: ProgressStorage | null = defaultStorage()): boolean {
  if (!storage) return false
  try {
    storage.removeItem(PROGRESS_KEY)
    return true
  } catch {
    return false
  }
}

/**
 * 工作台启动时调用：读出并校验。任何一项不通过就删掉这条坏记录并返回 invalid，
 * 调用方回到课程默认示例。存储不可用时返回 empty。
 */
export function loadProgress(
  storage: ProgressStorage | null = defaultStorage(),
): ProgressLoadResult {
  const result = validateProgress(readRaw(storage))
  if (result.status === 'invalid') clearProgress(storage)
  return result
}

/** 写入一次进度。存储不可用或写满时返回 false，不抛错。 */
export function saveProgress(
  entry: { input: BfsInput; presetId: string | null; step: number; courseId?: CourseId },
  storage: ProgressStorage | null = defaultStorage(),
  now: () => Date = () => new Date(),
): boolean {
  if (!storage) return false
  const record: ProgressRecord = {
    version: PROGRESS_VERSION,
    courseId: entry.courseId ?? BFS_COURSE_ID,
    input: {
      nodes: [...entry.input.nodes],
      edges: entry.input.edges.map(([from, to]) => [from, to] as const),
      start: entry.input.start,
      order: entry.input.order,
      presetId: entry.presetId || null,
    },
    step: entry.step,
    updatedAt: now().toISOString(),
  }
  try {
    storage.setItem(PROGRESS_KEY, JSON.stringify(record))
    return true
  } catch {
    return false
  }
}

export interface ContinueLearning {
  readonly courseId: CourseId
  /** 课程名，例如「广度优先搜索 BFS」。 */
  readonly title: string
  /** 可直接交给 RouterLink 的 to。 */
  readonly to: (typeof progressCourses)[CourseId]['to']
  readonly path: string
  /** 已提交的步号，0 是初始状态。 */
  readonly step: number
  /** 最后一步的步号 N（显示为「第 step / N 步」）。 */
  readonly total: number
  /** 现成文案「第 x / N 步」。 */
  readonly stepLabel: string
  /** 输入来源：预设名，或「自定义图」。 */
  readonly inputLabel: string
  readonly order: NeighborOrder
  readonly finished: boolean
  readonly updatedAt: string
}

/**
 * 首页「继续学习」用的只读接口：不写、不删存储。
 * 没有记录、记录无效或存储不可用时返回 null。
 */
export function readContinueLearning(
  storage: ProgressStorage | null = defaultStorage(),
): ContinueLearning | null {
  const result = validateProgress(readRaw(storage))
  if (result.status !== 'ok') return null
  const { record, total } = result
  const course = progressCourses[record.courseId]
  const preset = bfsPresets.find((item) => item.id === record.input.presetId)
  return {
    courseId: record.courseId,
    title: course.title,
    to: course.to,
    path: course.path,
    step: record.step,
    total,
    stepLabel: `第 ${record.step} / ${total} 步`,
    inputLabel: preset ? preset.title : '自定义图',
    order: record.input.order,
    finished: record.step === total,
    updatedAt: record.updatedAt,
  }
}
