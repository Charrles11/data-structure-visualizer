import { nextTick, onBeforeUnmount, watch, type Ref } from 'vue'

/**
 * 为原生 `<details>` 弹出设置面板补齐收起与焦点管理：
 * - 点击面板外部时收起，保留用户点击目标不抢焦点；
 * - 按 Esc 时收起并把焦点还给 `<summary>`，原生 `<select>` 展开时不误关；
 * - 点击面板内动作按钮（如「回到起点 / 回到初始状态」）后收起并把焦点移回 `<summary>`；
 * - 仅在面板打开期间挂载文档级监听，关闭和卸载时移除。
 */
export function useDismissableDetails(detailsRef: Ref<HTMLDetailsElement | null | undefined>) {
  let listening = false
  let selectOpen = false

  function closeAndFocusSummary(details: HTMLDetailsElement) {
    selectOpen = false
    details.open = false
    const summary = details.querySelector<HTMLElement>('summary')
    summary?.focus()
    void nextTick(() => {
      if (!details.open && document.activeElement !== summary) {
        summary?.focus()
      }
    })
  }

  function onPointerDown(event: PointerEvent) {
    const details = detailsRef.value
    if (!details || !details.open) return
    const target = event.target instanceof Node ? event.target : null
    if (target && details.contains(target)) {
      const inSelect = target instanceof Element && Boolean(target.closest('select'))
      selectOpen = inSelect
      return
    }
    selectOpen = false
    details.open = false
  }

  function onKeyDown(event: KeyboardEvent) {
    const details = detailsRef.value
    if (!details || !details.open) return
    const target = event.target instanceof Element ? event.target : null
    if (
      target?.tagName === 'SELECT' &&
      (event.key === ' ' ||
        (event.altKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')))
    ) {
      selectOpen = true
      return
    }
    if (event.key !== 'Escape') return
    if (selectOpen) {
      selectOpen = false
      return
    }
    event.preventDefault()
    event.stopPropagation()
    closeAndFocusSummary(details)
  }

  function onPanelClick(event: MouseEvent) {
    const details = detailsRef.value
    if (!details || !details.open) return
    const target = event.target instanceof Element ? event.target : null
    if (!target || target.closest('summary')) return
    if (target.closest('button')) {
      closeAndFocusSummary(details)
    }
  }

  function onPanelChange(event: Event) {
    if (event.target instanceof HTMLSelectElement) {
      selectOpen = false
    }
  }

  function onPanelFocusOut(event: FocusEvent) {
    if (event.target instanceof HTMLSelectElement) {
      selectOpen = false
    }
  }

  function attachGlobal() {
    if (listening) return
    listening = true
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
  }

  function detachGlobal() {
    if (!listening) return
    listening = false
    selectOpen = false
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('keydown', onKeyDown, true)
  }

  function onToggle() {
    const details = detailsRef.value
    if (details?.open) attachGlobal()
    else detachGlobal()
  }

  watch(
    detailsRef,
    (el, _, onCleanup) => {
      if (!el) {
        detachGlobal()
        return
      }
      el.addEventListener('toggle', onToggle)
      // 原生 toggle 会延后派发，面板里的控件可能已先获得焦点。
      el.addEventListener('focusin', onToggle)
      el.addEventListener('click', onPanelClick)
      el.addEventListener('change', onPanelChange)
      el.addEventListener('focusout', onPanelFocusOut)
      if (el.open) attachGlobal()
      onCleanup(() => {
        el.removeEventListener('toggle', onToggle)
        el.removeEventListener('focusin', onToggle)
        el.removeEventListener('click', onPanelClick)
        el.removeEventListener('change', onPanelChange)
        el.removeEventListener('focusout', onPanelFocusOut)
        detachGlobal()
      })
    },
    { flush: 'post' },
  )

  onBeforeUnmount(detachGlobal)
}
