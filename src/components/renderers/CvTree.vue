<script setup>
import { useStepTransition } from '@/composables/useStepTransition'
/**
 * 树渲染器：二叉树 / BST / AVL / 红黑树 / B 树 / 哈夫曼 / 线索 / 堆
 *
 * state 约定
 *   nodes    : [{ id, val, left, right, tone?, keys?, thread? }]   left/right 存子节点 id
 *   root     : 根节点 id
 *   visited  : [id]     已访问
 *   path     : [id]     当前搜索路径
 *   active   : 当前节点 id
 *   hint     : [{ id, text }]   节点旁小标注（BF、权值编码等）
 *   note     : 顶部提示
 *   arrayMode: true 时按层序数组布局（哈夫曼顺序存储 / 堆）
 *
 * tone（节点配色）
 *   'red' / 'black'  —— 红黑树
 *   'new'            —— 刚插入
 *   'split'          —— B 树分裂中
 *   'rot'            —— 旋转支点
 *
 * keys（B 树多关键字节点）：给了 keys 就画圆角矩形，按关键字分格
 */
import { computed, ref, watch } from 'vue'

import { useNodeSelection } from '@/composables/useNodeSelection'

const emit = defineEmits(['inspect', 'select'])
const props = defineProps({
  mobile: Boolean,
  visiting: Boolean,
  motion: Object,
  change: Object,
  selection: { default: undefined },
  state: { type: Object, default: null },
  empty: { type: Boolean, default: false },
})

const VB_W = 1000
const VB_H = 540
const focusTree = computed(() => props.state?.traversal || props.state?.avl)
const smallTree = computed(() => props.mobile && !focusTree.value)
const R = computed(() => (focusTree.value ? (props.mobile ? 40 : 28) : smallTree.value ? 44 : 22))

const nodes = computed(() => props.state?.nodes || [])
const { nodeProps, incident } = useNodeSelection(nodes, emit, props)

function treeButton(n) {
  const attrs = nodeProps(n, n.keys?.join('、') ?? n.val ?? n.id)
  if (props.state?.avl) {
    const role =
      n.id === adjustment.value?.pivotId ? '，旋转支点' : Math.abs(n.balance) > 1 ? '，失衡' : ''
    attrs['aria-label'] += `，平衡因子 ${n.balance}${role}`
  }
  if (props.visiting) {
    attrs['aria-label'] = '选择访问节点 ' + n.val
    attrs['aria-pressed'] = n.done
  }
  return attrs
}
function layout(state) {
  const list = state?.nodes ?? []
  if (!list.length) return new Map()
  const m = new Map()

  // 显式给了 x/y（0~1）直接用
  if (list.every((n) => typeof n.x === 'number' && typeof n.y === 'number')) {
    list.forEach((n) => m.set(n.id, { x: 70 + n.x * (VB_W - 140), y: 90 + n.y * (VB_H - 200) }))
    return m
  }

  // 多叉（B 树）：kids 数组存在时按层均分，同层节点等距铺开
  if (list.some((n) => Array.isArray(n.kids))) {
    const byId2 = new Map(list.map((n) => [n.id, n]))
    const rootId2 = state?.root ?? list[0].id
    const levels = []
    const seen2 = new Set()
    const queue = [[rootId2, 0]]
    while (queue.length) {
      const [id, d] = queue.shift()
      if (seen2.has(id)) continue
      seen2.add(id)
      const nd = byId2.get(id)
      if (!nd) continue
      if (!levels[d]) levels[d] = []
      levels[d].push(id)
      const kids = Array.isArray(nd.kids) ? nd.kids : [nd.left, nd.right].filter((v) => v != null)
      kids.forEach((k) => queue.push([k, d + 1]))
    }
    const out2 = new Map()
    const depthN = Math.max(levels.filter(Boolean).length - 1, 1)
    levels.forEach((ids, d) => {
      if (!ids) return
      const n = ids.length
      ids.forEach((id, i) => {
        out2.set(id, {
          x: 70 + ((i + 0.5) / n) * (VB_W - 140),
          y: 80 + (d / depthN) * (VB_H - 210),
        })
      })
    })
    // 没被 BFS 覆盖的节点丢到最后一层
    list.forEach((n, i) => {
      if (!out2.has(n.id)) {
        out2.set(n.id, { x: 70 + ((i + 0.5) / list.length) * (VB_W - 140), y: VB_H - 90 })
      }
    })
    return out2
  }

  const byId = new Map(list.map((n) => [n.id, n]))
  const rootId = state?.root ?? list[0].id

  let seq = 0
  const depthMax = { v: 0 }

  function walk(id, depth, seen) {
    const n = byId.get(id)
    if (!n || seen.has(id)) return
    seen.add(id)
    depthMax.v = Math.max(depthMax.v, depth)
    if (n.left != null) walk(n.left, depth + 1, seen)
    m.set(id, { x: seq, y: depth })
    seq += 1
    if (n.right != null) walk(n.right, depth + 1, seen)
  }

  walk(rootId, 0, new Set())

  // 遗漏的节点按顺序补到最后
  list.forEach((n) => {
    if (!m.has(n.id)) {
      m.set(n.id, { x: seq, y: 0 })
      seq += 1
    }
  })

  const count = Math.max(seq, 1)
  const out = new Map()
  m.forEach((v, k) => {
    out.set(k, {
      x: 70 + ((v.x + 0.5) / count) * (VB_W - 140),
      y: (focusTree.value ? 107 : 80) + (v.y / Math.max(depthMax.v, 1)) * (VB_H - 210),
    })
  })
  return out
}

