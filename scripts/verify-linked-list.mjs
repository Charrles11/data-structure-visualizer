import assert from 'node:assert/strict'
import {
  createLinkedInsertSteps,
  getLinkedInsertCode,
  LINKED_WRONG_INSERT_CHECKPOINT,
  parseLinkedInsertInput,
} from '../src/algorithms/linked-list-insert.ts'

const slots = new Map([
  ['n0', { value: 10, slot: 0 }],
  ['n1', { value: 20, slot: 1 }],
  ['n2', { value: 40, slot: 3 }],
  ['n3', { value: 30, slot: 2 }],
])

function traverse(snapshot) {
  const byId = new Map(snapshot.nodes.map((node) => [node.id, node]))
  const visited = new Set()
  let id = snapshot.headId
  while (id !== null && !visited.has(id)) {
    assert(byId.has(id), '引用指向了不存在的节点 ' + id)
    visited.add(id)
    id = byId.get(id).next
  }
  return {
    ids: [...visited],
    values: [...visited].map((nodeId) => byId.get(nodeId).value),
    cycle: id,
  }
}

function nextOf(step, id) {
  const node = step.snapshot.nodes.find((node) => node.id === id)
  assert(node, '缺少节点 ' + id)
  return node.next
}

function verifySteps(mode, steps) {
  const code = getLinkedInsertCode(mode)
  assert.deepEqual(
    steps.map(({ action }) => action.kind),
    ['init', 'startSearch', 'advanceSearch', 'allocate', 'writeNext', 'writeNext'],
  )
  assert.deepEqual(
    steps.map(({ snapshot }) => snapshot.searchMoves),
    [0, 0, 1, 1, 1, 1],
  )
  assert.deepEqual(
    steps.map(({ snapshot }) => snapshot.referenceWrites),
    [0, 0, 0, 0, 1, 2],
  )
  assert.deepEqual(
    steps.map(({ snapshot }) => snapshot.predecessorId),
    [null, 'n0', 'n1', 'n1', 'n1', 'n1'],
  )
  assert.deepEqual(
    steps.map(({ snapshot }) => snapshot.newNodeId),
    [null, null, null, 'n3', 'n3', 'n3'],
  )

  for (const [index, step] of steps.entries()) {
    const { snapshot, action } = step
    const path = traverse(snapshot)
    assert.deepEqual(snapshot.reachableIds, path.ids)
    assert.equal(snapshot.cycleEntryId, path.cycle)
    assert.deepEqual(step.codeAnchors, [code[index].anchor])
    assert.ok(step.explanation.trim())
    assert.equal(snapshot.headId, 'n0')

    const nodesById = new Map(snapshot.nodes.map((node) => [node.id, node]))
    assert.equal(nodesById.size, snapshot.nodes.length, '同一帧的节点 ID 必须唯一')
    for (const { id, value, slot, next } of snapshot.nodes) {
      assert.deepEqual({ value, slot }, slots.get(id), '节点 ID 和位置必须保持稳定')
      assert(next === null || nodesById.has(next))
    }

    if (action.kind === 'writeNext') {
      assert.equal(nextOf(steps[index - 1], action.sourceId), action.before)
      assert.equal(nextOf(step, action.sourceId), action.after)
      for (const node of snapshot.nodes.filter((node) => node.id !== action.sourceId)) {
        assert.equal(nextOf(steps[index - 1], node.id), node.next, '每个改线步骤只修改一条引用')
      }
    }

    if (index > 0) {
      const previous = steps[index - 1].snapshot
      assert.notEqual(snapshot, previous)
      assert.notEqual(snapshot.nodes, previous.nodes)
      for (const node of previous.nodes) assert.notEqual(nodesById.get(node.id), node)
    }
  }

  assert.deepEqual(traverse(steps[0].snapshot).values, [10, 20, 40])
  assert.equal(steps[0].snapshot.nodes.length, 3)
  assert.equal(nextOf(steps[3], 'n3'), null)
}

const correct = createLinkedInsertSteps('correct')
const correctAtFirstBuild = JSON.stringify(correct)
const incorrect = createLinkedInsertSteps('wrong-order')
verifySteps('correct', correct)
verifySteps('wrong-order', incorrect)
assert.equal(JSON.stringify(correct), correctAtFirstBuild, '生成错例后正例历史帧仍应还原')
assert.deepEqual(createLinkedInsertSteps('correct'), correct, '重启正例应得到一致的数据')
assert.notEqual(incorrect[0].snapshot.nodes[0], correct[0].snapshot.nodes[0])

assert.equal(nextOf(correct[4], 'n1'), 'n2', '新节点接住 40 后，20 仍指向 40')
assert.equal(nextOf(correct[4], 'n3'), 'n2')
assert.deepEqual(traverse(correct[4].snapshot).values, [10, 20, 40])
assert.deepEqual(traverse(correct[5].snapshot), {
  ids: ['n0', 'n1', 'n3', 'n2'],
  values: [10, 20, 30, 40],
  cycle: null,
})
assert.equal(nextOf(correct[5], 'n2'), null)

assert.deepEqual(traverse(incorrect[4].snapshot), {
  ids: ['n0', 'n1', 'n3'],
  values: [10, 20, 30],
  cycle: null,
})
assert.equal(nextOf(incorrect[4], 'n3'), null, '第一次改线时还没有自环')
assert.equal(
  incorrect.findIndex((step) => step.checkpointId === LINKED_WRONG_INSERT_CHECKPOINT),
  4,
)
assert.equal(nextOf(incorrect[5], 'n3'), 'n3')
assert.deepEqual(traverse(incorrect[5].snapshot), {
  ids: ['n0', 'n1', 'n3'],
  values: [10, 20, 30],
  cycle: 'n3',
})
assert.equal(nextOf(incorrect[5], 'n2'), null, '不可达的 40 仍存在于快照')
assert.deepEqual(
  getLinkedInsertCode('wrong-order')
    .slice(-2)
    .map(({ text }) => text),
  ['prev->next = node;', 'node->next = prev->next;'],
)

