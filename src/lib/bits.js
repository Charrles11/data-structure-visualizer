// 只登记应用实际使用的动效，避免把整个上游示例库和 Three.js 打进产物。
// 样式随导航加载，主题开关的实现仍按需加载。
import './reactbits/squish-switch.css'

const modules = new Map([['squish-switch', () => import('./reactbits/squish-switch.js')]])

export function bit(name) {
  const load = modules.get(name)
  if (!load) throw new Error('未注册的动效组件 ' + name)
  return load
}

export const bitNames = [...modules.keys()]