const endPositions = computed(() => layout(props.state))
const startPositions = computed(() => layout(props.change?.before))
const phase = ref(1)
watch(
  [() => props.motion, () => props.state],
  ([motion, state], _, cleanup) => {
    phase.value = 1
    if (!motion || !state?.rotation || !props.change?.before) return
    const start = performance.now()
    phase.value = 0
    let raf
    const tick = (now) => {
      const t = Math.max(0, Math.min(1, (now - start) / motion.duration))
      phase.value = t * t * (3 - 2 * t)
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    cleanup(() => cancelAnimationFrame(raf))
  },
  { immediate: true },
)
const adjustment = computed(() => props.state?.adjustment)
const rotationNote = computed(() => {
  const { rotation, nodes } = props.state
  const { kind, steps, pivotId } = adjustment.value
  const pivot = nodes.find((n) => n.id === pivotId)
  if (!rotation) return `${props.state.note} · 支点 ${pivot.val}`
  const from = nodes.find((n) => n.id === rotation.from)
  return `${kind} ${rotation.step}/${steps} · 对 ${from.val} ${rotation.direction} · 支点 ${pivot.val}`
})
const oldEdges = computed(() => {
  if (phase.value === 1) return []
  const points = startPositions.value
  const current = new Map(nodes.value.map((n) => [n.id, n]))
  return props.change.before.nodes.flatMap((n) =>
    [n.left, n.right]
      .filter(
        (id) => points.has(id) && current.get(n.id)?.left !== id && current.get(n.id)?.right !== id,
      )
      .map((id) => ({ a: points.get(n.id), b: points.get(id), id })),
  )
})
const pos = computed(() => {
  const end = endPositions.value,
    t = phase.value
  if (t === 1) return end
  const positions = new Map()
  const { from, to, direction } = props.state.rotation
  const toward = direction === '左旋' ? 1 : -1
  for (const [id, b] of end) {
    const a = startPositions.value.get(id) ?? b
    const bend = id === to ? toward : id === from ? -toward : 0
    positions.set(id, {
      x: a.x + (b.x - a.x) * t + bend * 36 * Math.sin(Math.PI * t),
      y: a.y + (b.y - a.y) * t,
    })
  }
  return positions
})

const deepCalls = computed(() => props.state?.calls?.length === 4)
const traversalLabel = computed(() => {
  const s = props.state
  if (s.visitId != null) return '访问 ' + s.visitId + ' · 写入序列'
  if (s.returned != null) return '从 ' + s.returned + ' 返回 ' + s.active
  if (s.active == null) return s.visited.length ? '遍历完成' : '等待开始'
  if (s.traversal === 'level') return (s.queue.includes(s.active) ? '入队 ' : '出队 ') + s.active
  return '经过 ' + s.active + ' · 检查孩子'
})
// 长整数保留完整数值，按节点实际宽度扩展可滑动画布。
const cellWidth = computed(() => {
  if (!smallTree.value) return 46
  const digits = Math.max(
    2,
    ...nodes.value.flatMap((n) => (n.keys ?? [n.val]).map((v) => String(v).length)),
  )
  return digits * 29 + 16
})
const stretch = computed(() => (smallTree.value ? cellWidth.value / 74 : 1))
const items = computed(() =>
  nodes.value.map((n) => {
    const p = pos.value.get(n.id) || { x: VB_W / 2, y: VB_H / 2 }
    const keys = Array.isArray(n.keys) ? n.keys : null
    const w = keys ? Math.max(56, keys.length * cellWidth.value) : R.value * 2
    return {
      ...n,
      keys,
      w,
      h: smallTree.value ? 68 : 40,
      cx: p.x * stretch.value,
      shapeTransform:
        stretch.value > 1
          ? `translate(${p.x * stretch.value} 0) scale(${stretch.value} 1) translate(${-p.x * stretch.value} 0)`
          : undefined,
      cy: p.y,
      on: n.id === (props.state?.traversal ? props.state.visitId : props.state?.active),
      passing: !!props.state?.traversal && n.id === props.state.active && !props.state.visitId,
      queued: props.state?.queue?.includes(n.id),
      done: (props.state?.visited || []).includes(n.id),
      hot: (props.state?.path || []).includes(n.id),
      tone: n.tone || '',
    }
  }),
)

const byId = computed(() => new Map(items.value.map((n) => [n.id, n])))

/* 从节点边界出线（圆用半径，矩形用半宽/半高），避免连线穿进节点内部 */
function borderPoint(n, tx, ty) {
  if (!n.keys) return { x: n.cx, y: n.cy }
  const dx = tx - n.cx
  const dy = ty - n.cy
  if (!dx && !dy) return { x: n.cx, y: n.cy }
  const hw = n.w / 2 + 2
  const hh = n.h / 2 + 2
  const sx = dx ? hw / Math.abs(dx) : Infinity
  const sy = dy ? hh / Math.abs(dy) : Infinity
  const s = Math.min(sx, sy)
  return { x: n.cx + dx * s, y: n.cy + dy * s }
}

const edges = computed(() => {
  const out = []
  items.value.forEach((n) => {
    const kids = Array.isArray(n.kids)
      ? n.kids.map((k) => ['kid', k])
      : [
          ['left', n.left],
          ['right', n.right],
        ]
    kids.forEach(([side, cid]) => {
      if (cid == null) return
      const c = byId.value.get(cid)
      if (!c) return
      const a = borderPoint(n, c.cx, c.cy)
      const b = borderPoint(c, n.cx, n.cy)
      out.push({
        key: `${n.id}-${side}-${cid}`,
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        hot: (n.hot && c.hot) || (n.id === props.state.active && cid === props.state.returned),
        related: incident(n.id, cid),
      })
    })
  })
  return out
})

/* 线索箭头：虚线指向前驱/后继 */
const threads = computed(() => {
  const out = []
  for (const node of items.value) {
    for (const [side, id] of [
      ['前驱', node.leftThread],
      ['后继', node.thread],
    ]) {
      const target = byId.value.get(id)
      if (!target) continue
      const dx = target.cx - node.cx
      const dy = target.cy - node.cy
      const length = Math.hypot(dx, dy)
      const x = (node.cx + target.cx) / 2 - (dy / length) * 65
      const y = (node.cy + target.cy) / 2 + (dx / length) * 65
      const endAngle = Math.atan2(target.cy - y, target.cx - x)
      const endX = target.cx - (R.value + 3) * Math.cos(endAngle)
      const endY = target.cy - (R.value + 3) * Math.sin(endAngle)
      out.push({
        key: side + node.id,
        label: `${node.val} 的${side}为 ${target.val}`,
        d: `M${node.cx},${node.cy} Q${x},${y} ${endX},${endY}`,
      })
    }
  }
  return out
})

const hints = computed(() => {
  const list = props.state?.hint || []
  return list
    .map((h) => {
      const n = byId.value.get(h.id)
      if (!n) return null
      // 密集叶节点两侧的标注会相向重叠，叶节点下方没有子树。
      if (props.mobile && props.state.avl && n.left == null && n.right == null)
        return { ...h, x: n.cx, y: n.cy + R.value + 39, anchor: 'middle' }
      const left = n.cx > VB_W - (props.state.avl ? 175 : 148)
      return {
        ...h,
        x: n.cx + (left ? -1 : 1) * (R.value + 2),
        y: props.mobile && props.state.avl ? n.cy - 10 : n.cy - R.value + 2,
        anchor: left ? 'end' : 'start',
      }
    })
    .filter(Boolean)
})
const scene = ref(null)
useStepTransition(
  () => props.state,
  (next, prev, move, animate) => {
    if (!scene.value || !prev || !next) return
    if (next.traversal === 'level' && prev.queue && next.queue.length !== prev.queue.length)
      move(
        scene.value.querySelector('.traversal-queue'),
        next.queue.length > prev.queue.length ? 32 : -32,
        0,
      )
    if (!next.nodes?.some((n) => n.ltag || n.rtag)) return
    const before = new Set(
      prev.nodes?.flatMap((n) => [n.leftThread && '前驱' + n.id, n.thread && '后继' + n.id]),
    )
    for (const path of scene.value.querySelectorAll('.cv__thread')) {
      if (!before.has(path.dataset.link))
        animate(path, [
          { strokeDashoffset: 36, opacity: 0 },
          { strokeDashoffset: 0, opacity: 0.8 },
        ])
    }
  },
)
const callLayer = ref(null)
useStepTransition(
  () => props.state?.calls,
  (calls, before, move) => {
    if (!calls || !before || !callLayer.value) return
    if (calls.length > before.length)
      move(callLayer.value.querySelector('.call-frame:last-child'), 0, -32)
    if (calls.length < before.length) move(callLayer.value.querySelector('.call-event'), 0, 28)
  },
)
</script>

<template>
  <svg
    v-if="items.length || state?.note"
    ref="scene"
    class="cv"
    :class="{
      'cv--focus': focusTree,
      'cv--calls': state?.calls,
      'cv--avl': state?.avl,
      'small-tree': smallTree,
    }"
    :style="smallTree ? { minWidth: 264 * stretch + 'px' } : null"
    :viewBox="
      state?.calls
        ? '0 -6 1000 624'
        : smallTree
          ? `0 -46 ${VB_W * stretch} 586`
          : `0 0 ${VB_W} ${VB_H}`
    "
    preserveAspectRatio="xMidYMid meet"
  >
    <defs>
      <marker
        id="treeArrow"
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M0,0 L10,5 L0,10 z" fill="var(--cv-ink-82)" />
      </marker>
    </defs>

    <text v-if="state?.note" :x="(VB_W * stretch) / 2" :y="smallTree ? 3 : 42" class="cv__note">
      {{
        adjustment
          ? rotationNote
          : mobile && state.traversal && state.note.length > 29
            ? state.note.replaceAll(' → ', '→')
            : state.note
      }}
    </text>

    <line
      v-for="edge in oldEdges"
      :key="'old-' + edge.id"
      :x1="edge.a.x"
      :x2="edge.b.x"
      :y1="edge.a.y"
      :y2="edge.b.y"
      stroke="var(--cv-amber)"
      stroke-width="3"
      stroke-dasharray="7 6"
      :opacity="1 - phase"
      pointer-events="none"
    />
    <line
      :opacity="0.2 + 0.8 * phase"
      v-for="e in edges"
      :key="e.key"
      :x1="e.x1"
      :y1="e.y1"
      :x2="e.x2"
      :y2="e.y2"
      class="cv__edge"
      :class="{ 'is-hot': e.hot, 'is-related': e.related }"
    />

    <path
      v-for="t in threads"
      :key="t.key"
      :data-link="t.key"
      :d="t.d"
      fill="none"
      class="cv__thread"
      marker-end="url(#treeArrow)"
    >
      <title>{{ t.label }}</title>
    </path>

    <g
      v-for="n in items"
      :key="n.id"
      :data-follow="smallTree && n.on ? '' : null"
      :data-avl-id="state.avl ? n.id : undefined"
      v-bind="treeButton(n)"
    >
      <circle
        v-if="n.id === adjustment?.pivotId"
        class="avl-pivot"
        :cx="n.cx"
        :cy="n.cy"
        :r="R + 12"
      />
      <circle
        v-if="Math.abs(n.balance) > 1"
        class="avl-imbalance"
        :cx="n.cx"
        :cy="n.cy"
        :r="R + 12"
      />
      <rect
        v-if="n.keys"
        :x="n.cx - n.w / 2 - 6"
        :y="n.cy - n.h / 2 - 6"
        :width="n.w + 12"
        :height="n.h + 12"
        rx="12"
        class="selection-ring"
      />
      <circle v-else :cx="n.cx" :cy="n.cy" :r="R + 7" class="selection-ring" />
      <circle
        v-if="n.passing || n.queued"
        :cx="n.cx"
        :cy="n.cy"
        :r="R + 11"
        fill="none"
        :stroke="n.passing ? 'var(--cv-amber)' : 'var(--cv-cyan)'"
        stroke-width="4"
        :stroke-dasharray="n.passing ? '9 5' : null"
        :class="n.passing ? 'traversal-pass' : 'traversal-queued'"
      />
      <!-- B 树：多关键字矩形节点 -->
      <template v-if="n.keys">
        <rect
          :x="n.cx - n.w / 2"
          :y="n.cy - n.h / 2"
          :width="n.w"
          :height="n.h"
          rx="8"
          class="cv__keys"
          :class="[
            { 'is-on': n.on, 'is-done': n.done, 'is-hot': n.hot },
            n.tone && `tone-${n.tone}`,
          ]"
        />
        <line
          v-for="(k, ki) in n.keys.slice(0, -1)"
          :key="'d' + ki"
          :x1="n.cx - n.w / 2 + ((ki + 1) * n.w) / n.keys.length"
          :y1="n.cy - n.h / 2 + 4"
          :x2="n.cx - n.w / 2 + ((ki + 1) * n.w) / n.keys.length"
          :y2="n.cy + n.h / 2 - 4"
          class="cv__keydiv"
        />
        <text
          v-for="(k, ki) in n.keys"
          :key="'k' + ki"
          :x="n.cx - n.w / 2 + ((ki + 0.5) * n.w) / n.keys.length"
          :y="n.cy + 6"
          class="cv__val"
        >
          {{ k }}
        </text>
      </template>

      <!-- 普通二叉树节点 -->
      <template v-else>
        <circle
          :transform="n.shapeTransform"
          v-if="n.on && (n.tone === 'black' || n.tone === 'red')"
          :cx="n.cx"
          :cy="n.cy"
          :r="R + 5"
          class="cv__focus-ring"
          fill="none"
          stroke="var(--cv-amber)"
          stroke-width="3"
        />
        <circle
          :transform="n.shapeTransform"
          :cx="n.cx"
          :cy="n.cy"
          :r="R"
          class="cv__node"
          :class="[
            { 'is-on': n.on, 'is-done': n.done, 'is-hot': n.hot },
            n.tone && `tone-${n.tone}`,
          ]"
        />
        <text
          :x="n.cx"
          :y="n.cy + 6"
          class="cv__val"
          :style="!smallTree && String(n.val).length > 2 ? { fontSize: '15px' } : null"
        >
          {{ n.val }}
        </text>
      </template>
    </g>

    <g v-if="state.traversal" class="traversal-info" pointer-events="none">
      <text x="44" y="521" fill="var(--cv-amber)">{{ traversalLabel }}</text>
      <text
        v-if="state.traversal === 'level'"
        x="956"
        y="521"
        text-anchor="end"
        fill="var(--cv-cyan)"
        class="traversal-queue"
      >
        {{ state.level ? '第 ' + state.level + ' 层 · ' : '' }}队首
        {{ state.queue.join(mobile && state.queue.length >= 3 ? '→' : ' → ') || '空' }}
      </text>
      <g v-else-if="state.calls" ref="callLayer">
        <text
          v-if="state.callEvent"
          class="call-event"
          :data-call="state.callEvent.id"
          x="956"
          y="521"
          text-anchor="end"
          fill="var(--cv-ink-82)"
        >
          {{ state.callEvent.label }}
        </text>
        <text x="44" y="599" fill="var(--cv-ink-82)">调用栈</text>
        <text v-if="!state.calls.length" x="220" y="599" fill="var(--cv-ink-82)">空</text>
        <g v-for="(call, i) in state.calls" :key="call.id" class="call-frame" :data-call="call.id">
          <rect
            :x="deepCalls ? 182 + i * 201 : 200 + i * 254"
            y="552"
            :width="deepCalls ? 191 : 240"
            height="60"
            rx="14"
            fill="var(--primary-soft)"
            :stroke="i === state.calls.length - 1 ? 'var(--primary)' : 'var(--border)'"
          />
          <text
            :x="deepCalls ? 277 + i * 201 : 320 + i * 254"
            y="595"
            text-anchor="middle"
            fill="var(--cv-ink-82)"
          >
            {{ deepCalls ? '#' + call.id + '·' + call.node : '#' + call.id + ' · T=' + call.node }}
          </text>
        </g>
      </g>
    </g>
    <g v-for="(h, k) in hints" :key="'h' + k">
      <text
        :x="h.x"
        :y="h.y"
        :text-anchor="h.anchor"
        class="cv__hint"
        :class="{ 'is-unbalanced': Math.abs(byId.get(h.id)?.balance) > 1 }"
      >
        {{ h.text }}
      </text>
    </g>
  </svg>

  <div v-else class="cv__blank">
    <p>{{ empty ? '这个算法还没有接入演示' : '当前帧没有节点' }}</p>
  </div>
