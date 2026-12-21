/**
 * Vivix — JavaScript Visualizer
 *
 * @author     Henry Onilude
 * @copyright  2026 Henry Onilude
 * @license    MIT
 * @link       https://github.com/HenryOnilude/vivix
 */

/**
 * AST-based JavaScript interpreter — step-by-step execution tracer.
 *
 * Split into modules:
 *   parser.js     — Acorn parsing, friendly errors, unsupported-syntax check
 *   evaluator.js  — AST node evaluation, function/class creation, simple execution
 *   brain-text.js — Human-readable "CPU brain" explanations
 *   interpreter.js (this file) — Step-walking logic, makeStep, interpret()
 *
 * @typedef {import('./evaluator.js')} Evaluator
 */

/**
 * @typedef {Object} StepData
 * @property {number}             lineIndex
 * @property {number|null}        nextLineIndex
 * @property {Record<string,*>}   vars
 * @property {string[]}           output
 * @property {string|null}        highlight
 * @property {string}             phase
 * @property {string}             brain
 * @property {string}             memLabel
 * @property {number}             memOps
 * @property {number}             comps
 * @property {boolean}            [done]
 */

/**
 * @typedef {Object} InterpreterOptions
 * @property {boolean} [trackLoops]
 * @property {boolean} [trackCalls]
 * @property {boolean} [trackArrays]
 * @property {boolean} [trackObjects]
 * @property {boolean} [trackDS]
 * @property {boolean} [trackClosures]
 * @property {boolean} [trackIf]
 * @property {boolean} [trackVar]
 */

import { dc, fv, describeObject } from './utils.js'

// ── Re-export public APIs from split modules so existing imports still work ──
export { parseCode, friendlyError, checkSupported } from './parser.js'
export {
  evalNode,
  createFuncFromNode,
  createClassFromNode,
  detectClosureVarNames,
  seedTDZ,
} from './evaluator.js'

// ── Internal imports from split modules ──
import { parseCode, friendlyError, checkSupported } from './parser.js'
import {
  evalNode,
  evalElements,
  evalCall,
  createClassFromNode,
  detectClosureVarNames,
  isConsoleLog,
  detectPhase,
  nodeLine,
  findNextLine,
  setGlobalTrackClosures,
  seedTDZ,
  initializeStatementList,
  initializeVariableScope,
  publishBlockFunction,
  bindVariable,
  bindPattern,
  copyScope,
  mergeScope,
  collectLexicalNames,
  enterFunctionScope,
  enterCatchScope,
  evalAssign,
  evalUpdate,
  resolveWriteTarget,
  writeLoopTarget,
} from './evaluator.js'
import {
  buildDeclBrain,
  buildDoneBrain,
  buildClosureStartBrain,
  buildClosureFnDeclareBrain,
  buildClosureCreateBrain,
  buildClosureCallBrain,
  buildClosureDoneBrain,
  buildFnCallStartBrain,
  buildFnCallFnDeclareBrain,
  buildFnCallCallBrain,
  buildFnCallReturnBrain,
  buildFnCallDoneBrain,
  buildLoopStartBrain,
  buildLoopTestBrain,
  buildWhileTestBrain,
  buildDoWhileTestBrain,
  buildForOfInitBrain,
  buildForOfIterBrain,
  buildLoopDoneBrain,
  buildArrayStartBrain,
  buildArrayDeclareBrain,
  buildArrayPushBrain,
  buildArrayPopBrain,
  buildArrayShiftBrain,
  buildArraySortBrain,
  buildArraySetBrain,
  buildArrayDoneBrain,
  buildObjStartBrain,
  buildObjDeclareBrain,
  buildObjSetBrain,
  buildObjDestructBrain,
  buildObjMethodBrain,
  buildObjDoneBrain,
  buildDSStartBrain,
  buildDSDeclareBrain,
  buildDSPushBrain,
  buildDSPopBrain,
  buildDSDequeueBrain,
  buildDSSortBrain,
  buildDSDoneBrain,
  buildIfStartBrain,
  buildIfConditionBrain,
  buildIfSkipBrain,
  buildIfElseEnterBrain,
  buildIfDoneBrain,
  buildVarStartBrain,
  buildVarDeclareBrain,
  buildVarAssignBrain,
  buildVarUpdateBrain,
  buildVarDoneBrain,
} from './brain-text.js'

// ═══════════════════════════════════════════════════════
// STEP LIMIT
// Prevents runaway code (infinite loops, huge iterations)
// from crashing the browser tab.
// ═══════════════════════════════════════════════════════

export const MAX_STEPS = 500

class StepLimitError extends Error {
  constructor(limit) {
    super(`Execution stopped — reached the ${limit}-step limit.`)
    this.name = 'StepLimitError'
    this.limit = limit
  }
}

// Sentinels for break/continue inside nested blocks (e.g. break inside if inside while)
class BreakSignal {}
class ContinueSignal {}

// ═══════════════════════════════════════════════════════
// [本仓定制] 用户函数逐帧执行
//
// 上游把「调用用户自己写的 function」当成一步原子执行：evalNode 一次
// 算完，只留一条 CALL 记录。学生把算法包进 function 里，就一帧中间态
// 都看不到 —— 而这恰好是最常见的写法。
//
// 下面补一条「步入」路径：调用点压一帧 CALL，然后按语句逐帧走函数体，
// return 用信号抛回调用方，返回值照常给出去。
// 作用是纯增量：没命中用户函数时依旧走原来的原子路径。
// ═══════════════════════════════════════════════════════

class ReturnSignal {
  constructor(value) {
    this.value = value
  }
}

/** 递归上限：超过就退回原子执行，宁可少几帧也不要炸栈 */
const MAX_FN_DEPTH = 18

function userFunction(expr, vars) {
  if (!expr || expr.type !== 'CallExpression') return null
  if (expr.callee.type !== 'Identifier') return null
  const fn = vars[expr.callee.name]
  if (typeof fn !== 'function' || !fn._astNode) return null
  if (!fn._astNode.body || fn._astNode.body.type !== 'BlockStatement') return null
  return fn
}

/** 带帧求值：是用户函数调用就步入逐帧走，否则原子求值 */
function evalMaybe(expr, vars, output, lines, steps, state, options, depth) {
  const fn = userFunction(expr, vars)
  if (!fn) return evalNode(expr, vars)
  return walkUserCall(fn, expr, vars, output, lines, steps, state, options, depth)
}

function walkUserCall(fn, expr, vars, output, lines, steps, state, options, depth) {
  const fnNode = fn._astNode
  const fnName =
    (fnNode.id && fnNode.id.name) || (expr.callee.type === 'Identifier' ? expr.callee.name : 'fn')
  const d = state.extra.fnDepth || 0

  if (d >= MAX_FN_DEPTH) return evalNode(expr, vars)

  const argVals = evalElements(expr.arguments, vars)
  const li = nodeLine(expr)

  if (options.trackCalls) state.extra.calls = (state.extra.calls || 0) + 1
  steps.push(
    makeStep(
      li,
      li,
      vars,
      output,
      null,
      'fn-call',
      `CALL ${fnName}(${argVals.map(fv).join(', ')})`,
      `CALL: ${fnName}(${argVals.map(fv).join(', ')})`,
      state,
      options,
    ),
  )

  const local = enterFunctionScope(fn, argVals)

  state.extra.fnDepth = d + 1
  if (options.trackCalls) {
    if (!state.extra.stack) state.extra.stack = ['Global']
    state.extra.stack.push(fnName)
    state.extra.maxDepth = Math.max(state.extra.maxDepth || 1, state.extra.stack.length)
  }

  let ret
  try {
    walkBlockBody(
      fnNode.body.body,
      null,
      local,
      output,
      lines,
      steps,
      state,
      options,
      (depth || 0) + 1,
    )
  } catch (sig) {
    if (sig instanceof ReturnSignal) ret = sig.value
    else throw sig
  } finally {
    state.extra.fnDepth = d
    if (options.trackCalls && state.extra.stack && state.extra.stack.length > 1)
      state.extra.stack.pop()
  }
  return ret
}

// ═══════════════════════════════════════════════════════
// BLOCK SCOPING
// let/const, class and function declarations are scoped to the block
// they appear in. A block containing lexical declarations runs
// against a copied scope; on exit every binding EXCEPT the
// block-locals is merged back into the outer scope. `var`
// declarations propagate (function/global-scoped) — matching
// real JavaScript semantics. Mirrors the per-iteration snapshot
// approach used by walkForStatement's lexical loop bindings.
// ═══════════════════════════════════════════════════════

// Walk a block's statement list with proper lexical scoping. If the block
// declares let/const/class bindings, statements run against a copied scope
// and outer bindings are merged back on exit (including via break/continue/
// throw, so mutations made before the jump persist — like real JS).
function walkBlockBody(stmts, fallbackNext, vars, output, lines, steps, state, options, depth) {
  const scopedNames = collectLexicalNames(stmts)
  const scope = scopedNames.length ? copyScope(vars) : vars
  initializeStatementList(stmts, scope)
  try {
    for (let i = 0; i < stmts.length; i++) {
      walkStatement(
        stmts[i],
        stmts[i + 1] || fallbackNext,
        scope,
        output,
        lines,
        steps,
        state,
        options,
        depth,
      )
    }
  } finally {
    if (scope !== vars) mergeScope(scope, vars, scopedNames)
  }
}

