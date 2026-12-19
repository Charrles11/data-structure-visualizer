import assert from 'node:assert/strict'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createBfsSteps } from '../src/algorithms/bfs.ts'
import { RECORDS_STORAGE_KEY, useRecordsStore } from '../src/stores/records.js'
import { bfsPresets } from '../src/algorithms/bfs-presets.ts'
import { PROGRESS_KEY, readContinueLearning } from '../src/progress/learningProgress.ts'
import { bfsLinkQuery, readBfsLink } from '../src/algorithms/bfs-link.ts'
import {
  BFS_ANSWER_STORAGE_KEY,
  TRACK_ANSWER_STORAGE_KEY,
  useAnswerStore,
} from '../src/practice/answerRecords.js'
import {
  bfsAnswerLocation,
  bfsExerciseLocation,
  bfsFromPractice,
  buildAnswerRecord,
  commitBfsPosition,
  createAttemptId,
  createBfsQuizQuestion,
  getBfsQuizQuestion,
  isAnswerCorrect,
} from '../src/practice/bfsQuiz.ts'
import {
  buildTrackAnswerRecord,
  makeLinkedCourseQuiz,
  makeLomutoCourseQuiz,
  readTrackQuiz,
  trackAnswerLocation,
  trackQuizPlayback,
  trackQuizzes,
} from '../src/practice/trackQuiz.ts'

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
  edges: [
    ['X', 'Y'],
    ['X', 'Z'],
  ],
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
assert.equal(readBfsLink({ step: ['4', '8'] }), null)
assert.equal(readBfsLink({ nodes: 'X Y', edges: 'X-Z', start: 'X' }), null)
assert.equal(readBfsLink({ step: '-1' }), null)
const single = { nodes: ['W'], edges: [], start: 'W', order: 'asc' }
assert.equal(getBfsQuizQuestion(single, createBfsSteps(single)), null)
assert.deepEqual(
  readBfsLink(bfsLinkQuery({ input: single, presetId: null, step: 0 })).input,
  single,
)

// 判分
assert.equal(isAnswerCorrect('B', question.answer), true)
assert.equal(isAnswerCorrect('C', question.answer), false)

// 作答记录：字段完整，两次作答 id 不同，判分正确
const right = buildAnswerRecord(question, 'B', {
  attemptId: createAttemptId(1, 0.11),
  seconds: 12.4,
})
const wrong = buildAnswerRecord(question, 'C', {
  attemptId: createAttemptId(2, 0.22),
  seconds: 3.2,
})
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

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/algorithms/:category/:slug', name: 'workbench', component: {} }],
})
const resolveLink = (location) => router.resolve(router.resolve(location).href)
for (const preset of ['diamond', 'transfer']) {
  const practiceLink = resolveLink(bfsExerciseLocation(preset, true))
  assert.equal(bfsFromPractice(practiceLink.query), true)
  assert.equal(practiceLink.query.practice, '1')
  assert.equal(readBfsLink(practiceLink.query).presetId, preset)

  const courseLink = resolveLink(bfsExerciseLocation(preset, false))
  assert.equal(bfsFromPractice(courseLink.query), false, '课程内换图仍应回目录')
  assert.equal(courseLink.query.practice, '1')
}
const customAnswer = buildAnswerRecord(customQuestion, 'Y', { attemptId: 'custom', seconds: 1 })
for (const record of [wrong, customAnswer]) {
  const { nodes, edges, start, order } = record.input
  const expectedInput = { nodes, edges, start, order }
  const review = resolveLink(bfsAnswerLocation(record))
  assert.equal(bfsFromPractice(review.query), true)
  assert.equal(review.query.practice, undefined, '回看不开启测验')
  assert.deepEqual(readBfsLink(review.query), {
    input: expectedInput,
    presetId: null,
    step: record.step,
  })
  const retry = resolveLink(bfsAnswerLocation(record, true))
  assert.equal(bfsFromPractice(retry.query), true)
  assert.equal(retry.query.practice, '1')
  assert.deepEqual(readBfsLink(retry.query), {
    input: expectedInput,
    presetId: null,
    step: record.step - 1,
  })
}
assert.equal(bfsAnswerLocation({ ...wrong, step: 0 }), null)
assert.equal(
  bfsFromPractice(
    resolveLink({ ...bfsExerciseLocation('diamond', false), query: bfsLinkQuery(position) }).query,
  ),
  false,
)
assert.equal(bfsFromPractice({ from: ['practice', 'other'] }), false)
console.log('verify:practice 通过：BFS 练习、回看与重试保留来源，课程内预测与普通分享链接仍回目录')

