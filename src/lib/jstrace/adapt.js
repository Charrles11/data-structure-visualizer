/**
 * 自定义代码 → 演示帧
 * ------------------------------------------------------------
 * 上游解释器（vivix，MIT）吐出来的是 StepData：
 *   { lineIndex, vars, output, phase, brain, ... }
 * 这里把它翻译成本站画布认识的帧：
 *   { line, desc, state, vars, output }
 *
 * 三件事：
 *   1. 从 vars 里自动挑出「主数组」交给 CvArray 画
 *   2. 和上一帧比对，算出哪几格变了 → 高亮
 *   3. 用中文写一句「这一步在干什么」（上游的 brain 是英文，不能用）
 */
import { createListCapture, editorListFrame } from './linked.js'
import { interpret } from './interpreter.js'

export const MAX_STEPS = 900

/* 指针类变量名：这些标量会被画成数组下方的箭头 */
const POINTER_NAMES = /^(i|j|k|l|m|p|q|lo|hi|mid|left|right|top|front|rear|slow|fast|start|end)$/

const isArr = (v) => Array.isArray(v)
const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

function fmtVal(v) {
  if (v === undefined) return 'undefined'
  if (v === null) return 'null'
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (typeof v === 'string') return `"${v}"`
  if (isArr(v)) {
    const body = v
      .slice(0, 8)
      .map((x) => (isArr(x) || isPlain(x) ? '…' : String(x)))
      .join(', ')
    return `[${body}${v.length > 8 ? ', …' : ''}]`
  }
  if (isPlain(v)) return `{${Object.keys(v).length} 项}`
  if (typeof v === 'function') return 'ƒ'
  return String(v)
}

function fmtShort(v) {
  if (isArr(v))
    return `[${v
      .slice(0, 6)
      .map((x) => String(x))
      .join(', ')}${v.length > 6 ? ', …' : ''}]`
  return fmtVal(v)
}

/** 变量面板：标量优先，数组/对象只给摘要，函数不显示 */
function buildVarPanel(vars, primary) {
  const out = []
  for (const [k, v] of Object.entries(vars || {})) {
    if (typeof v === 'function') continue
    if (k.startsWith('__')) continue
    if (k === 'this') continue
    if (isArr(v) && k === primary) continue
    out.push({ k, v: fmtVal(v), raw: v })
  }
  // 标量在前，容器在后
  out.sort(
    (a, b) => Number(isArr(a.raw) || isPlain(a.raw)) - Number(isArr(b.raw) || isPlain(b.raw)),
  )
  return out.slice(0, 6).map(({ k, v }) => ({ k, v }))
}

/** 从一步的 vars 里挑出可画的主数组：名字稳定优先，其次取最长 */
function choosePrimary(arrays, prevName) {
  const names = Object.keys(arrays)
  if (!names.length) return ''
  if (prevName && arrays[prevName]) return prevName
  let best = names[0]
  for (const n of names) {
    if (arrays[n].length > arrays[best].length) best = n
  }
  return best
}

/** 找出这一帧变了的格子 */
function changedCells(prevArr, curArr) {
  const out = []
  if (!curArr) return out
  if (!prevArr) {
    for (let i = 0; i < Math.min(curArr.length, 2); i++) out.push(i)
    return out
  }
  const n = Math.min(prevArr.length, curArr.length)
  for (let i = 0; i < n; i++) {
    if (prevArr[i] !== curArr[i] || i in prevArr !== i in curArr) out.push(i)
  }
  // 新增长出来的格子
  for (let i = n; i < curArr.length; i++) out.push(i)
  return out.slice(0, 4)
}

/** 指针箭头：只认短名字、合法下标 */
function buildMarkers(vars, len) {
  const out = []
  for (const [k, v] of Object.entries(vars || {})) {
    if (typeof v !== 'number' || !Number.isInteger(v)) continue
    if (!POINTER_NAMES.test(k)) continue
    if (v < 0 || v >= len) continue
    out.push({ i: v, label: k, tone: out.length === 0 ? 'pri' : 'dim' })
    if (out.length >= 3) break
  }
  return out
}