// ═══════════════════════════════════════════════════════
// STEP-BY-STEP INTERPRETER
// This is what modules call. It walks the AST and produces
// an array of step objects for visualization.
// ═══════════════════════════════════════════════════════

export function interpret(code, options = {}) {
  setGlobalTrackClosures(!!options.trackClosures)
  const lines = code.split('\n')
  const { ast, error } = parseCode(code)
  if (error) {
    setGlobalTrackClosures(false)
    return { steps: [], error }
  }

  const support = checkSupported(ast)
  if (!support.ok) {
    setGlobalTrackClosures(false)
    return { steps: [], error: support.message, unsupported: support }
  }
  const steps = []
  const vars = {}
  initializeVariableScope(ast.body, vars)
  initializeStatementList(ast.body, vars)
  const output = []
  const state = {
    memOps: 0,
    comps: 0,
    extra: {},
    _stepCount: 0,
    _maxSteps: options.maxSteps ?? MAX_STEPS,
  }

  // Module-specific counters
  if (options.trackLoops) state.extra.loopIters = 0
  if (options.trackCalls) {
    state.extra.calls = 0
    state.extra.maxDepth = 0
    state.extra.stack = ['Global']
    state.extra.frames = { Global: {} }
  }
  if (options.trackArrays) state.extra.arrOps = 0
  if (options.trackObjects) state.extra.objOps = 0
  if (options.trackDS) state.extra.dsOps = 0
  if (options.trackClosures) {
    state.extra.closureRegistry = {}
    state.extra.closureVars = {}
  }
  if (options.trackIf) {
    state.extra.ifEvals = 0
    state.extra.lastCondType = null
  }
  if (options.trackVar) {
    state.extra.varDecls = 0
  }

  // Start step
  const startBrain = options.trackClosures
    ? buildClosureStartBrain()
    : options.trackCalls
      ? buildFnCallStartBrain()
      : options.trackLoops
        ? buildLoopStartBrain()
        : options.trackArrays
          ? buildArrayStartBrain()
          : options.trackObjects
            ? buildObjStartBrain()
            : options.trackDS
              ? buildDSStartBrain()
              : options.trackIf
                ? buildIfStartBrain()
                : options.trackVar
                  ? buildVarStartBrain()
                  : 'V8 ENGINE STARTUP:\n\n' +
                    "1. PARSING — V8's parser (similar to Acorn) reads your source code and builds an Abstract Syntax Tree (AST).\n" +
                    "2. IGNITION — V8's bytecode interpreter compiles the AST into compact bytecode. This is fast to generate but runs slower than machine code.\n" +
                    '3. EXECUTION — Ignition begins executing bytecode line by line. The Program Counter (PC) is set to the first instruction.\n\n' +
                    'If a function or loop becomes "hot" (runs many times), V8\'s TurboFan JIT compiler will optimize it into native machine code for maximum speed.\n\n' +
                    'The call stack starts with a single Global frame. All top-level variables live here.'
  steps.push(
    makeStep(
      -1,
      findNextLine(lines, -1),
      vars,
      output,
      null,
      'start',
      startBrain,
      'PC → line 1 | Ignition start',
      state,
      options,
    ),
  )

  // Walk top-level statements (with runtime error recovery)
  try {
    for (let si = 0; si < ast.body.length; si++) {
      const stmt = ast.body[si]
      const nextStmt = si + 1 < ast.body.length ? ast.body[si + 1] : null
      walkStatement(stmt, nextStmt, vars, output, lines, steps, state, options, 0)
    }
  } catch (runtimeErr) {
    if (runtimeErr instanceof StepLimitError) {
      // Graceful step-limit: return partial steps with an informative final step
      // [本仓定制] 中止帧沿用最后一次快照，不纳入来不及生成帧的操作。
      const lastComplete = steps.at(-1)
      steps.push(
        makeStep(
          -1,
          -1,
          lastComplete.vars,
          lastComplete.output,
          null,
          'limit',
          `STEP LIMIT REACHED (${runtimeErr.limit} steps)\n\n` +
            'Your code produced too many execution steps to visualize safely. ' +
            "This usually means a loop runs many iterations or there's an infinite loop.\n\n" +
            'Tips:\n' +
            '  - Reduce the loop count (e.g. use i < 5 instead of i < 1000)\n' +
            '  - Check your loop condition for infinite loops (while(true))\n' +
            "  - Simplify the code to focus on the concept you're learning",
          `LIMIT | ${steps.length} steps`,
          state,
          options,
          true,
        ),
      )
      setGlobalTrackClosures(false)
      return { steps, error: null, truncated: true }
    }
    // Return partial steps so the user can see what executed before the error
    // [本仓定制] 返回结构化语句行号，供编辑器定位运行错误。
    const errorLine = runtimeErr._interpLine == null ? null : runtimeErr._interpLine + 1
    const errLine = errorLine ?? '?'
    const detail =
      runtimeErr.name && runtimeErr.name !== 'Error'
        ? `${runtimeErr.name}: ${runtimeErr.message}`
        : runtimeErr.message
    const fe = friendlyError(runtimeErr.message, typeof errLine === 'number' ? errLine : undefined)
    steps.push(
      makeStep(
        -1,
        -1,
        vars,
        output,
        null,
        'error',
        `${fe.friendly}\n\n${fe.hint}\n\n(Technical detail: ${runtimeErr.message})`,
        `ERROR at line ${errLine}`,
        state,
        options,
        true,
      ),
    )
    setGlobalTrackClosures(false)
    return {
      steps,
      error: `Line ${errLine}: ${detail}`,
      friendly: fe,
      errorLine,
      unsupported: runtimeErr.unsupported,
    }
  }

  // Done step
  const doneBrain = options.trackClosures
    ? buildClosureDoneBrain(vars, state)
    : options.trackCalls
      ? buildFnCallDoneBrain(vars, state)
      : options.trackLoops
        ? buildLoopDoneBrain(vars, state)
        : options.trackArrays
          ? buildArrayDoneBrain(vars, state)
          : options.trackObjects
            ? buildObjDoneBrain(vars, state)
            : options.trackDS
              ? buildDSDoneBrain(vars, state)
              : options.trackIf
                ? buildIfDoneBrain(vars, state)
                : options.trackVar
                  ? buildVarDoneBrain(vars, state)
                  : buildDoneBrain(vars, output, state)
  steps.push(
    makeStep(
      -1,
      -1,
      vars,
      output,
      null,
      'done',
      doneBrain,
      `DONE | ${state.memOps} writes`,
      state,
      options,
      true,
    ),
  )

  setGlobalTrackClosures(false)
  return { steps, error: null }
}

function walkStatement(stmt, nextStmt, vars, output, lines, steps, state, options, depth) {
  // [本仓定制] 异常上抛时保留最内层可定位的语句，外层循环或函数不覆盖它。
  try {
    walkStatementBody(stmt, nextStmt, vars, output, lines, steps, state, options, depth)
  } catch (err) {
    const line = nodeLine(stmt)
    if (
      err instanceof Error &&
      !(err instanceof StepLimitError) &&
      err._interpLine == null &&
      line >= 0
    ) {
      err._interpLine = line
    }
    throw err
  }
}

function walkStatementBody(stmt, nextStmt, vars, output, lines, steps, state, options, depth) {
  if (!stmt) return
  const li = nodeLine(stmt)
  const nextLi = nextStmt ? nodeLine(nextStmt) : findNextLine(lines, li)

  switch (stmt.type) {
    case 'VariableDeclaration':
      walkVarDeclaration(stmt, nextLi, vars, output, lines, steps, state, options)
      break

    case 'ExpressionStatement':
      walkExpressionStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth)
      break

    case 'IfStatement':
      walkIfStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth)
      break

    case 'ForStatement': {
      const loopBindings = collectLexicalNames([stmt.init])
      const scope = loopBindings.length ? copyScope(vars) : vars
      if (scope !== vars) seedTDZ([stmt.init], scope)
      try {
        walkForStatement(stmt, nextLi, scope, output, lines, steps, state, options, depth)
      } finally {
        if (scope !== vars) mergeScope(scope, vars, loopBindings)
      }
      break
    }

    case 'WhileStatement':
      walkWhileStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth)
      break

    case 'FunctionDeclaration':
      walkFunctionDeclaration(stmt, nextLi, vars, output, lines, steps, state, options)
      break

    case 'ReturnStatement':
      walkReturnStatement(stmt, nextLi, vars, output, lines, steps, state, options)
      break

    case 'SwitchStatement':
      walkSwitchStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth)
      break

    case 'ForOfStatement':
    case 'ForInStatement':
      walkForOfStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth)
      break

    case 'DoWhileStatement':
      walkDoWhileStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth)
      break

    case 'TryStatement':
      walkTryStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth)
      break

    case 'ThrowStatement':
      walkThrowStatement(stmt, nextLi, vars, output, lines, steps, state, options)
      break

    case 'ClassDeclaration':
      walkClassDeclaration(stmt, nextLi, vars, output, lines, steps, state, options)
      break

    case 'BlockStatement':
      walkBlockBody(stmt.body, nextStmt, vars, output, lines, steps, state, options, depth)
      break

    case 'BreakStatement':
      throw new BreakSignal()

    case 'ContinueStatement':
      throw new ContinueSignal()

    default:
      break
  }
}

