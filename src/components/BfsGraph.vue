<script setup lang="ts">
import { computed } from 'vue'
import type { BfsInput, BfsStep } from '../algorithms/bfs'

const props = defineProps<{ input: BfsInput; step: BfsStep; diamond: boolean }>()
const positions = computed(() => {
  const diamondPositions = [[112, 155], [260, 70], [260, 240], [408, 155]]
  return new Map(props.input.nodes.map((node, index) => {
    const angle = index / props.input.nodes.length * Math.PI * 2 - Math.PI / 2
    const [x, y] = props.diamond
      ? diamondPositions[index]
      : [260 + (props.input.nodes.length === 1 ? 0 : Math.cos(angle) * 184),
         155 + (props.input.nodes.length === 1 ? 0 : Math.sin(angle) * 105)]
    return [node, { x, y }]
  }))
})

function nodeState(node: string) {
  if (props.step.snapshot.current === node) return 'current'
  if (props.step.snapshot.processed.includes(node)) return 'processed'
  if (props.step.snapshot.distance.has(node)) return 'queued'
  return 'unseen'
}

function isActiveEdge(from: string, to: string) {
  const action = props.step.action
  return 'from' in action && (
    (action.from === from && action.node === to) || (action.from === to && action.node === from)
  )
}
</script>

<template>
  <svg class="graph" viewBox="0 0 520 310" aria-hidden="true">
    <line v-for="[from, to] in input.edges" :key="`${from}-${to}`"
      :x1="positions.get(from)?.x" :y1="positions.get(from)?.y"
      :x2="positions.get(to)?.x" :y2="positions.get(to)?.y"
      class="graph-edge" :class="{ active: isActiveEdge(from, to) }" />
    <g v-for="node in input.nodes" :key="node"
      :data-graph-node="node"
      :transform="`translate(${positions.get(node)?.x},${positions.get(node)?.y})`"
      class="graph-node" :class="nodeState(node)">
      <circle v-if="nodeState(node) === 'current'" class="node-ring" r="35" />
      <circle class="node-body" r="27" />
      <text :font-size="node.length > 4 ? 12 : 18" text-anchor="middle" dominant-baseline="central">{{ node }}</text>
      <text v-if="step.snapshot.distance.has(node)" text-anchor="middle" y="46" class="graph-distance">距离 {{ step.snapshot.distance.get(node) }}</text>
    </g>
  </svg>
</template>
