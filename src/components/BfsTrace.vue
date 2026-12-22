<script setup lang="ts">
import { computed, ref } from 'vue'
import type { BfsInput, BfsStep, NeighborOrder } from '../algorithms/bfs'
import { compareNodeEvent, eventName, nodeEvents } from '../algorithms/bfs-trace'

const props = defineProps<{
  input: BfsInput
  steps: readonly BfsStep[]
  cursor: number
  node: string
  origin: number
  originOrder: NeighborOrder
}>()
defineEmits<{ visit: [index: number, order: NeighborOrder]; close: []; code: [] }>()
const events = computed(() => nodeEvents(props.steps, props.node))
const current = computed(() => events.value.find((event) => event.index === props.cursor))
const reference = computed(() => current.value ?? events.value[0])
const comparison = computed(() => compareNodeEvent(props.input, props.node, reference.value))
const heading = ref<HTMLElement>()
defineExpose({ focus: () => heading.value?.focus() })

function orderLabel(order: NeighborOrder) {
  return order === 'asc' ? '升序' : '降序'
}
function queueText(queue: readonly string[]) {
  return '[' + queue.join(', ') + ']'
}
const snapshot = computed(() => props.steps[props.cursor].snapshot)
const status = computed(() => {
  const node = props.node
  if (snapshot.value.current === node) return '处理中'
  if (snapshot.value.processed.includes(node)) return '已处理'
  if (snapshot.value.queue.includes(node)) return '在队列中'
  return '尚未发现'
})
</script>
<template>
  <section class="trail" :aria-label="node + ' 的轨迹'">
    <div class="head">
      <strong ref="heading" tabindex="-1">追踪 {{ node }}</strong>
      <button type="button" @click="$emit('close')">
        {{ originOrder === input.order ? '' : orderLabel(originOrder) + ' · ' }}返回第
        {{ origin }} 步
      </button>
    </div>
    <template v-if="reference">
      <p class="state" role="status">
        第 {{ cursor }} 步 · {{ status
        }}<template v-if="snapshot.distance.has(node)">
          · 父节点 {{ snapshot.parent.get(node) ?? '无' }} · 距离 {{ snapshot.distance.get(node) }}
        </template>
      </p>
      <ol class="events" aria-label="节点经历">
        <li v-for="event in events" :key="event.index">
          <button
            type="button"
            :aria-current="cursor === event.index ? 'step' : undefined"
            @click="$emit('visit', event.index, input.order)"
          >
            <span>第 {{ event.index }} 步</span><strong>{{ event.label }}</strong>
          </button>
        </li>
      </ol>
      <div v-if="current" class="detail">
        <p>{{ steps[cursor].explanation }}</p>
        <p class="mono">
          队列 {{ queueText(current.beforeQueue) }}
          <template v-if="current.beforeQueue.join() !== current.queue.join()">
            → {{ queueText(current.queue) }}</template
          >
          <template v-else>（未改变）</template>
        </p>
        <div class="detail-actions">
          <button
            v-if="current.kind === 'skip'"
            type="button"
            @click="$emit('visit', events[0].index, input.order)"
          >
            回看首次入队
          </button>
          <button type="button" @click="$emit('code')">查看本步代码</button>
        </div>
      </div>
      <div class="comparison">
        <p>
          对照{{ eventName(reference)
          }}<template v-if="!current"> · 选择节点经历可对照其他事件</template>
        </p>
        <div class="pair">
          <button
            v-for="row in comparison"
            :key="row.order"
            type="button"
            :disabled="!row.event"
            :aria-pressed="input.order === row.order"
            @click="row.event && $emit('visit', row.event.index, row.order)"
          >
            <b
              >{{ orderLabel(row.order)
              }}<template v-if="row.event"> · 第 {{ row.event.index }} 步</template></b
            >
            <template v-if="row.event">
              <span>{{ row.event.label }}</span>
              <span>父节点 {{ row.event.parent ?? '无' }} · 距离 {{ row.event.distance }}</span>
            </template>
            <span v-else>此顺序没有对应事件</span>
          </button>
        </div>
        <small v-if="comparison[0].event && comparison[1].event">
          {{
            comparison[0].event.parent === comparison[1].event.parent
              ? '两种顺序下父节点和最短距离相同。'
              : '父节点随访问顺序改变，最短距离保持不变。'
          }}
        </small>
      </div>
    </template>
    <p v-else>从 {{ input.start }} 无法到达 {{ node }}，没有入队、出队或跳过记录。</p>
  </section>
</template>
<style scoped>
.trail {
  display: grid;
  gap: 8px;
  margin-block: 8px;
  color: var(--text1);
}
.head,
.events,
.detail-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.head {
  justify-content: space-between;
}
.events {
  padding: 0;
  margin: 0;
  list-style: none;
}
.events button {
  display: grid;
  gap: 2px;
  text-align: left;
}
.events span,
.state {
  font-size: 0.8rem;
  color: var(--text2);
}
.trail p {
  margin: 0;
}
.detail {
  padding: 8px 10px;
  display: grid;
  gap: 5px;
  background: var(--bg3);
  border-radius: 9px;
}
.detail-actions button,
.events button,
.head button {
  min-height: 36px;
  padding: 5px 9px;
}
.comparison {
  display: grid;
  gap: 6px;
}
.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.pair button {
  display: grid;
  gap: 2px;
  text-align: left;
  overflow-wrap: anywhere;
  font-size: 0.82rem;
}
button[aria-pressed='true'],
button[aria-current] {
  background: var(--primary-soft);
  border-color: var(--primary);
}
small {
  color: var(--text2);
}
@media (max-width: 720px) {
  .trail button {
    min-height: 44px;
  }
}
</style>