</template>

<style scoped>
.cv {
  width: 100%;
  height: 100%;
  display: block;
}

.traversal-info {
  font: 600 26px var(--font-sans);
}
@media (max-width: 900px) {
  .traversal-info {
    font-size: 40px;
  }
}
.avl-pivot,
.avl-imbalance {
  fill: none;
  stroke: var(--cv-cyan);
  stroke-width: 3;
  pointer-events: none;
}
.avl-imbalance {
  stroke: var(--cv-amber);
  stroke-dasharray: 9 5;
}
.cv--focus .cv__hint {
  paint-order: stroke;
  stroke: var(--am-bg);
  stroke-width: 5px;
  stroke-linejoin: round;
  pointer-events: none;
}
.cv--focus .cv__hint.is-unbalanced {
  font-weight: 800;
  font-size: 26px;
}
.cv__note {
  fill: var(--cv-ink-82);
  font-size: 15px;
  text-anchor: middle;
}

.cv__edge {
  stroke: var(--cv-ink-55);
  stroke-width: 1.4;
  transition: stroke 0.22s ease;
}

.cv__edge.is-hot {
  stroke: var(--cv-amber);
  stroke-width: 2.4;
}

.cv__thread {
  stroke: var(--cv-cyan);
  stroke-width: 1.2;
  stroke-dasharray: 5 4;
  opacity: 0.8;
}