// ── Variable Declaration ──
function walkVarDeclaration(stmt, nextLi, vars, output, lines, steps, state, options) {
  for (const decl of stmt.declarations) {
    if (decl.id.type === 'Identifier') {
      const name = decl.id.name
      if (stmt.kind === 'var' && !decl.init && Object.hasOwn(vars, name)) continue
      const val = decl.init
        ? evalMaybe(decl.init, vars, output, lines, steps, state, options, 0)
        : undefined
      bindVariable(vars, name, val, stmt.kind)
      state.memOps++

      let phase = detectPhase(val)
      if (Array.isArray(val) && options.trackArrays) state.extra.arrOps++
      if (typeof val === 'object' && val !== null && !Array.isArray(val) && options.trackObjects)
        state.extra.objOps++
      if (
        (Array.isArray(val) || (typeof val === 'object' && val !== null && !Array.isArray(val))) &&
        options.trackDS
      )
        state.extra.dsOps++

      // ── trackClosures: detect closure creation / closure call ──
      if (options.trackClosures) {
        // Check if init was a call to a registered closure → closure-call
        if (decl.init && decl.init.type === 'CallExpression') {
          const callee = decl.init.callee
          let calledName = null
          if (callee.type === 'Identifier') calledName = callee.name
          else if (callee.type === 'MemberExpression' && !callee.computed) {
            const on = callee.object.type === 'Identifier' ? callee.object.name : null
            if (on) calledName = `${on}.${callee.property.name}`
          }
          if (calledName && state.extra.closureRegistry[calledName]) {
            const info = state.extra.closureRegistry[calledName]
            const cVars = {}
            for (const vn of info.capturedVarNames) {
              if (info.closureScope && vn in info.closureScope) cVars[vn] = info.closureScope[vn]
            }
            state.extra.closureVars = cVars
            phase = 'closure-call'
          }
        }
        // Check if val is a function that closes over outer vars → closure-create
        if (
          phase !== 'closure-call' &&
          typeof val === 'function' &&
          val._isInterpreted &&
          val._astNode &&
          val._closureOuterVars
        ) {
          const outerNames = new Set(Object.keys(val._closureOuterVars))
          const captured = detectClosureVarNames(val._astNode, outerNames)
          if (captured.size > 0) {
            state.extra.closureRegistry[name] = {
              created: true,
              capturedVarNames: [...captured],
              closureScope: val._closureOuterVars,
            }
            const cVars = {}
            for (const vn of captured) {
              if (vn in val._closureOuterVars) cVars[vn] = val._closureOuterVars[vn]
            }
            state.extra.closureVars = cVars
            phase = 'closure-create'
          }
        }
        // Check if val is an object whose methods close over outer vars → closure-create
        if (
          phase !== 'closure-call' &&
          phase !== 'closure-create' &&
          val &&
          typeof val === 'object' &&
          !Array.isArray(val)
        ) {
          for (const [mkey, prop] of Object.entries(val)) {
            if (
              typeof prop === 'function' &&
              prop._isInterpreted &&
              prop._astNode &&
              prop._closureOuterVars
            ) {
              const outerNames = new Set(Object.keys(prop._closureOuterVars))
              const captured = detectClosureVarNames(prop._astNode, outerNames)
              if (captured.size > 0) {
                const regKey = `${name}.${mkey}`
                if (!state.extra.closureRegistry[regKey]) {
                  state.extra.closureRegistry[regKey] = {
                    created: true,
                    capturedVarNames: [...captured],
                    closureScope: prop._closureOuterVars,
                  }
                }
                const cVars = {}
                for (const vn of captured) {
                  if (vn in prop._closureOuterVars) cVars[vn] = prop._closureOuterVars[vn]
                }
                state.extra.closureVars = cVars
                phase = 'closure-create'
                break
              }
            }
          }
        }
      }

      // Select brain text: closure-specific when applicable, generic otherwise
      let brain
      if (phase === 'closure-create') {
        // Gather captured var names from registry
        const regEntry =
          state.extra.closureRegistry[name] ||
          Object.values(state.extra.closureRegistry).find((e) => e.created)
        const capturedNames = regEntry ? regEntry.capturedVarNames : []
        brain = buildClosureCreateBrain(name, capturedNames, val)
      } else if (phase === 'closure-call') {
        // Find which closure was called and its captured names
        const callee = decl.init && decl.init.callee
        let calledName = callee && callee.type === 'Identifier' ? callee.name : null
        if (!calledName && callee && callee.type === 'MemberExpression' && !callee.computed) {
          const on = callee.object.type === 'Identifier' ? callee.object.name : null
          if (on) calledName = `${on}.${callee.property.name}`
        }
        const info = calledName && state.extra.closureRegistry[calledName]
        const capturedNames = info ? info.capturedVarNames : []
        brain = buildClosureCallBrain(name, calledName || '?', capturedNames, val)
      } else if (options.trackArrays && Array.isArray(val)) {
        brain = buildArrayDeclareBrain(name, val)
      } else if (
        options.trackObjects &&
        typeof val === 'object' &&
        val !== null &&
        !Array.isArray(val)
      ) {
        brain = buildObjDeclareBrain(name, val)
      } else if (
        options.trackDS &&
        (Array.isArray(val) || (typeof val === 'object' && val !== null))
      ) {
        brain = buildDSDeclareBrain(name, val)
      } else if (options.trackVar) {
        state.extra.varDecls++
        brain = buildVarDeclareBrain(name, val, stmt.kind, state.extra.varDecls)
      } else {
        brain = buildDeclBrain(name, val, stmt.kind, vars)
      }
      steps.push(
        makeStep(
          nodeLine(stmt),
          nextLi,
          vars,
          output,
          name,
          phase,
          brain,
          `${stmt.kind.toUpperCase()}: ${name} = ${fv(val)}`,
          state,
          options,
        ),
      )
    } else if (decl.id.type === 'ObjectPattern') {
      // Destructuring: let { a, b } = obj;
      const srcVal = decl.init ? evalNode(decl.init, vars) : {}
      const names = bindPattern(decl.id, srcVal, vars, stmt.kind)
      state.memOps += names.length
      if (options.trackObjects) state.extra.objOps++

      const destructBrain = options.trackObjects
        ? buildObjDestructBrain(names, srcVal)
        : `DESTRUCTURING:\n\n${names.map((n) => `  ${n} = ${fv(vars[n])}`).join('\n')}\n\nEach destructured key is an O(1) hash lookup.\n\nV8 Internal — Inline Caches for Destructuring:\nV8 creates an inline cache (IC) for each destructured property. Since all properties are accessed from the same object with the same hidden class, V8 can use a monomorphic IC — the fastest access pattern. Each lookup becomes a direct memory offset read.`
      steps.push(
        makeStep(
          nodeLine(stmt),
          nextLi,
          vars,
          output,
          names[0],
          'obj-destruct',
          destructBrain,
          `DESTRUCT: ${names.length} keys`,
          state,
          options,
        ),
      )
    } else if (decl.id.type === 'ArrayPattern') {
      const srcVal = decl.init ? evalNode(decl.init, vars) : []
      const names = bindPattern(decl.id, srcVal, vars, stmt.kind)
      state.memOps += names.length
      steps.push(
        makeStep(
          nodeLine(stmt),
          nextLi,
          vars,
          output,
          names[0],
          'declare',
          `ARRAY DESTRUCTURING:\n\n${names.map((n) => `  ${n} = ${fv(vars[n])}`).join('\n')}`,
          `DESTRUCT: ${names.length} elements`,
          state,
          options,
        ),
      )
    }
  }
}

// ── Expression Statement ──
function walkExpressionStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth) {
  const expr = stmt.expression
  const li = nodeLine(stmt)

  // console.log
  if (isConsoleLog(expr)) {
    const args = evalElements(expr.arguments, vars, (argument) =>
      evalMaybe(argument, vars, output, lines, steps, state, options, depth),
    )
    const str = args
      .map((a) =>
        typeof a === 'object'
          ? describeObject(a instanceof Map || a instanceof Set ? [...a] : a)
          : String(a),
      )
      .join(' ')
    output.push(str)
    steps.push(
      makeStep(
        li,
        nextLi,
        vars,
        output,
        null,
        'output',
        `console.log outputs: ${str}\n\nNo variables changed. I/O operation only.\n\nV8 Internal — Side Effects & Deoptimization:\nconsole.log is a "side effect" — it interacts with the outside world (stdout). V8's TurboFan optimizer is cautious around side effects because they can't be reordered or eliminated.\n\nInside a hot loop, console.log acts as a deoptimization barrier — TurboFan cannot move it, remove it, or optimize across it. This is why logging inside tight loops significantly slows down production code.`,
        `I/O: stdout ← ${str}`,
        state,
        options,
      ),
    )
    return
  }

  // Assignment expression: x = val
  if (expr.type === 'AssignmentExpression') {
    walkAssignmentExpr(expr, li, nextLi, vars, output, lines, steps, state, options)
    return
  }

  // Update expression: i++, i--
  if (expr.type === 'UpdateExpression') {
    if (expr.argument.type === 'MemberExpression') {
      walkMemberWrite(
        expr,
        expr.argument,
        evalUpdate,
        li,
        nextLi,
        vars,
        output,
        steps,
        state,
        options,
      )
      return
    }
    const name = expr.argument.name
    const old = vars[name]
    evalNode(expr, vars)
    state.memOps++
    const updateBrain = options.trackVar
      ? buildVarUpdateBrain(name, old, vars[name], expr.operator)
      : `UPDATE: ${name}${expr.operator}\n\nBefore: ${fv(old)}\nAfter: ${fv(vars[name])}\n\nV8 Internal — SMI Fast Path:\n${typeof vars[name] === 'number' && Number.isInteger(vars[name]) && vars[name] >= -1073741824 && vars[name] <= 1073741823 ? `The result (${vars[name]}) fits in a 31-bit SMI. V8 handles this increment entirely in the pointer tag — no heap allocation, no boxing. This is the fastest possible numeric operation in V8.` : `The result overflows the SMI range or is a double. V8 must allocate a HeapNumber on the heap to store it. This is slower than the SMI fast path.`}`
    steps.push(
      makeStep(
        li,
        nextLi,
        vars,
        output,
        name,
        'assign',
        updateBrain,
        `${name}${expr.operator} → ${fv(vars[name])}`,
        state,
        options,
      ),
    )
    return
  }

  // Call expression (standalone): arr.push(x), etc.
  if (expr.type === 'CallExpression') {
    walkCallExpr(expr, li, nextLi, vars, output, lines, steps, state, options)
    return
  }

  // Generic expression
  evalNode(expr, vars)
}