const PHASE_TEXT = {
  'loop-test': '检查循环条件',
  'loop-init': '初始化循环',
  'fn-call': '调用函数',
  'fn-return': '函数返回',
  output: '输出一行',
  'arr-set': '写入数组元素',
  'ds-push': '压入元素',
  'ds-pop': '弹出元素',
  'ds-dequeue': '出队',
  assign: '更新变量',
  declare: '声明变量',
  skip: '条件不成立，跳过',
  continue: 'continue，进入下一轮',
  break: 'break，跳出循环',
}

/** 函数签名：优先用解释器给的 CALL: / FUNC: 标签 */
function fnLabel(step, lines) {
  const tag = String(step.memLabel || '')
  if (tag.startsWith('CALL:') || tag.startsWith('FUNC:')) {
    const label = tag.slice(tag.indexOf(':') + 1).trim()
    if (label) return label
  }
  const line = lines[step.lineIndex] || ''
  const i = line.indexOf('function ')
  if (i >= 0) {
    const tail = line.slice(i + 9).trim()
    const name = tail.split('{')[0].trim()
    if (name) return name
  }
  return '函数'
}

// 只读快照里的简单操作数，绝不为生成说明再次执行表达式。
function describeCondition(step) {
  const test = step.testText
  const value = String(step.cond)
  if (!test) return '判断条件 → ' + value
  const match =
    /^([\w$]+(?:\[[\w$]+\])?)\s*(===|!==|==|!=|<=|>=|<|>)\s*([\w$]+(?:\[[\w$]+\])?)$/.exec(test)
  function operand(token) {
    if (/^(0|[1-9]\d*)$/.test(token)) return token
    const [name, idx] = token.replace(']', '').split('[')
    if (!Object.hasOwn(step.vars, name)) return
    let v = step.vars[name]
    if (idx !== undefined) {
      const key = /^\d+$/.test(idx) ? Number(idx) : step.vars[idx]
      if (!Array.isArray(v) || !Number.isInteger(key) || !Object.hasOwn(v, key)) return
      v = v[key]
    }
    if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') return fmtVal(v)
  }
  const left = match && operand(match[1]),
    right = match && operand(match[3])
  const detail = left && right ? ' · ' + left + ' ' + match[2] + ' ' + right : ''
  return test + detail + ' → ' + value
}

