/**
 * useBits — 把前端炸药库（ReactBits 原生复刻集）的组件挂进 Vue。
 *
 * 炸药库里的每件成品都是 `createXxx(container, options) -> { setOptions, destroy }`
 * 形式的零依赖 ESM 工厂，跟框架无关。所以这里只做三件事：
 *   1. 绑定 DOM 引用
 *   2. 动态 import，按需加载（dot-grid 带 WebGL shader，不该拖首屏）
 *   3. 组件卸载时 destroy，避免 canvas / RAF 泄漏
 *
 * 用法：
 *   const { el, inst } = useBits(() => import('../lib/reactbits/dot-grid.js'), { gap: 22 })
 *   <div ref="el" />
 */
import { onMounted, onBeforeUnmount, ref, shallowRef } from 'vue'

/**
 * 手动挂载一件，给「一个页面要挂好几件、或者要按条件挂」的场景用。
 * 返回实例（失败返回 null），调用方自己负责 destroy。
 */
export async function mountBit(el, loader, options = {}) {
  if (!el) return null
  try {
    const mod = await loader()
    const factory =
      mod.default ||
      mod[Object.keys(mod).find((k) => k.startsWith('create') && typeof mod[k] === 'function')]
    if (typeof factory !== 'function') {
      console.warn('[useBits] 没找到 createXxx 工厂导出', mod)
      return null
    }
    return factory(el, typeof options === 'function' ? options() : options)
  } catch (err) {
    console.warn('[useBits] 组件挂载失败', err)
    return null
  }
}

/** 当前主题下该用的颜色，炸药库组件不会读 CSS 变量，得喂具体值 */
export function themeColor(light, dark) {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark'
  return isDark ? dark : light
}

export function useBits(loader, options = {}) {
  const el = ref(null)
  const inst = shallowRef(null)
  let alive = true

  onMounted(async () => {
    if (!el.value) return
    const made = await mountBit(el.value, loader, options)
    if (!alive) return made?.destroy?.()
    inst.value = made
  })

  onBeforeUnmount(() => {
    alive = false
    try {
      inst.value?.destroy?.()
    } catch (err) {
      console.warn('[useBits] destroy 抛错', err)
    }
    inst.value = null
  })

  return { el, inst }
}