.cv__node {
  fill: var(--cv-fill-10);
  stroke: var(--cv-ink-70);
  stroke-width: 1.5;
  transition: stroke 0.22s ease;
}

.cv__node.is-hot {
  stroke: var(--cv-amber);
  stroke-width: 2.2;
}

.cv__node.is-done {
  fill: rgba(24, 160, 88, 0.65);
  stroke: var(--cv-ink);
}

.cv__node.is-on {
  fill: var(--cv-emph);
  stroke: var(--cv-emph-stroke);
}

/* ---------- 红黑树配色 ---------- */
.cv__node.tone-red {
  fill: #e0473c;
  stroke: var(--cv-red);
}

.cv__node.tone-black {
  fill: #1b1e28;
  stroke: var(--cv-ink-90);
  stroke-width: 2;
}

.cv__node.tone-new {
  fill: var(--cv-amber);
  stroke: var(--cv-amber-soft);
}

.cv__node.tone-new + .cv__val {
  fill: #20242e;
}

.cv__node.tone-rot {
  stroke: var(--cv-cyan);
  stroke-width: 3;
}

/* ---------- B 树多关键字节点 ---------- */
.cv__keys {
  fill: var(--cv-fill-10);
  stroke: var(--cv-ink-75);
  stroke-width: 1.6;
  transition:
    fill 0.22s ease,
    stroke 0.22s ease;
}

