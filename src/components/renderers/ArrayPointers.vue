<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { indexMarkers } from '@/algorithms/frame-change.js'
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

const rowStep = computed(() => props.layout.rowStep ?? (props.readable ? 38 : props.wide ? 34 : 28))

const basePointerY = computed(() => {
  const { baseY, boxH } = props.layout
  if (props.layout.pointerY != null) return props.layout.pointerY
  if (props.readable) return baseY + (props.bars ? 77 : boxH / 2 + 78)
  if (props.bars) return baseY + (props.wide ? 58 : 42)
  return baseY + boxH / 2 + (props.wide ? 56 : 46)
})

const items = computed(() => {
  const out = []
  for (const marker of indexMarkers(props.state ?? {}).values()) {
    const cell = props.cells[marker.i]
    if (!cell) continue
    out.push({
      ...marker,
      x: cell.cx,
      y: basePointerY.value + marker.rank * rowStep.value,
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
  const byId = new Map(
    [...root.querySelectorAll('[data-pointer]')].map((el) => [el.dataset.pointer, el]),
  )
  for (const move of pointers) {
    const el = byId.get(move.id)
    if (!el) continue
    // 只沿同一行移动到相邻槽。远跳会越过未访问的元素，换行会短暂盖住同槽标签。
    const distance = move.from - move.to
    if (Math.abs(distance) !== 1 || move.fromRank !== move.toRank) continue
    // 同槽分开时，另一标签可能已经补到起点。只有一起平移时才能共用这条路径。
    const occupant = items.value.find((m) => m.i === move.from && m.rank === move.fromRank)
    if (
      occupant &&
      !pointers.some(
        (other) =>
          other.id === occupant.id &&
          other.fromRank === move.fromRank &&
          other.from - other.to === distance,
      )
    )
      continue
    animate(
      el,
      [{ transform: `translateX(${distance * slot}px)` }, { transform: 'translateX(0)' }],
      { duration: props.motion.pointerDuration ?? 200, easing: 'cubic-bezier(.22,.72,.3,1)' },
    )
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
        v-if="m.rank === 0"
        :d="
          layout.pointerY != null
            ? `M${m.x - 4},${m.y} l4,-4 4,4 Z`
            : `M${m.x - 5},${m.y - 7} L${m.x + 5},${m.y - 7} L${m.x},${m.y} Z`
        "
        class="cv__ptrArrow"
        :class="`tone-${m.tone || 'pri'}`"
      />
      <text :x="m.x" :y="m.y + 14" class="cv__ptr" :class="`tone-${m.tone || 'pri'}`">
        {{ m.label }}
      </text>
    </g>
  </g>
</template>
