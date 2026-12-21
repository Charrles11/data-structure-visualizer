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
  const { order, start, nodes, edges } = record.input
  return JSON.stringify([
    order,
    start,
    [...nodes].sort(),
    edges.map((edge) => [...edge].sort().join('-')).sort(),
  ])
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
