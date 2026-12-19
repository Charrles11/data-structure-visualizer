/**
 * 炸药库统一入口。
 *
 * 两件事：
 *   1. 一次性把 `reactbits/*.css` 全引进来 —— 这些组件只保证 JS 是 ESM，
 *      样式得调用方自己引，漏引的后果就是 canvas 退回 300×150 默认尺寸（踩过）。
 *   2. 工厂函数保持懒加载 —— dot-grid 这类带 WebGL shader 的，不该进首屏。
 *
 * 用法：
 *   import { bit } from '@/lib/bits'
 *   useBits(bit('dot-grid'), { ... })
 */

import.meta.glob('./reactbits/*.css', { eager: true })

const modules = import.meta.glob('./reactbits/*.js')

/** 取某件组件的懒加载工厂；(name) 用目录里的文件名，如 'dot-grid' */
export function bit(name) {
  const key = `./reactbits/${name}.js`
  const loader = modules[key]
  if (!loader) {
    const near = Object.keys(modules)
      .filter((k) => k.includes(name))
      .map((k) => k.replace('./reactbits/', '').replace('.js', ''))
    console.warn(`[bits] 没有 ${name}；相近的有：`, near)
    return async () => ({})
  }
  return loader
}

/** 已入库的组件名，方便调试时 enumerate */
export const bitNames = Object.keys(modules).map((k) =>
  k.replace('./reactbits/', '').replace('.js', ''),
)
