import { defaultSample, samples } from '../data/editorSamples.js'

export const DRAFT_KEY = 'tuzhan.editorDraft.v1'
export const LAST_SUCCESS_KEY = 'tuzhan.editorLastSuccess.v1'
export const MAX_SOURCE_LENGTH = 32_768
const VERSION = 1
const LEGACY_DRAFT_KEY = 'tuzhan.editor.draft.v1'

type EditorKey = typeof DRAFT_KEY | typeof LAST_SUCCESS_KEY
type StorageAccess = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
type EditorSource = { code: string; sampleId: string }
type StoredSource = EditorSource & { version: typeof VERSION; updatedAt: string }
type LoadResult =
  | { status: 'ok'; record: StoredSource }
  | { status: 'empty' | 'unavailable' }
  | { status: 'invalid'; reason: 'json' | 'shape' | 'version' | 'too-large' }

export function isSampleSource(code: string) {
  return samples.some((sample) => sample.code === code)
}

function editorStorage(): StorageAccess | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

function validateRecord(raw: string): LoadResult {
  // JSON 转义最多用六个字符表示一个 UTF-16 码元，再预留记录元数据。
  if (raw.length > MAX_SOURCE_LENGTH * 6 + 256) return { status: 'invalid', reason: 'too-large' }
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return { status: 'invalid', reason: 'json' }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { status: 'invalid', reason: 'shape' }
  }
  const { version, code, sampleId, updatedAt } = value as Record<string, unknown>
  if (version !== VERSION) return { status: 'invalid', reason: 'version' }
  if (
    typeof code !== 'string' ||
    typeof sampleId !== 'string' ||
    typeof updatedAt !== 'string' ||
    !Number.isFinite(Date.parse(updatedAt)) ||
    !samples.some((sample) => sample.id === sampleId)
  ) {
    return { status: 'invalid', reason: 'shape' }
  }
  if (code.length > MAX_SOURCE_LENGTH) return { status: 'invalid', reason: 'too-large' }
  return { status: 'ok', record: { version, code, sampleId, updatedAt } }
}

function loadLegacyDraft(storage: StorageAccess): LoadResult {
  const raw = storage.getItem(LEGACY_DRAFT_KEY)
  if (raw === null) return { status: 'empty' }

  let value
  try {
    value = JSON.parse(raw)
  } catch {
    return { status: 'invalid', reason: 'json' }
  }
  if (typeof value?.code !== 'string') return { status: 'invalid', reason: 'shape' }

  const sampleId = samples.find((sample) => sample.id === value.sampleId)?.id ?? defaultSample.id
  return {
    status: 'ok',
    record: { version: VERSION, code: value.code, sampleId, updatedAt: new Date().toISOString() },
  }
}

export function loadEditorSource(
  key: EditorKey,
  storage: StorageAccess | null = editorStorage(),
): LoadResult {
  if (!storage) return { status: 'unavailable' }
  try {
    const raw = storage.getItem(key)
    if (raw === null) return key === DRAFT_KEY ? loadLegacyDraft(storage) : { status: 'empty' }
    const result = validateRecord(raw)
    if (result.status === 'invalid') storage.removeItem(key)
    return result
  } catch {
    return { status: 'unavailable' }
  }
}

export function saveEditorSource(
  key: EditorKey,
  source: EditorSource,
  storage: StorageAccess | null = editorStorage(),
  now: () => Date = () => new Date(),
): 'saved' | 'too-large' | 'unavailable' {
  if (source.code.length > MAX_SOURCE_LENGTH) return 'too-large'
  if (!storage) return 'unavailable'
  try {
    const record: StoredSource = {
      version: VERSION,
      code: source.code,
      sampleId: source.sampleId,
      updatedAt: now().toISOString(),
    }
    storage.setItem(key, JSON.stringify(record))
    return 'saved'
  } catch {
    return 'unavailable'
  }
}
