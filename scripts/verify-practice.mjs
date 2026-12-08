import assert from 'node:assert/strict'
import { createPinia, setActivePinia } from 'pinia'
import { createBfsSteps } from '../src/algorithms/bfs.ts'
import { bfsLinkQuery, readBfsLink } from '../src/algorithms/bfs-link.ts'
import {
  BFS_ANSWER_STORAGE_KEY,
  useBfsAnswerStore,
} from '../src/practice/answerRecords.js'
import {
  buildAnswerRecord,
  createAttemptId,
  createBfsQuizQuestion,
  getBfsQuizQuestion,
  isAnswerCorrect,
} from '../src/practice/bfsQuiz.ts'

const question = createBfsQuizQuestion()

// 题目来自固定图，队列和答案必须和轨迹一致
assert.equal(question.input.start, 'A')
assert.deepEqual([...question.queue], ['B', 'C'])
assert.deepEqual([...question.options], ['B', 'C'])
assert.equal(question.answer, 'B')
assert.equal(question.steps[question.reach].snapshot.queue.join(','), 'B,C')
assert.equal(question.revealAt, question.reach + 1)

const reveal = question.steps[question.revealAt]
assert.equal(reveal.action.kind, 'dequeue')
assert.equal(reveal.action.node, 'B')
assert.ok(question.explanation.includes('先进先出'), '解释要说明先进先出')


const custom = {
  nodes: ['X', 'Y', 'Z'],
  edges: [['X', 'Y'], ['X', 'Z']],
  start: 'X',
  order: 'desc',
}
const customQuestion = getBfsQuizQuestion(custom, createBfsSteps(custom))
assert.deepEqual(customQuestion.options, ['Z', 'Y'])
assert.equal(customQuestion.answer, 'Z')
assert.equal(customQuestion.steps[customQuestion.revealAt].action.kind, 'dequeue')
const position = { input: custom, presetId: null, step: customQuestion.revealAt }
assert.deepEqual(readBfsLink(bfsLinkQuery(position)), position)
assert.equal(readBfsLink({ step: '4' }).step, 4)
assert.equal(readBfsLink({ step: '0' }).presetId, 'diamond')
assert.equal(readBfsLink({ step: ['4','8'] }), null)
assert.equal(readBfsLink({ nodes: 'X Y', edges: 'X-Z', start: 'X' }), null)
assert.equal(readBfsLink({ step: '-1' }), null)
const single = { nodes: ['W'], edges: [], start: 'W', order: 'asc' }
assert.equal(getBfsQuizQuestion(single, createBfsSteps(single)), null)
assert.deepEqual(readBfsLink(bfsLinkQuery({ input: single, presetId: null, step: 0 })).input, single)

// 判分
assert.equal(isAnswerCorrect('B', question.answer), true)
assert.equal(isAnswerCorrect('C', question.answer), false)

// 作答记录：字段完整，两次作答 id 不同，判分正确
const right = buildAnswerRecord(question, 'B', { attemptId: createAttemptId(1, 0.11), seconds: 12.4 })
const wrong = buildAnswerRecord(question, 'C', { attemptId: createAttemptId(2, 0.22), seconds: 3.2 })
assert.notEqual(right.id, wrong.id)
assert.equal(right.correct, true)
assert.equal(wrong.correct, false)
assert.equal(right.demo, false, '真实作答不能被标成示例')
assert.equal(right.kind, 'bfs-answer')
assert.equal(right.answer, 'B')
assert.equal(right.selected, 'B')
assert.equal(right.values, '队列 B,C')
assert.equal(right.categoryName, '图结构')
assert.equal(right.step, question.revealAt)
assert.equal(wrong.seconds, 3)

// 同一 attemptId 生成两次是同一个 id，便于刷新时去重
const seed = 1_764_000_000_000
assert.equal(createAttemptId(seed, 0.5), createAttemptId(seed, 0.5))

// 独立存储：同一 id 幂等写入，重新加载不重复，损坏数据安全回退。
const memory = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, String(value)),
    removeItem: (key) => memory.delete(key),
    clear: () => memory.clear(),
  },
})

setActivePinia(createPinia())
const answers = useBfsAnswerStore()
answers.load()
assert.equal(answers.records.length, 0)
answers.add(right)
answers.add(right)
assert.equal(answers.records.length, 1, '同一作答 id 不能重复新增')
assert.equal(answers.records[0].kind, 'bfs-answer')
assert.ok(answers.records[0].date)
assert.ok(answers.records[0].time)
assert.equal(JSON.parse(memory.get(BFS_ANSWER_STORAGE_KEY)).length, 1)

setActivePinia(createPinia())
const reloaded = useBfsAnswerStore()
reloaded.load()
assert.equal(reloaded.records.length, 1, '刷新后应恢复真实作答')
assert.equal(reloaded.records[0].selected, 'B')
reloaded.add(right)
assert.equal(reloaded.records.length, 1, '恢复后重复提交仍不能新增')
reloaded.remove(right.id)
assert.equal(reloaded.records.length, 0)

memory.set(BFS_ANSWER_STORAGE_KEY, '{broken json')
setActivePinia(createPinia())
const recovered = useBfsAnswerStore()
recovered.load()
assert.equal(recovered.records.length, 0, '损坏存储应回退为空记录')
recovered.add(wrong)
recovered.clear()
assert.equal(recovered.records.length, 0)
assert.equal(JSON.parse(memory.get(BFS_ANSWER_STORAGE_KEY)).length, 0)

console.log('verify:practice 通过：检查点 %d，答案帧 %d，答案 %s；独立存储幂等与刷新恢复通过', question.reach, question.revealAt, question.answer)