const empty = { values: [], index: 0, value: 30 }
const head = { values: [10, 20], index: 0, value: 30 }
const tail = { values: [10, 20], index: 2, value: 30 }
const cases = [
  empty,
  head,
  tail,
  { values: [10, 10, 40, 40, 50], index: 3, value: 40 },
  { values: [99, -99], index: 1, value: -99 },
  { values: Array.from({ length: 16 }, (_, i) => i), index: 16, value: 99 },
]

for (const input of cases) {
  const { values, index, value } = input
  const original = structuredClone(input)
  const steps = createLinkedInsertSteps('correct', input)
  const start = steps[0].snapshot
  const final = steps.at(-1).snapshot
  const newId = 'n' + values.length
  const expectedIds = values.map((_, i) => 'n' + i)
  expectedIds.splice(index, 0, newId)
  const expectedValues = [...values.slice(0, index), value, ...values.slice(index)]
  const expectedMoves = Math.max(index - 1, 0)
  const anchors = getLinkedInsertCode('correct', input).map(({ anchor }) => anchor)

  assert.deepEqual(input, original, '生成轨迹不能修改输入数组')
  assert.deepEqual(traverse(start).values, values)
  assert.equal(start.headId, values.length ? 'n0' : null)
  assert.equal(start.newNodeId, null)
  assert.equal(start.searchMoves, 0)
  assert.equal(start.referenceWrites, 0)
  assert.deepEqual(traverse(final), { ids: expectedIds, values: expectedValues, cycle: null })
  assert.equal(final.searchMoves, expectedMoves)
  assert.equal(final.referenceWrites, 2)
  assert.equal(nextOf(steps.at(-1), expectedIds.at(-1)), null)
  assert.deepEqual(
    steps.map(({ action }) => action.kind),
    index === 0
      ? ['init', 'allocate', 'writeNext', 'writeHead']
      : [
          'init',
          'startSearch',
          ...Array(expectedMoves).fill('advanceSearch'),
          'allocate',
          'writeNext',
          'writeNext',
        ],
  )

  for (const [stepIndex, step] of steps.entries()) {
    const { snapshot, action } = step
    assert.equal(snapshot.slotCount, values.length + 1)
    assert.equal(snapshot.cycleEntryId, null)
    assert.deepEqual(snapshot.reachableIds, traverse(snapshot).ids)
    assert.equal(new Set(snapshot.nodes.map((node) => node.id)).size, snapshot.nodes.length)
    assert.ok(
      step.codeAnchors.length && step.codeAnchors.every((anchor) => anchors.includes(anchor)),
    )
    const previous = steps[stepIndex - 1]?.snapshot
    for (const node of snapshot.nodes) {
      assert.equal(node.slot, expectedIds.indexOf(node.id), '每个节点的槽位跨帧稳定')
      assert(node.next === null || snapshot.nodes.some((target) => target.id === node.next))
      if (previous)
        assert.notEqual(
          node,
          previous.nodes.find((old) => old.id === node.id),
        )
    }
    if (!previous) continue
    if (action.kind === 'writeNext') {
      assert.equal(nextOf(steps[stepIndex - 1], action.sourceId), action.before)
      assert.equal(nextOf(step, action.sourceId), action.after)
      assert.equal(snapshot.headId, previous.headId)
    }
    if (action.kind === 'writeHead') {
      assert.equal(previous.headId, action.before)
      assert.equal(snapshot.headId, action.after)
    }
  }
}

assert.deepEqual(createLinkedInsertSteps('correct', empty).at(-1).action, {
  kind: 'writeHead',
  before: null,
  after: 'n0',
})
assert.equal(nextOf(createLinkedInsertSteps('correct', head)[2], 'n2'), 'n0')
assert.equal(nextOf(createLinkedInsertSteps('correct', tail).at(-2), 'n2'), null)
assert.deepEqual(
  getLinkedInsertCode('correct', head)
    .slice(-2)
    .map((line) => line.text),
  ['node->next = head;', 'head = node;'],
)

const draft = { values: '10， 10 -99, 99', index: '2', value: '-0' }
assert.deepEqual(parseLinkedInsertInput(draft), {
  input: { values: [10, 10, -99, 99], index: 2, value: 0 },
})
assert.deepEqual(parseLinkedInsertInput({ values: ' ', index: '0', value: '30' }), { input: empty })
for (const [key, invalid] of [
  ['values', '10,,20'],
  ['values', '，'],
  ['values', '1 2.5'],
  ['values', '100'],
  ['values', Array(17).fill(1).join(' ')],
  ['index', '-1'],
  ['index', '5'],
  ['index', ''],
  ['index', '1.5'],
  ['value', '-100'],
  ['value', '100'],
  ['value', '1e1'],
  ['value', ''],
]) {
  assert.deepEqual(Object.keys(parseLinkedInsertInput({ ...draft, [key]: invalid }).errors), [key])
}
assert.deepEqual(
  Object.keys(parseLinkedInsertInput({ values: '', index: '1', value: '1.5' }).errors),
  ['index', 'value'],
)
assert.throws(() => createLinkedInsertSteps('correct', { ...empty, index: 1 }), RangeError)
assert.throws(() => getLinkedInsertCode('correct', { ...tail, value: Infinity }), RangeError)
assert.throws(() => createLinkedInsertSteps('wrong-order', head), /固定样例/u)

console.log('单链表插入验证通过，覆盖固定正误轨迹、边界插入、重复值、字段校验和独立快照。')
