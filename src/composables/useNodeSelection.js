import { computed, ref, watch } from 'vue'

// Selection is local to the diagram. Never change a frame's algorithm state.
export function useNodeSelection(nodes, emit, props) {
  const local = ref(null)
  const selected = computed(() => (props.selection === undefined ? local.value : props.selection))
  function select(value, trigger) {
    local.value = value
    emit('select', value, trigger)
  }
  watch(nodes, (list) => {
    if (!list.some(({ id }) => id === local.value)) local.value = null
  })
  function toggle(id, trigger) {
    emit('inspect')
    select(selected.value === id ? null : id, trigger)
  }
  function nodeProps(node, label) {
    return {
      role: 'button',
      tabindex: 0,
      class: 'diagram-node',
      'aria-label': '查看节点 ' + label + ' 的连接',
      'aria-pressed': selected.value === node.id,
      onClick: (event) => toggle(node.id, event.currentTarget),
      onKeydown(event) {
        if (![' ', 'Enter', 'Escape'].includes(event.key)) return
        event.preventDefault()
        event.stopPropagation()
        if (event.repeat) return
        if (event.key === 'Escape') select(null)
        else toggle(node.id, event.currentTarget)
      },
    }
  }
  const incident = (a, b) =>
    selected.value != null && (selected.value === a || selected.value === b)
  return { selected, nodeProps, incident }
}