function walkAssignmentExpr(expr, li, nextLi, vars, output, lines, steps, state, options) {
  if (expr.left.type === 'Identifier') {
    const name = expr.left.name
    const old = vars[name]
    evalNode(expr, vars)
    state.memOps++

    const assignBrain = options.trackVar
      ? buildVarAssignBrain(name, old, vars[name])
      : `REASSIGNMENT: ${name}\n\nBefore: ${fv(old)}\nAfter: ${fv(vars[name])}\n\nThe old value is overwritten in place.\n\nV8 Internal — Inline Cache (IC):\nV8 remembers the type of "${name}" from previous accesses. ${typeof old === typeof vars[name] ? `The type hasn't changed (${typeof vars[name]}), so V8's IC stays "monomorphic" — the fastest state. The next read of "${name}" is a single pointer dereference.` : `The type CHANGED (${typeof old} → ${typeof vars[name]}), which makes V8's IC "polymorphic" or "megamorphic" — slower because V8 must now check multiple types. This can prevent TurboFan optimization.`}`
    steps.push(
      makeStep(
        li,
        nextLi,
        vars,
        output,
        name,
        'assign',
        assignBrain,
        `${name}: ${fv(old)} → ${fv(vars[name])}`,
        state,
        options,
      ),
    )
  } else if (expr.left.type === 'MemberExpression') {
    walkMemberWrite(expr, expr.left, evalAssign, li, nextLi, vars, output, steps, state, options)
  } else {
    evalAssign(expr, vars)
    state.memOps++
    steps.push(
      makeStep(
        li,
        nextLi,
        vars,
        output,
        null,
        'assign',
        'DESTRUCTURING ASSIGNMENT',
        'DESTRUCTURING ASSIGNMENT',
        state,
        options,
      ),
    )
  }
}

function walkMemberWrite(expr, left, execute, li, nextLi, vars, output, steps, state, options) {
  const target = resolveWriteTarget(left, vars)
  const objName = left.object.type === 'Identifier' ? left.object.name : '对象'
  const { object, key: prop } = target
  const old = object && typeof object === 'object' ? dc(object) : null
  execute(expr, vars, target)
  state.memOps++
  if (options.trackObjects) state.extra.objOps++
  if (options.trackDS) state.extra.dsOps++

  const phase = Array.isArray(object) ? 'arr-set' : 'obj-set'
  let setBrain
  if (phase === 'arr-set' && options.trackArrays) {
    setBrain = buildArraySetBrain(objName, prop, Array.isArray(old) ? old : [], object)
  } else if (phase === 'obj-set' && options.trackObjects) {
    setBrain = buildObjSetBrain(objName, prop, old, object)
  } else {
    setBrain = `PROPERTY SET: ${objName}[${fv(prop)}] = ${fv(object?.[prop])}\n\nO(1) hash map operation.\n\nV8 Internal — Hidden Class Transition:\nAdding a new property causes V8 to transition the object's hidden class (Map). Each unique property addition creates a new Map in the transition tree. Objects that add properties in the SAME ORDER share Maps, enabling fast inline-cached access.\n\nIf you add properties in inconsistent orders across similar objects, V8 falls into "dictionary mode" (slow properties) — losing the fast-path optimization.`
  }
  steps.push(
    makeStep(
      li,
      nextLi,
      vars,
      output,
      objName,
      phase,
      setBrain,
      `SET: ${objName}[${fv(prop)}]`,
      state,
      options,
      false,
      { highlightKey: String(prop) },
    ),
  )
}

