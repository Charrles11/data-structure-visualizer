/**
 * 算法演示数据总索引，数量由 demoCount 根据注册表计算
 * 每项：{ code, def, input, noInput, build(vals) => frames }
 */
import { splitOptions } from './sequenceEditor'
import { listModes, listProgram } from './listActions'
import { listDemos } from './list'
import { listDemos2 } from './list2'
import { stackQueueDemos } from './stackqueue'
import { stackQueueDemos2 } from './stackqueue2'
import { arrayDemos } from './arrayx'
import { stringDemos } from './string'
import { treeDemos } from './tree'
import { graphDemos } from './graph'
import { graphDemos2 } from './graph2'
import { searchDemos } from './search'
import { sortDemos } from './sort'
import { sortDemos2 } from './sort2'
import { linkedInsertWorkbenchDemo } from '../../algorithms/linked-list-workbench'
import { lomutoWorkbenchDemo } from '../../algorithms/quicksort-lomuto-workbench'

export const demos = {
  ...listDemos,
  ...listDemos2,
  ...stackQueueDemos,
  ...stackQueueDemos2,
  ...arrayDemos,
  ...stringDemos,
  ...treeDemos,
  ...graphDemos,
  ...graphDemos2,
  ...searchDemos,
  ...sortDemos,
  ...sortDemos2,
  'linked-list-insert': linkedInsertWorkbenchDemo,
  'quick-sort-lomuto': lomutoWorkbenchDemo,
}

export function hasDemo(key) {
  return Boolean(demos[key])
}

export function demoMeta(key) {
  const d = demos[key]
  if (!d) return null
  return {
    code: d.code,
    def: d.def || [],
    input: d.input ?? '',
    noInput: Boolean(d.noInput),
    parseInput: d.parseInput,
    canvas: d.canvas,
    form: d.form,
    operations: d.operations,
    listMode: listModes[key],
  }
}

/**
 * 生成演示帧
 * @param {string} key   算法 slug
 * @param {number[] | string[]} values 数字序列或课程表单字段（空数组使用默认示例）
 */
export function buildSteps(key, values, detailed = false) {
  const d = demos[key]
  if (!d) return { frames: [], code: [] }
  const vals = Array.isArray(values) && values.length ? values : d.def || []
  let frames
  try {
    const { numbers, target, labels } = splitOptions(key, vals)
    if (target !== undefined || labels) {
      return {
        frames: d.build(numbers, { target, labels }),
        code: d.extendedCode || d.code,
      }
    }
    if (listModes[key] && typeof vals[0] === 'string') {
      if (vals.length < 2) throw new RangeError('请先添加操作。')
      const { frames, code } = listProgram(key, vals)
      return { frames, code }
    }
    frames = (detailed && d.buildDetailed ? d.buildDetailed(vals) : d.build(vals)) || []
  } catch (err) {
    console.warn(`[algo] ${key} 生成演示失败`, err)
    frames = []
  }
  return { frames, code: d.code || [] }
}

export const demoCount = Object.keys(demos).length