// 同一 attemptId 生成两次是同一个 id，便于刷新时去重
const seed = 1_764_000_000_000
assert.equal(createAttemptId(seed, 0.5), createAttemptId(seed, 0.5))

// 独立存储：同一 id 幂等写入，重新加载不重复，损坏数据安全回退。
const memory = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    get length() {
      return memory.size
    },
    key: (index) => [...memory.keys()][index] ?? null,
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, String(value)),
    removeItem: (key) => memory.delete(key),
    clear: () => memory.clear(),
  },
})

const otherPreset = bfsPresets.find(({ id }) => id === 'disconnected')
const course = { input: { ...otherPreset, order: 'desc' }, presetId: otherPreset.id, step: 2 }
const storage = globalThis.localStorage
assert.equal(
  commitBfsPosition(course, { practicing: false, fromPractice: false }, storage).kind,
  'course',
)
const courseBeforeReview = storage.getItem(PROGRESS_KEY)
const continueBeforeReview = readContinueLearning(storage)
assert.equal(continueBeforeReview.step, 2)
assert.equal(continueBeforeReview.inputLabel, otherPreset.title)

const answerReview = resolveLink(bfsAnswerLocation(wrong))
const initialReview = readBfsLink(answerReview.query)
const advanced = { ...initialReview, step: initialReview.step + 1 }
const reviewCommit = commitBfsPosition(
  advanced,
  { practicing: false, fromPractice: bfsFromPractice(answerReview.query) },
  storage,
)
assert.equal(reviewCommit.kind, 'review')
assert.deepEqual(
  readBfsLink(reviewCommit.query),
  advanced,
  'reload must stay on the review graph and its current frame',
)
assert.equal(bfsFromPractice(reviewCommit.query), true)
assert.equal(
  commitBfsPosition(advanced, { practicing: true, fromPractice: true }, storage).kind,
  'prediction',
)
assert.equal(
  storage.getItem(PROGRESS_KEY),
  courseBeforeReview,
  'review and prediction must not change course progress',
)
assert.deepEqual(readContinueLearning(storage), continueBeforeReview)
console.log('verify:practice 通过：BFS 回看和预测保留原课程续学记录')

setActivePinia(createPinia())
const answers = useAnswerStore()
answers.load()
assert.equal(answers.records.length, 0)
answers.add(right)
answers.add(right)
assert.equal(answers.records.length, 1, '同一作答 id 不能重复新增')
assert.equal(answers.records[0].kind, 'bfs-answer')
assert.ok(answers.records[0].date)
assert.ok(answers.records[0].time)
assert.equal(memory.size, 2, 'only one answer key alongside the course progress should be written')

setActivePinia(createPinia())
const reloaded = useAnswerStore()
reloaded.load()
assert.equal(reloaded.records.length, 1, '刷新后应恢复真实作答')
assert.equal(reloaded.records[0].selected, 'B')
reloaded.add(right)
assert.equal(reloaded.records.length, 1, '恢复后重复提交仍不能新增')
reloaded.remove(right.id)
assert.equal(reloaded.records.length, 0)

memory.set(BFS_ANSWER_STORAGE_KEY, '{broken json')
setActivePinia(createPinia())
const recovered = useAnswerStore()
recovered.load()
assert.equal(recovered.records.length, 0, '损坏存储应回退为空记录')
recovered.add(wrong)
recovered.clear()
assert.equal(recovered.records.length, 0)
assert.equal(JSON.parse(memory.get(BFS_ANSWER_STORAGE_KEY)).length, 0)

console.log(
  'verify:practice 通过：检查点 %d，答案帧 %d，答案 %s；独立存储幂等与刷新恢复通过',
  question.reach,
  question.revealAt,
  question.answer,
)