function walkCallExpr(expr, li, nextLi, vars, output, lines, steps, state, options) {
  // [本仓定制] 用户自定义函数：步入逐帧执行，而不是一步算完
  const fn = userFunction(expr, vars)
  if (fn) {
    walkUserCall(fn, expr, vars, output, lines, steps, state, options, 0)
    return
  }

  if (expr.callee.type === 'MemberExpression') {
    const objName = expr.callee.object.type === 'Identifier' ? expr.callee.object.name : null
    const method = expr.callee.computed ? null : expr.callee.property.name
    // 只有直接数组调用需要这里采集动画，其余交给 evalCall，避免重复求值。
    const obj = objName ? vars[objName] : null
    if (Array.isArray(obj) && method && typeof obj[method] === 'function') {
      const args = evalElements(expr.arguments, vars)
      const oldArr = [...obj]
      let result

      if (method === 'push') {
        obj.push(...args)
        state.memOps++
        if (options.trackArrays) state.extra.arrOps++
        if (options.trackDS) state.extra.dsOps++
        const pushBrain = options.trackArrays
          ? buildArrayPushBrain(objName, oldArr, obj, args[0])
          : options.trackDS
            ? buildDSPushBrain(objName, args[0], obj.length - 1)
            : `PUSH: ${objName}.push(${args.map(fv).join(', ')})\n\nElement added at index ${obj.length - 1}.\nNo other elements move — O(1).\n\nBefore: [${oldArr.map(fv).join(', ')}]\nAfter: [${obj.map(fv).join(', ')}]\n\nV8 Internal — Backing Store:\nArrays in V8 have a backing store (FixedArray) with extra capacity. Push appends to the end — if capacity remains, it's a single memory write. If the backing store is full, V8 allocates a new one ~1.5× larger and copies elements over (amortized O(1)).\n\nElements kind: ${obj.every((v) => typeof v === 'number' && Number.isInteger(v)) ? 'PACKED_SMI — fastest, unboxed integers' : obj.every((v) => typeof v === 'number') ? 'PACKED_DOUBLE — fast, unboxed doubles' : 'PACKED_ELEMENTS — tagged pointers (mixed types)'}`
        steps.push(
          makeStep(
            li,
            nextLi,
            vars,
            output,
            objName,
            'ds-push',
            pushBrain,
            `PUSH: ${objName}[${obj.length - 1}] ← ${fv(args[0])} | O(1)`,
            state,
            options,
            false,
            { highlightIndex: obj.length - 1 },
          ),
        )
        return
      }

      if (method === 'pop') {
        result = obj.pop()
        state.memOps++
        if (options.trackArrays) state.extra.arrOps++
        if (options.trackDS) state.extra.dsOps++
        const popBrain = options.trackArrays
          ? buildArrayPopBrain(objName, oldArr, obj, result)
          : options.trackDS
            ? buildDSPopBrain(objName, result, obj.length)
            : `POP: ${objName}.pop() → ${fv(result)}\n\nRemoves last element. O(1).\n\nBefore: [${oldArr.map(fv).join(', ')}]\nAfter: [${obj.map(fv).join(', ')}]\n\nV8 Internal:\nPop sets the last element slot to "the_hole" (V8's internal marker for deleted elements) and decrements the length. The backing store is NOT immediately shrunk — V8 avoids frequent reallocation. The removed value becomes eligible for GC if no other references exist.`
        steps.push(
          makeStep(
            li,
            nextLi,
            vars,
            output,
            objName,
            'ds-pop',
            popBrain,
            `POP: ${fv(result)} | O(1)`,
            state,
            options,
          ),
        )
        return
      }

      if (method === 'shift') {
        result = obj.shift()
        state.memOps++
        if (options.trackArrays) state.extra.arrOps++
        if (options.trackDS) state.extra.dsOps++
        const shiftBrain = options.trackArrays
          ? buildArrayShiftBrain(objName, oldArr, obj, result)
          : options.trackDS
            ? buildDSDequeueBrain(objName, result, obj.length)
            : `SHIFT: ${objName}.shift() → ${fv(result)}\n\nRemoves first element. All remaining elements shift left.\nThis is O(n) — ${obj.length} element${obj.length !== 1 ? 's' : ''} moved.\n\nBefore: [${oldArr.map(fv).join(', ')}]\nAfter: [${obj.map(fv).join(', ')}]\n\nV8 Internal — Expensive Operation:\nShift must copy every remaining element one position left in the backing store. Unlike pop (O(1)), shift touches every element — this is why queues built on arrays are slow.\n\nFor a proper O(1) queue, use a circular buffer or linked list. V8 cannot optimize away the element copying because shift fundamentally changes every element's index.`
        steps.push(
          makeStep(
            li,
            nextLi,
            vars,
            output,
            objName,
            'ds-dequeue',
            shiftBrain,
            `SHIFT: ${fv(result)} | O(n)`,
            state,
            options,
          ),
        )
        return
      }

      if (method === 'sort') {
        if (args[0] && typeof args[0] === 'function') obj.sort(args[0])
        else obj.sort()
        state.comps += Math.ceil(obj.length * Math.log2(obj.length || 1))
        if (options.trackDS) state.extra.dsOps++
        const sortBrain = options.trackArrays
          ? buildArraySortBrain(objName, oldArr, obj)
          : options.trackDS
            ? buildDSSortBrain(objName, obj.length)
            : `SORT: ${objName}.sort() — in-place\n\nBefore: [${oldArr.map(fv).join(', ')}]\nAfter: [${obj.map(fv).join(', ')}]\n\nTime: O(n log n). ~${Math.ceil(obj.length * Math.log2(obj.length || 1))} comparisons estimated.\n\nV8 Internal — TimSort:\nV8 uses TimSort (since 2019, implemented in Torque — V8's internal language). TimSort is a hybrid merge-sort + insertion-sort that exploits existing order in the data.\n\nKey details:\n  • Finds natural "runs" of already-sorted elements\n  • Small runs are extended with binary insertion sort\n  • Runs are merged with a modified merge sort\n  • Best case: O(n) if already sorted\n  • Worst case: O(n log n)\n  • Stable sort — equal elements keep their original order`
        steps.push(
          makeStep(
            li,
            nextLi,
            vars,
            output,
            objName,
            'ds-sort',
            sortBrain,
            `SORT: ${objName} | O(n log n)`,
            state,
            options,
          ),
        )
        return
      }

      // Generic array method
      if (typeof obj[method] === 'function') {
        result = obj[method](...args)
        if (options.trackArrays) state.extra.arrOps++
        steps.push(
          makeStep(
            li,
            nextLi,
            vars,
            output,
            objName,
            'arr-method',
            `${objName}.${method}(${args.map(fv).join(', ')})\n\nResult: ${fv(result)}`,
            `${objName}.${method}()`,
            state,
            options,
          ),
        )
        return
      }
    }

    // Object static methods
    if (expr.callee.object.type === 'Identifier' && expr.callee.object.name === 'Object') {
      const result = evalCall(expr, vars)
      const objMethodBrain = options.trackObjects
        ? buildObjMethodBrain(method)
        : `Object.${method}() — iterates all properties.\n\nResult: ${fv(result)}`
      steps.push(
        makeStep(
          li,
          nextLi,
          vars,
          output,
          null,
          'obj-method',
          objMethodBrain,
          `Object.${method}()`,
          state,
          options,
        ),
      )
      return
    }
  }

  // User-defined function call
  if (expr.callee.type === 'Identifier') {
    const fnName = expr.callee.name
    if (options.trackCalls) {
      state.extra.calls++
      state.extra.stack.push(fnName)
      if (state.extra.stack.length > state.extra.maxDepth)
        state.extra.maxDepth = state.extra.stack.length
    }

    const result = evalNode(expr, vars)

    // trackClosures: detect standalone closure call
    let callPhase = 'fn-call'
    if (options.trackClosures && state.extra.closureRegistry[fnName]) {
      callPhase = 'closure-call'
      const info = state.extra.closureRegistry[fnName]
      const cVars = {}
      for (const vn of info.capturedVarNames) {
        if (info.closureScope && vn in info.closureScope) cVars[vn] = info.closureScope[vn]
      }
      state.extra.closureVars = cVars
    }

    // Select brain text: closure-call, fnCall, or generic
    let callBrain
    if (callPhase === 'closure-call') {
      const info = state.extra.closureRegistry[fnName]
      const capturedNames = info ? info.capturedVarNames : []
      callBrain = buildClosureCallBrain('(expression)', fnName, capturedNames, result)
    } else if (options.trackCalls) {
      const depth = state.extra.stack ? state.extra.stack.length : 1
      callBrain = buildFnCallCallBrain(fnName, expr.arguments.length, result, depth)
    } else {
      callBrain = `FUNCTION CALL: ${fnName}(…)\n\nResult: ${fv(result)}\n\nV8 Internal — Call Stack Frame:\nV8 pushes a new frame onto the call stack containing:\n  • Return address — where to resume in the caller\n  • Arguments — ${expr.arguments.length} arg${expr.arguments.length !== 1 ? 's' : ''} passed\n  • Local variables — allocated as the function body executes\n  • Context pointer — link to outer scope for closure access\n\nV8 uses an inline cache (IC) at this call site. If ${fnName}() is always the same function, the IC is "monomorphic" and V8 can skip the lookup — jumping directly to the function's code.`
    }
    steps.push(
      makeStep(
        li,
        nextLi,
        vars,
        output,
        null,
        callPhase,
        callBrain,
        `CALL: ${fnName}()`,
        state,
        options,
      ),
    )

    if (options.trackCalls && state.extra.stack.length > 1) {
      state.extra.stack.pop()
    }
    return
  }

  // Fallback
  evalNode(expr, vars)
}

// ── If Statement ──
function walkIfStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth) {
  const li = nodeLine(stmt)
  const condVal = evalMaybe(stmt.test, vars, output, lines, steps, state, options, depth)
  state.comps++

  const { start, end } = stmt.test.loc
  const testText =
    start.line === end.line ? lines[start.line - 1].slice(start.column, end.column) : ''
  const condStr = lines[li] ? lines[li].trim() : ''

  let ifPrevType = null
  if (options.trackIf) {
    ifPrevType = state.extra.lastCondType
    state.extra.ifEvals++
    state.extra.lastCondType = typeof condVal
  }
  const condBrain = options.trackIf
    ? buildIfConditionBrain(!!condVal, condVal, ifPrevType, state.extra.ifEvals)
    : `CONDITION: ${condStr}\n\nEvaluated: ${condVal ? 'TRUE' : 'FALSE'}\n\nThe CPU ${condVal ? 'enters the if-block' : 'skips the if-block'}.\n\nV8 Internal — Branch Prediction & Speculation:\nModern CPUs predict which branch will be taken BEFORE evaluating the condition. V8's TurboFan compiler uses type feedback from Ignition to speculate on the likely path.\n\n${condVal ? 'The TRUE branch is taken. If this pattern repeats, TurboFan will optimize by assuming TRUE and generating faster code for this path.' : 'The FALSE branch is taken. The if-block code is skipped entirely — those bytecodes are never executed.'}\n\nIf the prediction is wrong (the branch flips), V8 must "deoptimize" — discard the optimized machine code and fall back to Ignition bytecode. This is called a "deopt" and is expensive.`
  steps.push(
    makeStep(
      li,
      null,
      vars,
      output,
      null,
      'condition',
      condBrain,
      `CMP: ${condVal ? 'TRUE → enter' : 'FALSE → skip'}`,
      state,
      options,
      false,
      { cond: !!condVal, testText },
    ),
  )

  if (condVal) {
    const block = stmt.consequent
    if (block.type === 'BlockStatement') {
      walkBlockBody(block.body, null, vars, output, lines, steps, state, options, depth + 1)
    } else {
      walkBlockBody([block], null, vars, output, lines, steps, state, options, depth + 1)
    }
    // Skip else
    if (stmt.alternate) {
      const elseLi = nodeLine(stmt.alternate)
      const skipElseBrain = options.trackIf
        ? buildIfSkipBrain(true)
        : 'TRUE path was taken — skipping else block entirely.'
      steps.push(
        makeStep(
          elseLi,
          nextLi,
          vars,
          output,
          null,
          'skip',
          skipElseBrain,
          'SKIP: else block',
          state,
          options,
        ),
      )
    }
  } else {
    // Skip if block
    if (stmt.consequent) {
      const skipIfBrain = options.trackIf
        ? buildIfSkipBrain(false)
        : 'Condition was FALSE — skipping if-block.'
      steps.push(
        makeStep(
          li,
          null,
          vars,
          output,
          null,
          'skip',
          skipIfBrain,
          'SKIP: if-block',
          state,
          options,
        ),
      )
    }
    if (stmt.alternate) {
      if (stmt.alternate.type === 'IfStatement') {
        walkIfStatement(stmt.alternate, nextLi, vars, output, lines, steps, state, options, depth)
      } else {
        const elseLi = nodeLine(stmt.alternate)
        const elseEnterBrain = options.trackIf
          ? buildIfElseEnterBrain()
          : 'Condition was FALSE — entering else block.'
        steps.push(
          makeStep(
            elseLi,
            null,
            vars,
            output,
            null,
            'else-enter',
            elseEnterBrain,
            'ENTER: else block',
            state,
            options,
          ),
        )
        if (stmt.alternate.type === 'BlockStatement') {
          walkBlockBody(
            stmt.alternate.body,
            null,
            vars,
            output,
            lines,
            steps,
            state,
            options,
            depth + 1,
          )
        } else {
          walkBlockBody(
            [stmt.alternate],
            null,
            vars,
            output,
            lines,
            steps,
            state,
            options,
            depth + 1,
          )
        }
      }
    }
  }
}

