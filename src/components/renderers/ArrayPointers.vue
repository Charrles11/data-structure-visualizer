<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useTeachingMotion } from '@/composables/useTeachingMotion'

const props = defineProps({
  state: { type: Object, default: null },
  cells: { type: Array, required: true },
  layout: { type: Object, required: true },
  bars: Boolean,
  readable: Boolean,
  wide: Boolean,
  change: { type: Object, default: null },
  motion: { type: Object, default: null },
})

const layer = ref(null)

const rowStep = computed(() => (props.readable ? 38 : props.wide ? 34 : 28))

const basePointerY = computed(() => {
  const { baseY, boxH } = props.layout
  if (props.readable) return baseY + (props.bars ? 77 : boxH / 2 + 78)
  if (props.bars) return baseY + (props.wide ? 58 : 42)
  return baseY + boxH / 2 + (props.wide ? 56 : 46)
})

const items = computed(() => {
  const list = props.state?.markers || []
  const stacks = new Map()
  const seenLabels = new Map()
  const out = []
  for (const m of list) {
    if (!m || !Number.isInteger(m.i)) continue
    const cell = props.cells[m.i]
    if (!cell) continue
    const base = String(m.label ?? '')
    const count = (seenLabels.get(base) ?? 0) + 1
    seenLabels.set(base, count)
    const id = count === 1 ? base : `${base}#${count}`
    const rank = stacks.get(m.i) ?? 0
    stacks.set(m.i, rank + 1)
    out.push({
      ...m,
      id,
      rank,
      x: cell.cx,
      y: basePointerY.value + rank * rowStep.value,
    })
  }
  return out
})

function cancelVisibleAnimations() {
  if (!document.hidden || !layer.value) return
  for (const el of layer.value.querySelectorAll('[data-pointer]')) {
    for (const anim of el.getAnimations()) anim.cancel()
  }
}

onMounted(() => document.addEventListener('visibilitychange', cancelVisibleAnimations))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', cancelVisibleAnimations))

useTeachingMotion(props, ({ pointers }, animate) => {
  const root = layer.value
  if (!pointers?.length || !root || props.motion?.reverse) return
  const slot = props.layout.slot
  const stepY = rowStep.value
  const byId = new Map(
    [...root.querySelectorAll('[data-pointer]')].map((el) => [el.dataset.pointer, el]),
  )
  for (const move of pointers) {
    const el = byId.get(move.id)
    if (!el) continue
    const dx = (move.from - move.to) * slot
    const dy = (move.fromRank - move.toRank) * stepY
    if (!dx && !dy) continue
    animate(el, [
      { transform: `translate(${dx}px, ${dy}px)` },
      { transform: 'translate(0px, 0px)' },
    ])
  }
})
</script>

<template>
  <g v-if="items.length" ref="layer" class="array-pointers">
    <g
      v-for="m in items"
      :key="m.id"
      class="array-pointer"
      :data-pointer="m.id"
      :data-pointer-index="m.i"
    >
      <path
        :d="`M${m.x - 5},${m.y - 7} L${m.x + 5},${m.y - 7} L${m.x},${m.y} Z`"
        class="cv__ptrArrow"
        :class="`tone-${m.tone || 'pri'}`"
      />
      <text :x="m.x" :y="m.y + 14" class="cv__ptr" :class="`tone-${m.tone || 'pri'}`">
        {{ m.label }}
      </text>
    </g>
  </g>
</template>