const [linkedQuiz, lomutoQuiz] = trackQuizzes
assert.deepEqual(
  [linkedQuiz.reach, linkedQuiz.revealAt, linkedQuiz.answer],
  [4, 5, '节点 30（自身）'],
)
assert.equal(
  linkedQuiz.frames[linkedQuiz.reach].state.nodes.find(({ id }) => id === 'n2').detached,
  true,
)
assert.equal(
  linkedQuiz.frames[linkedQuiz.revealAt].state.nodes.find(({ id }) => id === 'n3').next,
  'n3',
)
assert.deepEqual([lomutoQuiz.reach, lomutoQuiz.revealAt, lomutoQuiz.answer], [10, 11, '2'])
assert.deepEqual(lomutoQuiz.frames[lomutoQuiz.revealAt].state.arr, [2, 3, 5, 7, 6])

const mixed = recovered
mixed.add(right)
for (const quiz of trackQuizzes) {
  const gated = trackQuizPlayback(quiz, false)
  assert.equal(gated.step, quiz.reach)
  assert.deepEqual(gated.frames, quiz.frames.slice(0, quiz.reach + 1))
  assert(!gated.frames.includes(quiz.frames[quiz.revealAt]))
  const revealed = trackQuizPlayback(quiz, true)
  assert.equal(revealed.step, quiz.revealAt)
  assert.deepEqual(revealed.frames, quiz.frames)

  assert.equal(readTrackQuiz(quiz.category, quiz.slug, quiz.id, quiz.id), null)
  assert.equal(readTrackQuiz(quiz.category, quiz.slug, [quiz.id], undefined), null)
  assert.equal(readTrackQuiz('graph', 'bfs', quiz.id, undefined), null)
  assert.equal(buildTrackAnswerRecord(quiz, 'not an option', 'invalid', 1), null)

  const wrongChoice = quiz.options.find((option) => option !== quiz.answer)
  const missed = buildTrackAnswerRecord(quiz, wrongChoice, 'wrong-' + quiz.id, 2)
  const correct = buildTrackAnswerRecord(quiz, quiz.answer, 'right-' + quiz.id, 3)
  assert.equal(missed.correct, false)
  assert.equal(correct.correct, true)
  for (const record of [missed, correct]) {
    mixed.add(record)
    mixed.add(record)
    assert.equal(mixed.records.filter(({ id }) => id === record.id).length, 1)
    const retry = trackAnswerLocation(record, true)
    const review = trackAnswerLocation(record)
    assert.equal(
      readTrackQuiz(retry.params.category, retry.params.slug, retry.query.practice).mode,
      'practice',
    )
    assert.equal(
      readTrackQuiz(review.params.category, review.params.slug, undefined, review.query.review)
        .mode,
      'review',
    )
    assert.equal(trackAnswerLocation({ ...record, step: 0 }), null)
  }
}
assert.deepEqual(
  mixed.records.filter(({ kind }) => kind === 'bfs-answer').map(({ id }) => id),
  [right.id],
)
assert.equal(mixed.records.filter(({ kind }) => kind === 'track-answer').length, 4)
setActivePinia(createPinia())
const allReloaded = useAnswerStore()
allReloaded.load()
assert.equal(allReloaded.records.length, 5)
assert.equal(allReloaded.records.filter(({ kind }) => kind === 'track-answer').length, 4)
memory.set(BFS_ANSWER_STORAGE_KEY, '{broken json')
setActivePinia(createPinia())
const tracksSurvive = useAnswerStore()
tracksSurvive.load()
assert.equal(
  tracksSurvive.records.length,
  5,
  'corrupt legacy records must not affect the individual records',
)
tracksSurvive.clear()
assert.deepEqual(JSON.parse(memory.get(TRACK_ANSWER_STORAGE_KEY)), [])
console.log('verify:practice 通过：链表与 Lomuto 的预测检查点、答案轨迹、混合记录、回看和重试通过')