// ── For Statement ──
function walkForStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth) {
  const li = nodeLine(stmt)

  // Extract counter name from init (e.g. "i" from "let i = 0")
  let counterName = null
  if (stmt.init && stmt.init.type === 'VariableDeclaration' && stmt.init.declarations[0]) {
    const d = stmt.init.declarations[0]
    if (d.id && d.id.type === 'Identifier') counterName = d.id.name
  }

  // ── Per-iteration binding (ES2015 `let` / `const` semantics) ──
  // When the loop initialiser is a lexical declaration, each iteration runs
  // against a fresh snapshot of the loop bindings. Closures created inside the
  // body capture that iteration's snapshot rather than the shared `vars`
  // object, so the classic closure-in-loop example returns [0,1,2] — matching
  // how real JavaScript engines create a fresh binding per iteration. `var`
  // loops keep the historical flat-scope behaviour (single shared binding).
  const isLexical = !!(
    stmt.init &&
    stmt.init.type === 'VariableDeclaration' &&
    (stmt.init.kind === 'let' || stmt.init.kind === 'const')
  )
  const loopBindings = collectLexicalNames([stmt.init])

  // Init
  if (stmt.init) {
    if (stmt.init.type === 'VariableDeclaration') {
      walkVarDeclaration(stmt.init, li, vars, output, lines, steps, state, options)
    } else {
      evalNode(stmt.init, vars)
    }
  }

  let guard = 0
  let prevCounterVal = null
  // [本仓定制] 可追踪循环以本次调用的步数预算为准，不提前静默退出。
  while (guard++ < (state._maxSteps || MAX_STEPS)) {
    // Test
    if (stmt.test) {
      const counterVal = counterName ? vars[counterName] : null
      const testVal = evalMaybe(stmt.test, vars, output, lines, steps, state, options, depth)
      state.comps++
      if (options.trackLoops) state.extra.loopIters++

      const iterNum = options.trackLoops ? state.extra.loopIters : guard
      const isHot = iterNum >= 3

      let loopBrain
      if (options.trackLoops) {
        loopBrain = buildLoopTestBrain(!!testVal, iterNum, counterName, counterVal, prevCounterVal)
      } else {
        loopBrain =
          `LOOP TEST: ${testVal ? 'TRUE → execute body' : 'FALSE → exit loop'}\n\nIteration ${iterNum}` +
          `\n\nV8 Internal — ${isHot ? 'HOT LOOP DETECTED:' : 'Loop Profiling:'}\n` +
          (isHot
            ? `This loop has run ${iterNum} times. V8's Ignition interpreter has been collecting type feedback on every iteration — tracking what types the variables hold and which branches are taken.\n\n` +
              `At this point, TurboFan (V8's optimizing JIT compiler) would kick in and compile this loop into optimized machine code using On-Stack Replacement (OSR) — the running bytecode is swapped out for native code MID-EXECUTION without restarting the loop.\n\n` +
              `TurboFan optimizations applied:\n` +
              `  • Loop-invariant code motion — expressions that don't change are hoisted out\n` +
              `  • Bounds check elimination — array index checks are removed if proven safe\n` +
              `  • Inlining — small function calls inside the loop are expanded inline`
            : `V8's Ignition is still interpreting this loop as bytecode. Each iteration adds type feedback to the FeedbackVector. After enough iterations (~2-4 in practice), TurboFan will consider this loop "hot" and JIT-compile it.`)
      }
      steps.push(
        makeStep(
          li,
          null,
          vars,
          output,
          null,
          'loop-test',
          loopBrain,
          `LOOP: ${testVal ? 'continue' : 'exit'}${isHot ? ' | JIT' : ''}`,
          state,
          options,
          false,
          { loopIter: iterNum },
        ),
      )

      prevCounterVal = counterVal
      if (!testVal) break
    } else {
      // [本仓定制] 缺省条件的 for 循环也消耗预算，空循环同样能报告超限。
      steps.push(
        makeStep(
          li,
          null,
          vars,
          output,
          null,
          'loop-test',
          'FOR: No condition. Continue to the loop body.',
          'FOR: no test',
          state,
          options,
        ),
      )
    }

    // Body — for lexical loops, runs against a fresh per-iteration scope so
    // any closures created here capture this iteration's binding values.
    // walkBlockBody additionally scopes let/const declared in the body itself.
    const iterScope = isLexical ? copyScope(vars, loopBindings) : vars
    const body = stmt.body.type === 'BlockStatement' ? stmt.body.body : [stmt.body]
    let hitBreak = false
    try {
      walkBlockBody(body, null, iterScope, output, lines, steps, state, options, depth + 1)
    } catch (sig) {
      if (sig instanceof BreakSignal) hitBreak = true
      else if (!(sig instanceof ContinueSignal)) throw sig
    }

    // Propagate body-driven mutations of non-loop bindings back to the shared
    // scope. The loop binding(s) stay frozen in the snapshot the closures
    // captured, while everything else (accumulators, outer vars, leaked
    // block-locals) carries forward exactly as before.
    if (isLexical) mergeScope(iterScope, vars, loopBindings)

    if (hitBreak) break

    // Update
    if (stmt.update) {
      const updateName =
        stmt.update.type === 'UpdateExpression'
          ? stmt.update.argument.name
          : stmt.update.type === 'AssignmentExpression'
            ? stmt.update.left.type === 'Identifier'
              ? stmt.update.left.name
              : null
            : null
      evalNode(stmt.update, vars)
      if (updateName) state.memOps++
    }
  }
}

// ── While Statement ──
function walkWhileStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth) {
  const li = nodeLine(stmt)
  let guard = 0
  // [本仓定制] 让 makeStep 报告本次运行超限。
  while (guard++ < (state._maxSteps || MAX_STEPS)) {
    const testVal = evalMaybe(stmt.test, vars, output, lines, steps, state, options, depth)
    state.comps++
    if (options.trackLoops) state.extra.loopIters++

    const whileIter = options.trackLoops ? state.extra.loopIters : guard
    const whileHot = whileIter >= 3
    const whileBrain = options.trackLoops
      ? buildWhileTestBrain(!!testVal, whileIter)
      : `WHILE TEST: ${testVal ? 'TRUE → execute body' : 'FALSE → exit loop'}\n\nIteration ${whileIter}` +
        `\n\nV8 Internal — ${whileHot ? 'HOT LOOP → TurboFan JIT compiles this into native machine code via OSR.' : 'Ignition is collecting type feedback. TurboFan will optimize after ~2-4 iterations.'}`
    steps.push(
      makeStep(
        li,
        null,
        vars,
        output,
        null,
        'loop-test',
        whileBrain,
        `WHILE: ${testVal ? 'continue' : 'exit'}${whileHot ? ' | JIT' : ''}`,
        state,
        options,
      ),
    )

    if (!testVal) break

    const body = stmt.body.type === 'BlockStatement' ? stmt.body.body : [stmt.body]
    let hitBreak = false
    try {
      walkBlockBody(body, null, vars, output, lines, steps, state, options, depth + 1)
    } catch (sig) {
      if (sig instanceof BreakSignal) hitBreak = true
      else if (!(sig instanceof ContinueSignal)) throw sig
    }
    if (hitBreak) break
  }
}

// ── Function Declaration ──
function walkFunctionDeclaration(stmt, nextLi, vars, output, lines, steps, state, options) {
  const li = nodeLine(stmt)
  const name = stmt.id.name
  const published = publishBlockFunction(stmt, vars)
  if (published) state.memOps++
  if (options.trackCalls) {
    state.extra.calls = state.extra.calls || 0
  }

  let fnPhase = published ? 'fn-block-publish' : 'fn-declare'
  // trackClosures: check if this function itself closes over outer vars
  if (options.trackClosures) {
    const fn = vars[name]
    if (fn?._astNode === stmt && fn._closureOuterVars) {
      const outerNames = new Set(Object.keys(fn._closureOuterVars).filter((k) => k !== name))
      const captured = detectClosureVarNames(fn._astNode, outerNames)
      if (captured.size > 0) {
        state.extra.closureRegistry[name] = {
          created: true,
          capturedVarNames: [...captured],
          closureScope: fn._closureOuterVars,
        }
        const cVars = {}
        for (const vn of captured) {
          if (vn in fn._closureOuterVars) cVars[vn] = fn._closureOuterVars[vn]
        }
        state.extra.closureVars = cVars
        fnPhase = 'closure-create'
      }
    }
  }

  const params = stmt.params.map((p) => (p.type === 'Identifier' ? p.name : '...')).join(', ')
  let fnBrain
  if (fnPhase === 'closure-create') {
    const regEntry = state.extra.closureRegistry[name]
    const capturedNames = regEntry ? regEntry.capturedVarNames : []
    fnBrain = buildClosureFnDeclareBrain(name, params, capturedNames)
  } else if (options.trackCalls) {
    fnBrain = buildFnCallFnDeclareBrain(name, params)
  } else {
    fnBrain =
      `FUNCTION DECLARATION: ${name}(${params})\n\nThe function binding was initialized on entering this scope. The body runs when called.\n\nParameters: ${params || '(none)'}` +
      `\n\nV8 Internal — Lazy Compilation:\n` +
      `V8 uses "lazy parsing" — it only fully parses and compiles a function when it's first CALLED, not when it's declared. Right now, V8 does a quick "pre-parse" to check for syntax errors and find the function boundaries, but doesn't generate bytecode yet.\n\n` +
      `When ${name}() is called:\n` +
      `  1. Full parse → AST for the function body\n` +
      `  2. Ignition → bytecode generation\n` +
      `  3. FeedbackVector created → tracks argument types for future optimization\n` +
      `  4. If called often → TurboFan JIT compiles to native machine code`
  }
  steps.push(
    makeStep(
      li,
      nextLi,
      vars,
      output,
      name,
      fnPhase,
      fnBrain,
      `FUNC: ${name}(${params})`,
      state,
      options,
    ),
  )
}