.cv__keys.is-hot {
  stroke: var(--cv-amber);
  stroke-width: 2.4;
}

.cv__keys.is-done {
  fill: var(--cv-green-soft);
}

.cv__keys.is-on {
  fill: var(--cv-ink-92);
}

.cv__keys.is-on ~ text.cv__val {
  fill: var(--cv-emph-ink);
}

.cv__keys.tone-new {
  fill: rgba(255, 217, 43, 0.9);
  stroke: var(--cv-amber-soft);
}

.cv__keys.tone-split {
  fill: rgba(224, 71, 60, 0.85);
  stroke: var(--cv-red);
  stroke-width: 2.4;
}

.cv__keydiv {
  stroke: var(--cv-ink-40);
  stroke-width: 1;
}

.cv__val {
  fill: var(--cv-ink);
  font-family: var(--font-mono);
  font-size: 15px;
  font-weight: 600;
  text-anchor: middle;
}

.cv__hint {
  fill: var(--cv-amber);
  font-family: var(--font-mono);
  font-size: 12px;
}

.cv__blank {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  font-size: 14px;
  color: var(--cv-ink-60);
}

.cv--focus .cv__node + .cv__val {
  font-size: 20px;
}
.cv--focus .cv__hint,
.cv--focus .cv__note {
  font-size: 18px;
}
.cv__node.is-on:not(.tone-black, .tone-red, .tone-new) + .cv__val {
  fill: var(--cv-emph-ink);
}
.cv__node:is(.tone-black, .tone-red) + .cv__val {
  fill: white;
}
@media (max-width: 900px) {
  .cv--focus .cv__node + .cv__val {
    font-size: 40px;
    transform: translateY(6px);
  }
  .cv--focus .cv__note {
    font-size: 40px;
  }
  .cv--focus .cv__hint {
    font-size: 22px;
  }
  .cv__node + .cv__val {
    font-size: 24px;
    transform: translateY(2px);
  }
  .cv__hint {
    font-size: 18px;
  }
}
@media (max-width: 900px) {
  /* 递归栈使 viewBox 高度增至 624，横屏画布最低 150px，42 × 150 / 624 ≈ 10.1px。 */
  .cv--calls .cv__node + .cv__val,
  .cv--calls .cv__note,
  .cv--calls .traversal-info {
    font-size: 42px;
  }
  .cv--avl .cv__hint,
  .cv--avl .cv__hint.is-unbalanced {
    font-size: 38px;
    paint-order: stroke;
    stroke: var(--am-bg);
    stroke-width: 6;
  }
}
.small-tree {
  min-width: 264px;
  min-height: 155px;
  flex-shrink: 0;
}
.small-tree .cv__val {
  font-size: 46px;
  transform: translateY(6px);
}
.small-tree :is(.cv__hint, .cv__note) {
  font-size: 38px;
}
</style>