const courseList = makeLinkedCourseQuiz({ values: [7, 7, 9], index: 1, value: 7 })
assert.equal(courseList.answer, '节点 7（原下标 1）')
assert.equal(courseList.linkOptions.find(({ option }) => option === courseList.answer).id, 'n1')
assert.equal(new Set(courseList.options).size, courseList.options.length)
assert.equal(courseList.frames[courseList.reach].action.kind, 'allocate')
assert.equal(makeLinkedCourseQuiz({ values: [], index: 0, value: 7 }).answer, 'NULL')
assert.equal(makeLinkedCourseQuiz({ values: [7], index: 1, value: 7 }).answer, 'NULL')
assert.equal(makeLinkedCourseQuiz({ values: [7], index: 0, value: 7 }).answer, '节点 7（原下标 0）')

const courseSort = makeLomutoCourseQuiz([4, 2, 2, -1, 2])
assert.equal(courseSort.answer, '3')
assert.deepEqual(courseSort.frames[courseSort.revealAt].state.arr, [2, 2, -1, 2, 4])
assert.equal(makeLomutoCourseQuiz([2, 2]).answer, '1', 'equal values can leave the pivot in place')
assert.equal(makeLomutoCourseQuiz([4, -1]).answer, '0')

for (const quiz of [courseList, courseSort]) {
  assert.equal(trackQuizPlayback(quiz, false).frames.length, quiz.reach + 1)
  const saved = buildTrackAnswerRecord(quiz, quiz.answer, 'custom-course', 3)
  const review = trackAnswerLocation(saved)
  const retry = trackAnswerLocation(saved, true)
  assert.deepEqual(
    readTrackQuiz(quiz.category, quiz.slug, undefined, review.query.review, review.query.input)
      .question,
    quiz,
  )
  assert.deepEqual(
    readTrackQuiz(quiz.category, quiz.slug, retry.query.practice, undefined, retry.query.input)
      .question,
    quiz,
  )
  assert.equal(
    readTrackQuiz(
      quiz.category,
      'unrelated-course',
      retry.query.practice,
      undefined,
      retry.query.input,
    ),
    null,
  )
  assert.equal(
    readTrackQuiz(quiz.category, quiz.slug, retry.query.practice, undefined, 'x'.repeat(241)),
    null,
  )
  assert.equal(trackAnswerLocation({ ...saved, questionInput: 'broken' }), null)
  assert.equal(
    trackAnswerLocation({
      ...saved,
      questionInput: JSON.stringify({ ...quiz.recipe, values: ['2'] }),
    }),
    null,
  )
  assert.equal(trackAnswerLocation({ ...saved, step: quiz.reach }), null)
}
console.log('verify:practice 通过：课内预测支持自定义数据、同值节点、空表、保存回看和重做')

const oldRecord = {
  id: 'legacy-demo',
  algoKey: 'bfs',
  algoName: '旧版 BFS 演示',
  categoryName: '图结构',
  values: 'A',
  seconds: 28,
  finished: false,
  date: '2026-12-09',
  time: '10:00',
}
for (const raw of ['{bad json', 'null', 'false', '3', '{}', '"text"']) {
  memory.set(RECORDS_STORAGE_KEY, raw)
  const legacy = useRecordsStore(createPinia())
  legacy.load()
  assert.deepEqual(legacy.records, [], raw)
  assert.equal(
    memory.get(RECORDS_STORAGE_KEY),
    raw,
    'loading a damaged value must not overwrite it',
  )
}
memory.delete(RECORDS_STORAGE_KEY)
const firstVisit = useRecordsStore(createPinia())
firstVisit.load()
assert(firstVisit.records.length > 0 && firstVisit.records.every(({ id }) => id.startsWith('seed')))
const legacyRaw = JSON.stringify([
  null,
  false,
  {},
  { ...oldRecord, id: 3 },
  { ...oldRecord, algoName: [] },
  { ...oldRecord, seconds: '30' },
  { ...oldRecord, finished: null },
  oldRecord,
])
memory.set(RECORDS_STORAGE_KEY, legacyRaw)
const legacy = useRecordsStore(createPinia())
legacy.load()
assert.deepEqual(legacy.records, [oldRecord])
assert.equal(memory.get(RECORDS_STORAGE_KEY), legacyRaw)
assert.equal(legacy.totalMinutes, 0)

