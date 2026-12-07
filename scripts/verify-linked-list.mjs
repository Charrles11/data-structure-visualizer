import assert from 'node:assert/strict'
import { createLinkedInsertSteps, getLinkedInsertCode } from '../src/algorithms/linked-list-insert.ts'

const slots = new Map([
  ['n0', { value: 10, slot: 0 }],
  ['n1', { value: 20, slot: 1 }],
  ['n2', { value: 40, slot: 3 }],
  ['n3', { value: 30, slot: 2 }],
])

function traverse(snapshot) {
  const byId = new Map(snapshot.nodes.map(node => [node.id, node]))
  const visited = new Set()
  let id = snapshot.headId
  while (id !== null && !visited.has(id)) {
    assert(byId.has(id), '引用指向了不存在的节点 ' + id)
    visited.add(id)
    id = byId.get(id).next
  }
  return { ids: [...visited], values: [...visited].map(nodeId => byId.get(nodeId).value), cycle: id }
}

function nextOf(step, id) {
  const node = step.snapshot.nodes.find(node => node.id === id)
  assert(node, '缺少节点 ' + id)
  return node.next
}

function verifySteps(mode, steps) {
  const code = getLinkedInsertCode(mode)
  assert.deepEqual(steps.map(({ action }) => action.kind), [
    'init', 'startSearch', 'advanceSearch', 'allocate', 'writeNext', 'writeNext',
  ])
  assert.deepEqual(steps.map(({ snapshot }) => snapshot.searchMoves), [0, 0, 1, 1, 1, 1])
  assert.deepEqual(steps.map(({ snapshot }) => snapshot.referenceWrites), [0, 0, 0, 0, 1, 2])
  assert.deepEqual(steps.map(({ snapshot }) => snapshot.predecessorId), [null, 'n0', 'n1', 'n1', 'n1', 'n1'])
  assert.deepEqual(steps.map(({ snapshot }) => snapshot.newNodeId), [null, null, null, 'n3', 'n3', 'n3'])

  for (const [index, step] of steps.entries()) {
    const { snapshot, action } = step
    const path = traverse(snapshot)
    assert.deepEqual(snapshot.reachableIds, path.ids)
    assert.equal(snapshot.cycleEntryId, path.cycle)
    assert.deepEqual(step.codeAnchors, [code[index].anchor])
    assert.ok(step.explanation.trim())
    assert.equal(snapshot.headId, 'n0')

    const nodesById = new Map(snapshot.nodes.map(node => [node.id, node]))
    assert.equal(nodesById.size, snapshot.nodes.length, '同一帧的节点 ID 必须唯一')
    for (const { id, value, slot, next } of snapshot.nodes) {
      assert.deepEqual({ value, slot }, slots.get(id), '节点 ID 和位置必须保持稳定')
      assert(next === null || nodesById.has(next))
    }

    if (action.kind === 'writeNext') {
      assert.equal(nextOf(steps[index - 1], action.sourceId), action.before)
      assert.equal(nextOf(step, action.sourceId), action.after)
      for (const node of snapshot.nodes.filter(node => node.id !== action.sourceId)) {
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
assert.equal(nextOf(incorrect[5], 'n3'), 'n3')
assert.deepEqual(traverse(incorrect[5].snapshot), {
  ids: ['n0', 'n1', 'n3'],
  values: [10, 20, 30],
  cycle: 'n3',
})
assert.equal(nextOf(incorrect[5], 'n2'), null, '不可达的 40 仍存在于快照')
assert.deepEqual(getLinkedInsertCode('wrong-order').slice(-2).map(({ text }) => text), [
  'prev->next = node;',
  'node->next = prev->next;',
])

console.log('单链表插入验证通过：正误各 6 帧，检查引用、计数、代码锚点、回退和轨迹独立性。')