/** 一句中文：优先讲「哪个变量变了」，没有变化才退回阶段说明 */
function describe(step, prevVars, lines, maxSteps) {
  if (step.phase === 'condition' && typeof step.cond === 'boolean') return describeCondition(step)
  if (step.phase === 'skip' && step.memLabel === 'SKIP: else block')
    return '条件为 true，已执行 if，跳过 else 分支'
  if (step.phase === 'skip' && step.memLabel === 'SKIP: if-block')
    return '条件为 false，跳过 if 分支'
  if (step.phase === 'start') return '开始执行'
  if (step.phase === 'done') return '执行结束'
  if (step.phase === 'limit') return `执行步数到上限（${maxSteps} 步），演示在此截断`
  if (step.phase === 'fn-block-publish')
    return `将块内函数 ${fnLabel(step, lines)} 的当前值写入外层绑定`
  if (step.phase === 'fn-declare') return `函数 ${fnLabel(step, lines)} 在进入作用域时已绑定`
  if (step.phase === 'fn-call') return `调用 ${fnLabel(step, lines)}`
  if (step.phase === 'fn-return') return '函数返回，回到上一层'

  const cur = step.vars || {}
  const prev = prevVars || {}
  const bits = []
  for (const [k, v] of Object.entries(cur)) {
    if (typeof v === 'function' || k.startsWith('__') || k === 'this') continue
    const before = prev[k]
    const isNew = !(k in prev)

    if (isArr(v)) {
      if (isNew) {
        bits.push(`新建数组 ${k}：${fmtShort(v)}`)
        continue
      }
      if (!isArr(before)) continue
      if (v.length !== before.length) {
        bits.push(`${k} 长度 ${before.length} → ${v.length}`)
        continue
      }
      const hit = changedCells(before, v)
      if (hit.length) {
        const detail = hit
          .slice(0, 2)
          .map((i) => `${k}[${i}]：${String(before[i])} → ${String(v[i])}`)
          .join('，')
        bits.push(detail)
      }
      continue
    }

    if (isPlain(v) || typeof v === 'function') continue
    if (isNew) bits.push(`新建 ${k} = ${fmtVal(v)}`)
    else if (before !== v) bits.push(`${k}：${fmtVal(before)} → ${fmtVal(v)}`)
  }

  if (bits.length) return bits.slice(0, 2).join('，')

  const phaseText = PHASE_TEXT[step.phase]
  if (phaseText) return phaseText
  const raw = (lines[step.lineIndex] || '').trim().replace(/[;{]\s*$/, '')
  if (raw) return `执行 ${raw.length > 28 ? raw.slice(0, 28) + '…' : raw}`
  return '继续执行'
}

function arrayState(cur, before, vars) {
  const visible = cur.slice(0, 24)
  return {
    kind: 'array',
    arr: Array.from(visible, (v, i) => (i in visible ? (v === undefined ? 'undefined' : v) : null)),
    highlight: changedCells(isArr(before) ? before.slice(0, 24) : null, visible),
    compare: [],
    sorted: [],
    markers: buildMarkers(vars, visible.length),
    empty: Array.from(visible.keys()).filter((i) => !(i in visible)),
    note: '',
  }
}

// 按值展示字段，不从快照推断引用是否相等。超出显示范围显式省略。
function objectPreview(value) {
  const chain = []
  let node = value
  const seen = new Set()
  while (isPlain(node) && Object.hasOwn(node, 'next') && chain.length < 8) {
    if (seen.has(node))
      return chain.concat('回到第 ' + ([...seen].indexOf(node) + 1) + ' 个节点').join(' → ')
    seen.add(node)
    const field = ['val', 'data', 'value'].find((k) => Object.hasOwn(node, k))
    if (!field) break
    chain.push(fmtVal(node[field]))
    node = node.next
  }
  if (chain.length)
    return chain.concat(node === null ? 'null' : node === undefined ? 'undefined' : '…').join(' → ')
  const keys = Object.keys(value)
  const fields = keys.slice(0, 4).map((k) => k + ': ' + fmtVal(value[k]))
  if (keys.length > 4) fields.push('…')
  return '{' + fields.join(', ') + '}'
}
function objectSnapshots(vars, previous) {
  const result = []
  for (const [name, value] of Object.entries(vars)) {
    if (
      !isPlain(value) ||
      name.startsWith('__') ||
      name === 'this' ||
      value instanceof Map ||
      value instanceof Set
    )
      continue
    const text = objectPreview(value)
    const old = previous?.[name]
    const before = isPlain(old) ? objectPreview(old) : null
    result.push({ name, text, before: before === text ? null : before })
    if (result.length === 4) break
  }
  return result
}

/** StepData[] → 帧[] */
export function toFrames(steps, code, maxSteps = MAX_STEPS) {
  const lines = code.split('\n')
  const frames = []
  let prevList = null
  let prevVars = null
  let primary = ''

  for (const step of steps) {
    // 错误说明由编辑器呈现。最后一帧保留中止前的实际快照。
    if (step.phase === 'start' || step.phase === 'error') continue
    const vars = step.vars || {}
    const arrays = Object.create(null)
    for (const [k, v] of Object.entries(vars)) {
      if (
        isArr(v) &&
        v.every((x) => typeof x === 'number' || typeof x === 'string' || x === undefined)
      ) {
        arrays[k] = v
      }
    }

    primary = choosePrimary(arrays, primary)
    const cur = primary ? arrays[primary] : null
    const views = Object.entries(arrays).map(([name, arr]) => ({
      name,
      length: arr.length,
      state: arrayState(arr, prevVars?.[name], vars),
    }))
    const state = views.find((v) => v.name === primary)?.state ?? arrayState([], null, vars)

    const linked = editorListFrame(step.linked, prevList, vars)
    prevList = linked?.state
    if (prevList)
      prevList = {
        ...prevList,
        pointers: step.linked?.pointers ?? [],
        nodes: prevList.nodes.filter((n) => !n.removed),
      }
    frames.push({
      linked,
      line: typeof step.lineIndex === 'number' ? step.lineIndex : -1,
      desc: describe(step, prevVars, lines, maxSteps),
      state,
      vars: buildVarPanel(vars, views.length > 1 ? null : primary),
      output: Array.isArray(step.output) ? step.output.slice() : [],
      primary,
      hasArray: Boolean(cur),
      views,
      objects: views.length && !linked ? [] : objectSnapshots(vars, prevVars),
      stack: step.stack?.filter((name) => name !== 'Global') ?? [],
    })

    prevVars = vars
  }

  return frames
}

function syntaxHint(error, code) {
  if (
    /^\s*(?:#include\b|using\s+namespace\s+std\b|(?:int|void|double|float|char)\s+\w+)/m.test(code)
  )
    return '这里运行 JavaScript。课程中的 C / C++ 片段用于对照，请从本页选择对应示例，或将类型声明改为 let / const 后再运行。'
  if (/sourceType: module|import.*export/i.test(error)) {
    return '删掉 import 或 export，将要演示的逻辑写在同一个脚本里。'
  }
  if (/already been declared/i.test(error)) {
    return '检查同一作用域是否重复声明了变量，给后一个变量换名或直接赋值。'
  }
  if (/Missing initializer in const/i.test(error)) return '用 const 声明时，请同时给变量赋值。'
  return '检查这一行和上一行的括号、引号是否配对，以及表达式是否写完整。'
}

function runtimeHint(error) {
  if (/before initialization|is not defined/i.test(error)) {
    return '先声明并赋值再使用变量，同时检查变量名拼写和作用域。'
  }
  if (/Cannot read propert|Cannot set propert/i.test(error)) {
    return '访问属性前，先确认对象已赋值，并检查属性名。'
  }
  if (/Assignment to constant/i.test(error))
    return 'const 声明的变量不能重新赋值。需要改变绑定时，请使用 let。'
  if (/is not a function/i.test(error)) return '检查函数名和调用方式，确认要调用的值是函数。'
  if (/assignment to const/i.test(error)) return '检查常量是否被重复赋值。变量需要更新时可用 let。'
  return '查看报错详情，检查这一句用到的变量和输入值。'
}

function describeError(error, errorLine, unsupported, code = '') {
  if (unsupported) {
    const { feature, line, column } = unsupported
    const hint = feature.includes('可选链')
      ? '先判断对象是否为 null 或 undefined，再读取属性。'
      : feature.startsWith('console')
        ? '请用独立的 console.log(...) 语句输出结果。'
        : line || ['Promise', 'fetch', 'setTimeout', 'setInterval'].includes(feature.split('.')[0])
          ? '请把数据直接写进脚本，改用同步函数和循环。'
          : '请查看「支持范围」，改用数组、普通对象或同步函数表达同一逻辑。'
    return {
      kind: 'unsupported',
      line: line ?? errorLine ?? null,
      column: column ?? null,
      message: '暂不支持 ' + feature,
      hint,
    }
  }
  if (error.startsWith('Syntax error: ')) {
    const location = /\((\d+):(\d+)\)$/.exec(error)
    return {
      kind: /sourceType: module|import.*export/i.test(error) ? 'unsupported' : 'syntax',
      line: location ? Number(location[1]) : null,
      column: location ? Number(location[2]) + 1 : null,
      message: /sourceType: module|import.*export/i.test(error)
        ? '暂不支持模块导入导出'
        : '语法错误',
      hint: syntaxHint(error, code),
    }
  }
  return {
    kind: 'runtime',
    line: errorLine ?? null,
    column: null,
    message: '运行错误',
    hint: runtimeHint(error),
  }
}

/** 执行结果保留源代码、可播帧、结构化诊断与预算状态。诊断行列均从 1 开始。 */
export function runCode(source, { maxSteps = MAX_STEPS } = {}) {
  const code = String(source ?? '')
  const codeLines = code.split('\n')
  if (!code.trim()) {
    const error = '代码是空的'
    const diagnostic = {
      kind: 'empty',
      line: null,
      column: null,
      message: error,
      hint: '写几行 JavaScript，或选择一个示例再运行。',
    }
    return { frames: [], codeLines, error, diagnostic, truncated: false }
  }

  try {
    const res = interpret(code, {
      captureList: createListCapture(),
      trackArrays: true,
      trackCalls: true,
      maxSteps,
    })
    const frames = toFrames(res.steps, code, maxSteps)
    return {
      frames,
      codeLines,
      error: res.error,
      diagnostic: res.error ? describeError(res.error, res.errorLine, res.unsupported, code) : null,
      truncated: Boolean(res.truncated),
      limitLine: res.truncated ? (frames.findLast(({ line }) => line >= 0)?.line ?? -1) + 1 : null,
      output: frames.at(-1)?.output || [],
    }
  } catch (err) {
    const error = err?.message || '解释器异常'
    return { frames: [], codeLines, error, diagnostic: describeError(error), truncated: false }
  }
}