const liveAnswers = useAnswerStore(createPinia())
const validAnswer = liveAnswers.add(right)
const validTrack = liveAnswers.add(
  buildTrackAnswerRecord(linkedQuiz, linkedQuiz.answer, 'valid-track', 2),
)
memory.set(
  BFS_ANSWER_STORAGE_KEY,
  JSON.stringify([
    null,
    { id: 'missing-fields', kind: 'bfs-answer' },
    { ...validAnswer, correct: 'yes' },
    validAnswer,
  ]),
)
memory.set(
  TRACK_ANSWER_STORAGE_KEY,
  JSON.stringify([{ ...validTrack, algoName: null }, validTrack]),
)
memory.set(RECORDS_STORAGE_KEY, '{}')
const pinia = createPinia()
const restoredAnswers = useAnswerStore(pinia)
const restoredLegacy = useRecordsStore(pinia)
restoredAnswers.load()
restoredLegacy.load()
assert.deepEqual(restoredLegacy.records, [])
assert.deepEqual(
  restoredAnswers.records.map(({ id }) => id),
  [validTrack.id, validAnswer.id],
  'legacy duplicates must not overwrite or duplicate saved answers',
)
restoredAnswers.clear()
restoredLegacy.clear()
for (const key of [RECORDS_STORAGE_KEY, BFS_ANSWER_STORAGE_KEY, TRACK_ANSWER_STORAGE_KEY]) {
  assert.deepEqual(JSON.parse(memory.get(key)), [], key)
}
const cleared = useRecordsStore(createPinia())
cleared.load()
assert.deepEqual(cleared.records, [], 'an explicitly cleared store must remain empty after reload')
console.log('verify:practice 通过：旧记录格式、混合无效条目、两类作答隔离和清空后刷新')

// Stale stores share browser storage. Independent writes cannot replay a captured list.
memory.clear()
const tabA = useAnswerStore(createPinia())
const tabB = useAnswerStore(createPinia())
const oldWrong = {
  ...buildTrackAnswerRecord(lomutoQuiz, '3', 'old-lomuto-wrong', 5),
  date: '2026-12-09',
  time: '10:00',
}
memory.set(TRACK_ANSWER_STORAGE_KEY, JSON.stringify([oldWrong]))
tabA.load()
tabB.load()
const fixed = buildTrackAnswerRecord(lomutoQuiz, '2', 'fixed-lomuto', 5)
tabA.add(fixed)
tabB.add(wrong)
tabA.add(right)
tabB.add(right)
const tabC = useAnswerStore(createPinia())
tabC.load()
assert.deepEqual(
  tabC.records.map(({ id }) => id),
  [right.id, wrong.id, fixed.id, oldWrong.id],
)
assert.equal(tabC.records.find(({ questionId }) => questionId === lomutoQuiz.id).correct, true)
tabB.remove(oldWrong.id)
tabC.load()
assert.deepEqual(
  tabC.records.map(({ id }) => id),
  [right.id, wrong.id, fixed.id],
)
tabC.clear()
tabA.load()
assert.deepEqual(tabA.records, [])
console.log('verify:practice 通过：交错写入、旧记录删除与跨标签页清空后刷新')

// 两个工作台使用独立存储键，刷新和恢复示例都不应复活被另一页删除的演示。
memory.clear()
const firstTab = useRecordsStore(createPinia())
const secondTab = useRecordsStore(createPinia())
firstTab.load()
secondTab.load()
assert.equal(firstTab.count, 0)
assert.equal(firstTab.totalMinutes, 0)
assert.equal(firstTab.streakDays, 0)
firstTab.add({ ...oldRecord, values: [2, 1], seconds: 60 })
const firstId = firstTab.actual[0].id
secondTab.add({ ...oldRecord, values: 'A,B', seconds: 120 })
firstTab.load()
assert.equal(firstTab.count, 2)
assert.equal(firstTab.totalMinutes, 3)
assert.equal(firstTab.actual.find((row) => row.id === firstId).values, '2,1')
secondTab.remove(firstId)
firstTab.reset()
assert.equal(firstTab.count, 1)
assert.equal(firstTab.actual[0].values, 'A,B')
firstTab.clear()
secondTab.load()
assert.deepEqual(secondTab.records, [])
console.log('verify:practice 通过：演示跨标签页新增、删除、恢复示例和清空独立于作答')
