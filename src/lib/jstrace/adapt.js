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
    const body = v.slice(0, 8).map((x) => (isArr(x) || isPlain(x) ? '…' : String(x))).join(', ')
    return `[${body}${v.length > 8 ? ', …' : ''}]`
  }
  if (isPlain(v)) return `{${Object.keys(v).length} 项}`
  if (typeof v === 'function') return 'ƒ'
  return String(v)
}

function fmtShort(v) {
  if (isArr(v)) return `[${v.slice(0, 6).map((x) => String(x)).join(', ')}${v.length > 6 ? ', …' : ''}]`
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
  out.sort((a, b) => Number(isArr(a.raw) || isPlain(a.raw)) - Number(isArr(b.raw) || isPlain(b.raw)))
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
    if (prevArr[i] !== curArr[i]) out.push(i)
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
  'output': '输出一行',
  'arr-set': '写入数组元素',
  'ds-push': '压入元素',
  'ds-pop': '弹出元素',
  'ds-dequeue': '出队',
  'assign': '更新变量',
  'declare': '声明变量',
  'skip': '条件不成立，跳过',
  'continue': 'continue，进入下一轮',
  'break': 'break，跳出循环',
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

/** 一句中文：优先讲「哪个变量变了」，没有变化才退回阶段说明 */
function describe(step, prevVars, lines) {
  if (step.phase === 'start') return '开始执行'
  if (step.phase === 'done') return '执行结束'
  if (step.phase === 'limit') return `执行步数到上限（${MAX_STEPS} 步），演示在此截断`
  if (step.phase === 'error') return '执行出错，见下方提示'
  if (step.phase === 'fn-declare') return `定义函数 ${fnLabel(step, lines)}，还没执行`
  if (step.phase === 'fn-call') return `调用 ${fnLabel(step, lines)}`
  if (step.phase === 'fn-return') return '函数返回，回到上一层'

  const cur = step.vars || {}
  const prev = prevVars || {}
  const bits = []
  // 函数里的形参常常和外面的数组指向同一份数据（arr / a），
  // 内容一样就只说一次，免得「arr[0] 变了，a[0] 也变了」看着像两个东西
  const seen = new Set()

  for (const [k, v] of Object.entries(cur)) {
    if (typeof v === 'function' || k.startsWith('__') || k === 'this') continue
    const before = prev[k]
    const isNew = !(k in prev)

    if (isArr(v)) {
      const sig = v.join('\u0001')
      if (seen.has(sig)) continue
      seen.add(sig)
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

/** StepData[] → 帧[] */
export function toFrames(steps, code) {
  const lines = code.split('\n')
  const frames = []
  let prevVars = null
  let primary = ''

  for (const step of steps) {
    // 「开始执行」那一帧还没读任何变量，留着只会让画布空一帧
    if (step.phase === 'start') continue
    const vars = step.vars || {}
    const arrays = {}
    for (const [k, v] of Object.entries(vars)) {
      if (isArr(v) && v.length && v.every((x) => typeof x === 'number' || typeof x === 'string')) {
        arrays[k] = v
      }
    }

    primary = choosePrimary(arrays, primary)
    const cur = primary ? arrays[primary] : null
    const before = primary && prevVars && isArr(prevVars[primary]) ? prevVars[primary] : null

    const state = {
      kind: 'array',
      arr: cur ? cur.slice(0, 24) : [],
      highlight: changedCells(before, cur),
      compare: [],
      sorted: [],
      markers: cur ? buildMarkers(vars, Math.min(cur.length, 24)) : [],
      empty: [],
      note: '',
    }

    frames.push({
      line: typeof step.lineIndex === 'number' ? step.lineIndex : -1,
      desc: describe(step, prevVars, lines),
      state,
      vars: buildVarPanel(vars, primary),
      output: Array.isArray(step.output) ? step.output.slice() : [],
      primary,
      hasArray: Boolean(cur && cur.length),
    })

    prevVars = vars
  }

  return frames
}

/**
 * 跑一段代码，拿到帧。
 * 返回 { frames, codeLines, error, friendly, truncated }
 */
export function runCode(code, { maxSteps = MAX_STEPS } = {}) {
  const codeLines = String(code || '').split('\n')
  if (!String(code || '').trim()) {
    return { frames: [], codeLines, error: '代码是空的', errorKind: 'empty', errorLine: 1 }
  }

  let res
  try {
    res = interpret(code, { trackArrays: true, trackCalls: true, maxSteps })
  } catch (err) {
    return { frames: [], codeLines, error: err?.message || '解释器异常', errorKind: 'runtime' }
  }

  if (res.error) {
    // acorn 的报错是英文 + 行列号，这里折成一句中文，原话留在 hint 里
    const syntax = res.error.startsWith('Syntax error:')
    const m = syntax && res.error.match(/\((\d+):(\d+)\)/)
    const friendly = m
      ? {
          friendly: `第 ${m[1]} 行第 ${Number(m[2]) + 1} 列附近语法有问题`,
          hint: String(res.error),
        }
      : res.friendly || null
    return {
      frames: [], codeLines, error: res.error, friendly,
      errorKind: syntax ? 'syntax' : 'runtime',
      errorLine: Number(m?.[1] || res.error.match(/^Line (\d+):/)?.[1]) || null,
      errorColumn: m ? Number(m[2]) + 1 : null,
    }
  }

  const frames = toFrames(res.steps || [], code)
  return {
    frames,
    codeLines,
    error: null,
    truncated: Boolean(res.truncated),
    limitLine: res.truncated ? (frames.findLast(({ line }) => line >= 0)?.line ?? -1) + 1 : null,
    output: frames.at(-1)?.output || [],
  }
}
