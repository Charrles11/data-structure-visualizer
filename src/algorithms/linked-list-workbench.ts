import { createLinkedInsertSteps, getLinkedInsertCode } from './linked-list-insert.ts'
import type { LinkedInsertInput, LinkedInsertMode, LinkedInsertStep } from './linked-list-insert'
import { toPlayerFrames } from '../workbench/track.ts'

function toState({ snapshot, action }: LinkedInsertStep) {
  const { nodes, slotCount, headId, predecessorId, newNodeId, reachableIds } = snapshot
  const repeated = new Set(nodes.map((n) => n.value)).size !== nodes.length
  const reachable = new Set(reachableIds)
  const pointers = [
    { label: 'head', id: headId, tone: 'pri' },
    { label: 'prev', id: predecessorId, tone: 'cyan' },
    { label: 'node', id: newNodeId, tone: 'gold' },
  ].filter(({ id }) => id !== null)
  const active = {
    init: headId,
    startSearch: predecessorId,
    advanceSearch: predecessorId,
    allocate: newNodeId,
    writeNext: action.kind === 'writeNext' ? action.sourceId : null,
    writeHead: headId,
  }[action.kind]

  return {
    kind: 'linked' as const,
    slotCount,
    nodes: nodes.map(({ id, value, slot, next }, originalIndex) => ({
      changeLabel: repeated
        ? id === newNodeId
          ? `新节点 ${value}`
          : `原[${originalIndex}] ${value}`
        : undefined,
      id,
      val: value,
      slot,
      next,
      detached: id !== newNodeId && !reachable.has(id),
    })),
    pointers,
    active,
    newId: newNodeId !== null && !reachable.has(newNodeId) ? newNodeId : null,
    linkFrom: action.kind === 'writeNext' ? action.sourceId : null,
    linkTo: action.kind === 'writeNext' ? action.after : null,
    note: headId === null ? 'head → NULL' : '∅ 表示 NULL',
  }
}

export function buildLinkedInsertTrack(
  mode: LinkedInsertMode = 'correct',
  input?: LinkedInsertInput,
) {
  const listing = getLinkedInsertCode(mode, input)
  const preamble = ['struct Node { int value; Node* next; };', '', 'void insertAt(Node*& head) {']
  const code = [...preamble, ...listing.map(({ text }) => '    ' + text), '}']
  const anchorLines = Object.fromEntries(
    listing.map(({ anchor }, i) => [anchor, i + preamble.length]),
  )
  const frames = toPlayerFrames(createLinkedInsertSteps(mode, input), {
    anchorLines,
    toState,
    toVars: ({ snapshot }) => {
      const name = (id: string | null) =>
        snapshot.nodes.find((node) => node.id === id)?.value ?? 'NULL'
      return [
        { k: 'head', v: name(snapshot.headId) },
        { k: 'prev', v: name(snapshot.predecessorId) },
        { k: '沿 next 移动', v: snapshot.searchMoves },
        { k: '引用写入次数', v: snapshot.referenceWrites },
      ]
    },
  })
  return { code, frames }
}

const defaultTrack = buildLinkedInsertTrack()
export const linkedInsertWorkbenchDemo = {
  code: defaultTrack.code,
  noInput: true,
  build: () => buildLinkedInsertTrack().frames,
}