// ── Return Statement ──
function walkReturnStatement(stmt, nextLi, vars, output, lines, steps, state, options) {
  const li = nodeLine(stmt)
  const val = stmt.argument
    ? evalMaybe(stmt.argument, vars, output, lines, steps, state, options, 0)
    : undefined
  let returnBrain
  if (options.trackCalls) {
    const currentFn =
      state.extra.stack && state.extra.stack.length > 1
        ? state.extra.stack[state.extra.stack.length - 1]
        : null
    returnBrain = buildFnCallReturnBrain(val, currentFn)
  } else {
    returnBrain = `RETURN: ${fv(val)}\n\nThe function exits and returns this value to the caller.\n\nV8 Internal — Stack Frame Teardown:\nWhen a function returns, V8:\n  1. Places the return value in the accumulator register\n  2. Restores the caller's frame pointer (FP) and stack pointer (SP)\n  3. Pops the current frame off the call stack\n  4. Jumps back to the return address saved when the function was called\n\nAll local variables in this frame become unreachable and eligible for garbage collection.`
  }
  steps.push(
    makeStep(
      li,
      nextLi,
      vars,
      output,
      null,
      'fn-return',
      returnBrain,
      `RETURN: ${fv(val)}`,
      state,
      options,
    ),
  )

  // [本仓定制] 在用户函数里，return 是真的要回到调用方
  if ((state.extra.fnDepth || 0) > 0) throw new ReturnSignal(val)
}

// ── Switch Statement ──
function walkSwitchStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth) {
  const li = nodeLine(stmt)
  const disc = evalNode(stmt.discriminant, vars)
  state.comps++

  steps.push(
    makeStep(
      li,
      null,
      vars,
      output,
      null,
      'switch-enter',
      `SWITCH: evaluating discriminant → ${fv(disc)}\n\nV8 Internal — Jump Tables:\nFor switch statements with integer cases, V8 can compile a jump table — a direct array of code addresses indexed by the case value. This is O(1) dispatch, much faster than chained if/else comparisons.\n\nFor non-integer or sparse cases, V8 falls back to sequential comparison (like if/else if chains).`,
      `SWITCH: ${fv(disc)}`,
      state,
      options,
    ),
  )

  // The entire switch body is ONE block scope in real JS — let/const declared
  // in any case is scoped to the switch and shared across cases.
  const allCaseStmts = []
  for (const c of stmt.cases) allCaseStmts.push(...c.consequent)
  const swLexicals = collectLexicalNames(allCaseStmts)
  const swScope = swLexicals.length ? copyScope(vars) : vars
  initializeStatementList(allCaseStmts, swScope)

  let matched = false
  let fell = false
  try {
    for (const c of stmt.cases) {
      if (c.test) {
        const caseVal = evalNode(c.test, swScope)
        state.comps++
        if (!matched && !fell) {
          if (disc === caseVal) {
            matched = true
            const caseLi = nodeLine(c)
            steps.push(
              makeStep(
                caseLi,
                null,
                swScope,
                output,
                null,
                'switch-case',
                `CASE ${fv(caseVal)}: MATCH — executing this branch.`,
                `CASE: ${fv(caseVal)} ✓`,
                state,
                options,
              ),
            )
          } else {
            const caseLi = nodeLine(c)
            steps.push(
              makeStep(
                caseLi,
                null,
                swScope,
                output,
                null,
                'skip',
                `CASE ${fv(caseVal)}: no match (${fv(disc)} !== ${fv(caseVal)}). Skipping.`,
                `CASE: ${fv(caseVal)} ✗`,
                state,
                options,
              ),
            )
            continue
          }
        }
      } else {
        // default case
        if (!matched) {
          matched = true
          const caseLi = nodeLine(c)
          steps.push(
            makeStep(
              caseLi,
              null,
              swScope,
              output,
              null,
              'switch-default',
              `DEFAULT: No case matched — executing default branch.`,
              `DEFAULT`,
              state,
              options,
            ),
          )
        }
      }
      if (matched) {
        let hitBreak = false
        for (const s of c.consequent) {
          try {
            walkStatement(s, null, swScope, output, lines, steps, state, options, depth + 1)
          } catch (sig) {
            if (sig instanceof BreakSignal) {
              hitBreak = true
              break
            }
            throw sig
          }
        }
        if (hitBreak) break
        fell = true // fall-through to next case
      }
    }
  } finally {
    if (swScope !== vars) mergeScope(swScope, vars, swLexicals)
  }
}

// ── For...of / For...in Statement ──
function walkForOfStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth) {
  const li = nodeLine(stmt)
  const iterable = evalNode(stmt.right, vars)
  const isForIn = stmt.type === 'ForInStatement'
  const items = isForIn ? Object.keys(iterable || {}) : iterable || []
  const target = stmt.left.type === 'VariableDeclaration' ? stmt.left.declarations[0].id : stmt.left
  const targetName =
    target.type === 'Identifier'
      ? target.name
      : lines[li]?.slice(target.loc.start.column, target.loc.end.column) || '循环目标'
  const names = collectLexicalNames([stmt.left])

  // let/const loop bindings are scoped to the loop — fresh per iteration,
  // gone after the loop ends. `var` (or plain identifier) keeps writing to
  // the outer scope, matching real JS.
  const isLexical = !!(
    stmt.left.type === 'VariableDeclaration' &&
    (stmt.left.kind === 'let' || stmt.left.kind === 'const')
  )

  const initBrain = options.trackLoops
    ? buildForOfInitBrain(isForIn, iterable)
    : `${isForIn ? 'FOR...IN' : 'FOR...OF'}: iterating over ${fv(iterable)}\n\n${isForIn ? 'for...in iterates over enumerable property KEYS (strings).' : 'for...of iterates over iterable VALUES (arrays, strings, Maps, Sets).'}\n\n` +
      `V8 Internal — Iterator Protocol:\n${isForIn ? "V8 collects all enumerable keys from the object and its prototype chain using EnumCache (a cached list of keys attached to the hidden class). If the object's Map hasn't changed, this cache is reused — O(1) to start iteration." : 'V8 calls the [Symbol.iterator]() method on the iterable to get an iterator object. Each iteration calls iterator.next(), which returns {value, done}. Arrays use a fast-path ArrayIterator that avoids creating intermediate objects.'}`
  steps.push(
    makeStep(
      li,
      null,
      vars,
      output,
      null,
      'loop-init',
      initBrain,
      `${isForIn ? 'FOR-IN' : 'FOR-OF'}: ${Array.isArray(items) ? items.length : '?'} items`,
      state,
      options,
    ),
  )

  let guard = 0
  for (const item of items) {
    // [本仓定制] 跟踪步数的运行由 makeStep 截断。无步数限制时保留原迭代保护。
    if (++guard > (state._maxSteps || MAX_STEPS + 1)) break
    const iterScope = isLexical ? copyScope(vars) : vars
    writeLoopTarget(stmt.left, item, iterScope)
    state.memOps++
    if (options.trackLoops) state.extra.loopIters++

    const iterNum = options.trackLoops ? state.extra.loopIters : guard
    const forOfBrain = options.trackLoops
      ? buildForOfIterBrain(isForIn, targetName, item, iterNum)
      : `${isForIn ? 'FOR...IN' : 'FOR...OF'} iteration ${iterNum}: ${targetName} = ${fv(item)}` +
        `\n\nV8 Internal — ${iterNum >= 3 ? 'HOT LOOP → TurboFan JIT via OSR.' : 'Ignition collecting type feedback.'}`
    steps.push(
      makeStep(
        li,
        null,
        iterScope,
        output,
        target.type === 'Identifier' ? targetName : null,
        'loop-test',
        forOfBrain,
        `${isForIn ? 'FOR-IN' : 'FOR-OF'}: ${targetName}=${fv(item)}`,
        state,
        options,
        false,
        { loopIter: iterNum },
      ),
    )

    const body = stmt.body.type === 'BlockStatement' ? stmt.body.body : [stmt.body]
    let hitBreak = false
    try {
      walkBlockBody(body, null, iterScope, output, lines, steps, state, options, depth + 1)
    } catch (sig) {
      if (sig instanceof BreakSignal) hitBreak = true
      else if (!(sig instanceof ContinueSignal)) throw sig
    }
    // Carry body mutations of non-loop bindings back to the outer scope;
    // the loop binding itself stays scoped to this iteration.
    if (isLexical) mergeScope(iterScope, vars, names)
    if (hitBreak) break
  }
}

