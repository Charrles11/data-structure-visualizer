import { bfsPresets } from '../algorithms/bfs-presets'
import { trackAnswerLocation } from './trackQuiz'
import { bfsAnswerLocation } from './bfsQuiz'

export function isDemo(record) {
  return record.demo === true || record.id.startsWith('seed')
}

export function answerLocation(record, retry = false) {
  if (record.kind === 'track-answer') return trackAnswerLocation(record, retry)
  return record.kind === 'bfs-answer' ? bfsAnswerLocation(record, retry) : null
}

function exerciseKey(record) {
  if (record.kind === 'track-answer')
    return JSON.stringify([record.questionId, record.questionInput ?? null])
  return JSON.stringify([record.input.order, graphKey(record.input)])
}

// 同一张无向图的边顺序和端点方向不影响识别，遍历顺序由题目单独区分。
function graphKey({ start, nodes, edges }) {
  return JSON.stringify([
    start,
    [...nodes].sort(),
    edges.map((edge) => [...edge].sort().join('-')).sort(),
  ])
}

const presets = new Map(bfsPresets.map((graph) => [graphKey(graph), graph]))
export function graphPreset(input) {
  return presets.get(graphKey(input))
}

export function graphContext(input) {
  const title = graphPreset(input)?.title || '自定义图'
  return title + (input.order === 'desc' ? ' · 降序' : ' · 升序')
}

// 作答按时间倒序。每题第一次提交决定首次正确率，最近一次提交决定是否回练。
export function summarizeAnswers(records) {
  const attempts = records.filter((r) => !isDemo(r))
  const first = new Map()
  const pending = []
  const practiced = new Set()
  for (const record of attempts) {
    if (!answerLocation(record, true)) continue
    practiced.add(record.algoKey)
    const key = exerciseKey(record)
    if (!first.has(key) && !record.correct) pending.push(record)
    first.set(key, record.correct)
  }
  const firstCorrect = [...first.values()].filter(Boolean).length
  return {
    submitted: attempts.length,
    correct: attempts.filter((record) => record.correct).length,
    firstRate: first.size ? Math.round((100 * firstCorrect) / first.size) + '%' : '—',
    pending,
    practiced,
  }
}
