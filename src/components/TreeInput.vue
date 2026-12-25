<script setup>
import { ref, computed, watch } from 'vue'
import { usePlayerStore } from '@/stores/player'
import { useUiStore } from '@/stores/ui'
import { parseTree, serializeTree } from '@/data/algo/treeInput'
const props = defineProps({ initial: String, open: Boolean })
const emit = defineEmits(['apply', 'close'])
const player = usePlayerStore(),
  ui = useUiStore()
const fromBinary = computed(
  () =>
    player.algoKey !== 'tree-binary-link' &&
    (ui.binaryDraft || ui.lessonPositions['tree-binary-link']?.values?.[0]),
)
const text = ref(''),
  selected = ref(null),
  value = ref(''),
  error = ref(''),
  confirming = ref(false)
watch(
  () => props.open,
  (open) => {
    if (open) {
      text.value =
        (player.algoKey === 'tree-binary-link' && ui.binaryDraft) ||
        player.values[0] ||
        props.initial
      selected.value = null
      value.value = ''
      confirming.value = false
      error.value = ''
    }
  },
  { immediate: true },
)
watch(
  text,
  () => {
    error.value = ''
    confirming.value = false
  },
  { flush: 'sync' },
)
const draft = computed(() => {
  try {
    return parseTree(text.value)
  } catch (e) {
    return { error: e.message }
  }
})
const parent = computed(
  () => draft.value.nodes?.find((n) => n.id === selected.value) ?? draft.value.nodes?.[0],
)
const positions = computed(() => {
  const { nodes, root } = draft.value
  const out = new Map()
  function walk(id) {
    if (id == null) return
    const n = nodes.find((v) => v.id === id)
    walk(n.left)
    out.set(id, {
      x:
        50 + (out.size - (nodes.length - 1) / 2) * Math.min(14, 84 / Math.max(1, nodes.length - 1)),
      y: 20 + (n.level - 1) * 41,
    })
    walk(n.right)
  }
  if (nodes) walk(root)
  return out
})
watch(draft, (next) => {
  if (props.open && player.algoKey === 'tree-binary-link')
    ui.binaryDraft = next.nodes ? serializeTree(next) : null
})
function cancel() {
  if (player.algoKey === 'tree-binary-link') ui.binaryDraft = player.values[0]
  emit('close')
}
function replaceTree(source) {
  text.value = source
  select(null)
}
function confirmRemoval() {
  confirming.value = true
  error.value = ''
}
function select(id) {
  selected.value = id
  error.value = ''
  confirming.value = false
}
function insert(side) {
  const tree = parseTree(text.value)
  if (!/^[1-9]\d?$/.test(value.value)) {
    error.value = '请输入 1–99 的整数。'
    return
  }
  const id = Number(value.value)
  if (tree.nodes.some((n) => n.id === id)) {
    error.value = '节点编号重复。'
    return
  }
  tree.nodes.find((n) => n.id === parent.value.id)[side] = id
  tree.nodes.push({ id, left: null, right: null })
  const next = serializeTree(tree)
  try {
    parseTree(next)
  } catch (e) {
    error.value = e.message
    return
  }
  text.value = next
  value.value = ''
}
function remove() {
  const tree = parseTree(text.value)
  const id = parent.value.id
  const p = tree.nodes.find((n) => n.left === id || n.right === id)
  p[p.left === id ? 'left' : 'right'] = null
  text.value = serializeTree(tree)
  select(p.id)
}
function apply() {
  if (draft.value.error || confirming.value) return
  emit('apply', serializeTree(draft.value))
}
</script>
<template>
  <form class="tree-input" @submit.prevent="apply" @focusin="player.pause()">
    <label
      >层序序列 · 空位用 #，只为非空节点填写孩子
      <input
        v-model="text"
        aria-label="层序序列"
        :aria-invalid="!!draft.error"
        @input="select(null)"
        autocomplete="off"
    /></label>
    <div class="row">
      <button class="btn" type="button" @click="replaceTree(initial)">填入示例</button>
      <button class="btn" type="button" v-if="fromBinary" @click="replaceTree(fromBinary)">
        载入 28 的树
      </button>
      <span>1–99 不重复 · 最多 7 个节点、4 层</span>
    </div>
    <template v-if="parent">
      <div
        class="branch"
        :style="{ height: Math.max(...draft.nodes.map((n) => n.level)) * 41 + 'px' }"
      >
        <svg width="100%" height="100%" aria-hidden="true">
          <g v-for="n in draft.nodes" :key="n.id">
            <line
              v-for="child in [n.left, n.right].filter(Boolean)"
              :key="child"
              :x1="positions.get(n.id).x + '%'"
              :y1="positions.get(n.id).y"
              :x2="positions.get(child).x + '%'"
              :y2="positions.get(child).y"
              stroke="currentColor"
              stroke-width="2"
            />
          </g>
        </svg>
        <button
          v-for="n in draft.nodes"
          type="button"
          :key="n.id"
          class="btn"
          :aria-pressed="n.id === parent.id"
          :aria-label="'选择父节点 ' + n.id"
          :style="{ left: positions.get(n.id).x + '%', top: positions.get(n.id).y + 'px' }"
          @click="select(n.id)"
        >
          {{ n.id }}
        </button>
      </div>
      <div class="row" v-if="!confirming">
        <label
          >父 {{ parent.id }}
          <input
            aria-label="孩子编号"
            v-model.trim="value"
            @input="error = ''"
            placeholder="编号"
            inputmode="numeric"
        /></label>
        <button type="button" class="btn" :disabled="!!parent.left" @click="insert('left')">
          加左孩子
        </button>
        <button type="button" class="btn" :disabled="!!parent.right" @click="insert('right')">
          加右孩子
        </button>
        <button type="button" class="btn" v-if="parent.id !== draft.root" @click="confirmRemoval()">
          删除子树
        </button>
      </div>
      <div class="row" v-else>
        删除 {{ parent.id }} 及其全部后代？
        <button type="button" class="btn" @click="confirming = false">保留</button>
        <button type="button" class="btn" @click="remove">确认删除</button>
      </div>
    </template>
    <div v-if="draft.error || error" role="alert">{{ draft.error || error }}</div>
    <div class="row">
      <button type="submit" class="btn btn--primary" :disabled="!!draft.error || confirming">
        应用输入
      </button>
      <button type="button" class="btn" @click="cancel">取消</button>
    </div>
  </form>
</template>
<style scoped>
.tree-input {
  display: grid;
  gap: 7px;
  font-size: 12px;
  max-height: min(49dvh, 430px);
  overflow: auto;
  padding: 6px;
  overscroll-behavior: contain;
}
.row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}
input {
  background: transparent;
  color: inherit;
  border: 1px solid currentColor;
  padding: 6px;
  border-radius: 6px;
  width: 100%;
  font-size: 16px;
}
.row input {
  width: 55px;
}
.branch {
  position: relative;
  max-width: 520px;
  width: 100%;
  margin: auto;
}
.branch svg {
  opacity: 0.45;
}
.branch button {
  position: absolute;
  transform: translate(-50%, -50%);
  height: 34px;
  width: 34px;
  border-radius: 50%;
  background: #46425e;
  color: white;
  padding: 0;
}
.branch [aria-pressed='true'] {
  background: #6452d8;
  outline: 2px solid #998aff;
  outline-offset: 1px;
}
.btn {
  padding: 7px;
  font-size: 12px;
}
button:disabled {
  opacity: 0.45;
}
[role='alert'] {
  color: var(--danger, #df5757);
}
</style>
