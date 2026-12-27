import { watch, type Ref } from 'vue'

type Position = {
  cursor: number
  listing: unknown
  first: number
  last?: number
  visible: boolean
  // 非单步操作（含拖动、切换、减动）传 0，仍然要定位。
  stepSpeed: number
}

// 同一条语句可能折成多行，一步也可能对应一组语句。只移动行标，
// 语句背景、行号和辅助技术读到的状态始终指向当前快照。
export function useCodeHighlight(
  panel: Ref<HTMLElement | null | undefined>,
  position: () => Position,
) {
  let movement: Animation | undefined
  function cancel() {
    movement?.cancel()
    movement = undefined
  }

  function locate(previous?: Position) {
    cancel()
    const box = panel.value
    const next = position()
    if (!box?.clientHeight || !next.visible || next.first < 0) return
    const row = (i: number) => box.querySelector<HTMLElement>(`[data-code-line="${i}"]`)
    const first = row(next.first)
    if (!first) return
    const last = next.last === undefined ? first : (row(next.last) ?? first)
    const height = box.clientHeight
    const top = box.getBoundingClientRect().top + box.clientTop
    const start = first.getBoundingClientRect()
    const end = last === first ? start : last.getBoundingClientRect()
    const groupFits = end.bottom - start.top <= height
    // 极矮视口优先保留与「当前代码」摘要对应的最后一条语句。
    const target = groupFits ? start : end
    const offset = target.top - top
    const canMove =
      next.stepSpeed > 0 &&
      previous?.visible &&
      previous.listing === next.listing &&
      previous.first >= 0 &&
      previous.first !== next.first &&
      Math.abs(previous.cursor - next.cursor) === 1 &&
      Math.abs(previous.first - next.first) <= 3 &&
      groupFits &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const from = canMove ? row(previous.first)?.getBoundingClientRect() : null
    const origin = from ? from.top - top : -1
    const dy = origin - offset
    const nearby = origin >= 0 && origin < height && Math.abs(dy) <= Math.min(150, height * 0.75)
    // 短移且空间足够时留住来源行。否则只保证目标可读。
    let shift = 0
    if (offset < 0 || end.bottom > top + height) {
      const space = Math.max(0, height - (end.bottom - target.top))
      shift = Math.floor(offset - Math.min(height / 4, space / 2))
      if (nearby && dy < 0 && end.bottom - top - origin <= height - 4)
        shift = Math.min(shift, Math.floor(origin - 2))
      if (nearby && dy > 0 && origin + start.height - offset <= height - 4)
        shift = Math.max(shift, Math.ceil(origin + start.height - height + 2))
      box.scrollTop += shift
    }
    if (!nearby || origin - shift < 0 || origin - shift >= height) return
    const marker = first.querySelector<HTMLElement>('.code-indicator')
    if (!marker) return
    const duration = Math.max(100, Math.min(160, 140 / next.stepSpeed))
    movement = marker.animate(
      [{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }],
      { duration, easing: 'cubic-bezier(0.22, 0.68, 0.32, 1)' },
    )
  }

  watch(
    position,
    (next, prev, onCleanup) => {
      onCleanup(cancel)
      if (
        next.cursor === prev.cursor &&
        next.listing === prev.listing &&
        next.visible === prev.visible &&
        next.first === prev.first
      )
        return
      locate(prev)
    },
    { flush: 'post' },
  )
  watch(
    panel,
    (box, _, onCleanup) => {
      if (!box) return
      locate()
      let width = box.clientWidth
      let height = box.clientHeight
      const observer = new ResizeObserver(() => {
        if (width === box.clientWidth && height === box.clientHeight) return
        width = box.clientWidth
        height = box.clientHeight
        locate()
      })
      observer.observe(box)
      onCleanup(() => {
        observer.disconnect()
        cancel()
      })
    },
    { flush: 'post' },
  )
  return () => locate()
}
