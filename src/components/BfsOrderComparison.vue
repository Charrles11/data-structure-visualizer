<script setup lang="ts">
import { computed } from 'vue'
import { createBfsSteps } from '../algorithms/bfs'
import type { BfsInput, NeighborOrder } from '../algorithms/bfs'

const props = defineProps<{ input: BfsInput }>()
const emit = defineEmits<{ inspect: []; track: [node: string] }>()

function resultFor(order: NeighborOrder) {
  return createBfsSteps({ ...props.input, order }).at(-1)!.snapshot
}

const comparison = computed(() => {
  const ascending = resultFor('asc')
  const descending = resultFor('desc')
  const rows = props.input.nodes.map((node) => ({
    node,
    distance: ascending.distance.get(node) ?? '不可达',
    ascParent: ascending.parent.get(node) ?? '—',
    descParent: descending.parent.get(node) ?? '—',
  }))

  return {
    rows,
    ascending: ascending.processed.join(' → '),
    descending: descending.processed.join(' → '),
    changedParents: rows.filter((row) => row.ascParent !== row.descParent).map((row) => row.node),
  }
})

function onToggle(event: Event) {
  if ((event.currentTarget as HTMLDetailsElement).open) emit('inspect')
}
</script>

<template>
  <details class="panel order-comparison" @toggle="onToggle">
    <summary>对比两种邻居顺序</summary>
    <p>
      从同一起点 {{ input.start }} 出发。BFS
      逐层扩展，所以最短距离不变。同层访问的先后会影响节点最先被谁发现。
    </p>
    <dl class="order-traces">
      <div>
        <dt>标签升序 · 出队顺序</dt>
        <dd class="mono">{{ comparison.ascending }}</dd>
      </div>
      <div>
        <dt>标签降序 · 出队顺序</dt>
        <dd class="mono">{{ comparison.descending }}</dd>
      </div>
    </dl>
    <table>
      <thead>
        <tr>
          <th scope="col">节点</th>
          <th scope="col">最短距离</th>
          <th scope="col">升序父节点</th>
          <th scope="col">降序父节点</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in comparison.rows"
          :key="row.node"
          :class="{ 'parent-diff': row.ascParent !== row.descParent }"
        >
          <th scope="row">
            <button type="button" @click="emit('track', row.node)">追踪 {{ row.node }}</button>
          </th>
          <td>{{ row.distance }}</td>
          <td>{{ row.ascParent }}</td>
          <td>{{ row.descParent }}</td>
        </tr>
      </tbody>
    </table>
    <p>
      {{
        comparison.changedParents.length
          ? '两次运行中，以下节点的父节点不同：' + comparison.changedParents.join('、') + '。'
          : '这张图在两种邻居顺序下，所有节点的父节点相同。'
      }}
    </p>
  </details>
</template>