// ── Do...While Statement ──
function walkDoWhileStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth) {
  const li = nodeLine(stmt)
  let guard = 0
  // [本仓定制] 让 makeStep 报告本次运行超限。
  while (guard++ < (state._maxSteps || MAX_STEPS)) {
    // Execute body first
    const body = stmt.body.type === 'BlockStatement' ? stmt.body.body : [stmt.body]
    let hitBreak = false
    try {
      walkBlockBody(body, null, vars, output, lines, steps, state, options, depth + 1)
    } catch (sig) {
      if (sig instanceof BreakSignal) hitBreak = true
      else if (!(sig instanceof ContinueSignal)) throw sig
    }
    if (hitBreak) break
    // Then test
    const testVal = evalMaybe(stmt.test, vars, output, lines, steps, state, options, depth)
    state.comps++
    if (options.trackLoops) state.extra.loopIters++

    const doIter = options.trackLoops ? state.extra.loopIters : guard
    const doWhileBrain = options.trackLoops
      ? buildDoWhileTestBrain(!!testVal, doIter)
      : `DO...WHILE TEST: ${testVal ? 'TRUE → repeat body' : 'FALSE → exit loop'}\n\nIteration ${doIter}\n\ndo...while always executes the body at least once before checking the condition.\n\nV8 Internal — ${doIter >= 3 ? 'HOT LOOP → TurboFan JIT via OSR.' : 'Ignition collecting type feedback.'}`
    steps.push(
      makeStep(
        li,
        null,
        vars,
        output,
        null,
        'loop-test',
        doWhileBrain,
        `DO-WHILE: ${testVal ? 'continue' : 'exit'}`,
        state,
        options,
      ),
    )

    if (!testVal) break
  }
}

// ── Try/Catch/Finally Statement ──
function walkTryStatement(stmt, nextLi, vars, output, lines, steps, state, options, depth) {
  const li = nodeLine(stmt)

  steps.push(
    makeStep(
      li,
      null,
      vars,
      output,
      null,
      'try-enter',
      `TRY BLOCK: Entering protected code region.\n\nV8 Internal — Exception Handling:\nV8 sets up an exception handler on the stack. This is lightweight — just saving a pointer to the catch handler. There is NO performance cost for entering a try block if no exception is thrown.\n\nThe cost comes only when an exception IS thrown: V8 must unwind the stack, search for the matching catch handler, and create the Error object with a stack trace.`,
      `TRY: enter`,
      state,
      options,
    ),
  )

  try {
    walkBlockBody(stmt.block.body, null, vars, output, lines, steps, state, options, depth + 1)
  } catch (e) {
    // [本仓定制] 编辑器的步数中止应先交给外层解释器处理。
    if (e instanceof ReturnSignal || e instanceof StepLimitError || e?.unsupported) throw e
    if (stmt.handler) {
      const catchLi = nodeLine(stmt.handler)
      const { scope, names, value: errVal } = enterCatchScope(stmt.handler, e, vars)
      if (stmt.handler.param) state.memOps++

      steps.push(
        makeStep(
          catchLi,
          null,
          scope,
          output,
          null,
          'catch-enter',
          `CATCH: Exception caught → ${fv(errVal)}\n\nV8 Internal — Stack Unwinding:\nV8 unwound the call stack from the throw point to this catch handler. All intermediate stack frames were discarded. The Error object contains a .stack property with the full call trace — V8 captures this lazily (only formatted when .stack is actually read).`,
          `CATCH: ${fv(errVal)}`,
          state,
          options,
        ),
      )

      try {
        walkBlockBody(
          stmt.handler.body.body,
          null,
          scope,
          output,
          lines,
          steps,
          state,
          options,
          depth + 1,
        )
      } finally {
        if (scope !== vars) mergeScope(scope, vars, names)
      }
    }
  }

  if (stmt.finalizer) {
    const finLi = nodeLine(stmt.finalizer)
    steps.push(
      makeStep(
        finLi,
        null,
        vars,
        output,
        null,
        'finally-enter',
        `FINALLY: This block ALWAYS runs — whether an exception was thrown or not.\n\nV8 Internal:\nFinally blocks are compiled as a separate code path that both the normal and exceptional control flows jump to. V8 ensures this block runs even if a return statement was executed inside try or catch.`,
        `FINALLY`,
        state,
        options,
      ),
    )

    walkBlockBody(stmt.finalizer.body, null, vars, output, lines, steps, state, options, depth + 1)
  }
}

// ── Throw Statement ──
function walkThrowStatement(stmt, nextLi, vars, output, lines, steps, state, options) {
  const li = nodeLine(stmt)
  const val = evalNode(stmt.argument, vars)

  steps.push(
    makeStep(
      li,
      null,
      vars,
      output,
      null,
      'throw',
      `THROW: ${fv(val)}\n\nAn exception is being thrown. Execution jumps to the nearest catch block.\n\nV8 Internal — Error Object Creation:\nWhen you throw, V8 creates an Error object and captures the current call stack. Stack trace capture is one of the most expensive operations in V8 — it must walk every frame on the call stack and record file/line information.\n\nPro tip: In hot paths, avoid throw for flow control. Use return values instead.`,
      `THROW: ${fv(val)}`,
      state,
      options,
    ),
  )

  const err = new Error(typeof val === 'string' ? val : fv(val))
  err._thrownValue = val
  throw err
}

// ── Class Declaration ──
function walkClassDeclaration(stmt, nextLi, vars, output, lines, steps, state, options) {
  const li = nodeLine(stmt)
  const name = stmt.id ? stmt.id.name : 'Anonymous'

  // Extract methods and constructor
  const methods = []
  for (const item of stmt.body.body) {
    if (item.type === 'MethodDefinition') {
      const mName =
        item.key.type === 'Identifier' ? item.key.name : String(evalNode(item.key, vars))
      const params = item.value.params
        .map((p) => (p.type === 'Identifier' ? p.name : '...'))
        .join(', ')
      if (item.kind === 'constructor') {
        methods.unshift(`constructor(${params})`)
      } else {
        methods.push(`${item.static ? 'static ' : ''}${mName}(${params})`)
      }
    }
  }

  // Build the class as a constructor function
  const parentClass = stmt.superClass ? evalNode(stmt.superClass, vars) : null
  bindVariable(vars, name, createClassFromNode(stmt, vars, parentClass))
  state.memOps++

  steps.push(
    makeStep(
      li,
      nextLi,
      vars,
      output,
      name,
      'class-declare',
      `CLASS DECLARATION: ${name}${stmt.superClass ? ' extends ' + (stmt.superClass.name || '?') : ''}\n\n` +
        `Methods: ${methods.length ? methods.join(', ') : '(none)'}\n\n` +
        `V8 Internal — Hidden Classes & Prototypes:\n` +
        `V8 creates a Map (hidden class) for instances of ${name}. All instances created by "new ${name}()" will share this Map if the constructor always assigns properties in the same order.\n\n` +
        `The prototype chain:\n` +
        `  instance → ${name}.prototype → ${stmt.superClass ? stmt.superClass.name + '.prototype → ' : ''}Object.prototype → null\n\n` +
        `V8 uses inline caches on prototype method lookups. After the first call, method dispatch becomes a direct pointer — no prototype chain walking needed.` +
        (stmt.superClass
          ? `\n\nInheritance: V8 links the prototype chains. The "super" keyword uses V8's internal [[HomeObject]] reference to find the parent class's methods.`
          : ''),
      `CLASS: ${name}`,
      state,
      options,
    ),
  )
}

// ═══ Helpers ═══

function makeStep(
  lineIndex,
  nextLineIndex,
  vars,
  output,
  highlight,
  phase,
  brain,
  memLabel,
  state,
  options,
  done = false,
  extra = {},
) {
  // Guard: throw if we've exceeded the step limit (unless this is a terminal step)
  if (!done && state._maxSteps && state._stepCount >= state._maxSteps) {
    throw new StepLimitError(state._maxSteps)
  }
  state._stepCount++

  const step = {
    lineIndex,
    nextLineIndex: nextLineIndex !== null ? nextLineIndex : -1,
    linked: options.captureList?.(vars),
    vars: dc(vars),
    output: [...output],
    highlight,
    phase,
    brain,
    memLabel,
    memOps: state.memOps,
    comps: state.comps,
    done: done || false,
    ...extra,
  }
  // Add module-specific fields
  if (options.trackLoops) step.loopIters = state.extra.loopIters || 0
  if (options.trackCalls) {
    step.calls = state.extra.calls || 0
    step.maxDepth = state.extra.maxDepth || 0
    step.stack = [...(state.extra.stack || ['Global'])]
    step.frames = dc(state.extra.frames || {})
  }
  if (options.trackArrays) {
    step.arrOps = state.extra.arrOps || 0
    // Build arrays map
    step.arrays = {}
    for (const [k, v] of Object.entries(vars)) {
      if (Array.isArray(v)) step.arrays[k] = v.slice()
    }
  }
  if (options.trackObjects) step.objOps = state.extra.objOps || 0
  if (options.trackDS) step.dsOps = state.extra.dsOps || 0
  if (options.trackClosures) {
    // Build scope chain: Global frame + one frame per registered closure
    const reg = state.extra.closureRegistry || {}
    const scopeChain = [{ name: 'Global', vars: dc(vars), isClosure: false }]
    for (const [cname, info] of Object.entries(reg)) {
      if (info.created && info.closureScope && info.capturedVarNames) {
        const cVars = {}
        for (const vn of info.capturedVarNames) {
          if (vn in info.closureScope) cVars[vn] = dc(info.closureScope[vn])
        }
        scopeChain.push({ name: cname, vars: cVars, isClosure: true })
      }
    }
    step.scopeChain = scopeChain
    step.closureVars = dc(state.extra.closureVars || {})
  }
  return step
}
