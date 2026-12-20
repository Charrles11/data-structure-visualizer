/**
 * Vivix — JavaScript Visualizer
 *
 * @author     Henry Onilude
 * @copyright  2026 Henry Onilude
 * @license    MIT
 * @link       https://github.com/HenryOnilude/vivix
 */

// AST evaluation, function/class creation, closure detection.

// ── Module-level flag: set to true during interpret() when trackClosures is on ──
export let _globalTrackClosures = false
export function setGlobalTrackClosures(val) {
  _globalTrackClosures = val
}

import { TDZ } from './utils.js'

// ── Map AST node to source line (0-indexed) ──
export function nodeLine(node) {
  return node && node.loc ? node.loc.start.line - 1 : -1
}

// ── Find next meaningful line after current ──
export function findNextLine(lines, fromLine) {
  for (let i = fromLine + 1; i < lines.length; i++) {
    const t = lines[i].trim()
    if (t && t !== '{' && t !== '}' && !t.startsWith('//')) return i
  }
  return -1
}

function makeRuntimeError(ErrorType, message) {
  const error = new ErrorType(message)
  error._thrownValue = { name: error.name, message }
  return error
}

const unavailableGlobals = new Set([
  'Promise',
  'JSON',
  'Date',
  'RegExp',
  'WeakMap',
  'WeakSet',
  'Symbol',
  'BigInt',
  'Proxy',
  'Reflect',
  'Uint8Array',
  'Int32Array',
  'Float64Array',
  'ArrayBuffer',
  'window',
  'document',
  'fetch',
  'setTimeout',
  'setInterval',
  'console',
  'Math',
  'Number',
  'String',
  'Object',
  'Array',
  'Set',
  'Map',
  'Boolean',
])
function unavailable(feature) {
  const error = new Error('Unsupported API: ' + feature)
  error.unsupported = { feature }
  return error
}

// Keep unbound lookup distinct from a binding whose value is undefined.
function readIdentifier(name, vars, allowUnbound = false) {
  if (Object.hasOwn(vars, name)) {
    const value = vars[name]
    if (value === TDZ)
      throw makeRuntimeError(ReferenceError, `Cannot access '${name}' before initialization`)
    return value
  }
  if (name === 'Infinity') return Infinity
  if (name === 'NaN') return NaN
  if (name === 'undefined' || allowUnbound) return undefined
  if (unavailableGlobals.has(name)) throw unavailable(name)
  throw makeRuntimeError(ReferenceError, `${name} is not defined`)
}

// Keep binding metadata outside the values that are shown in the trace.
const constants = new WeakMap()
const bindingSources = new WeakMap()
const variableScopes = new WeakMap()

function setBinding(vars, name, value) {
  if (vars[name] === TDZ) readIdentifier(name, vars)
  if (constants.get(vars)?.has(name)) {
    throw makeRuntimeError(TypeError, 'Assignment to constant variable.')
  }
  vars[name] = value
}

// Inherited names refer to their declaring scope. A loop can snapshot its own
// bindings for a new iteration, while other names keep referring to the same cells.
export function copyScope(vars, snapshots = []) {
  const scope = {}
  const sources = new Map()
  for (const name of Object.keys(vars)) {
    const source = bindingSources.get(vars)?.get(name) ?? vars
    if (snapshots.includes(name)) {
      bindVariable(scope, name, vars[name], constants.get(source)?.has(name) ? 'const' : 'let')
    } else {
      sources.set(name, source)
      Object.defineProperty(scope, name, {
        enumerable: true,
        configurable: true,
        get: () => source[name],
        set: (value) => {
          setBinding(source, name, value)
        },
      })
    }
  }
  bindingSources.set(scope, sources)
  if (variableScopes.has(vars)) variableScopes.set(scope, variableScopes.get(vars))
  return scope
}

export function mergeScope(scope, outerVars, scopedNames) {
  for (const key of Object.keys(scope)) {
    if (!scopedNames.includes(key) && !bindingSources.get(scope)?.has(key)) {
      outerVars[key] = scope[key]
    }
  }
}

export function bindVariable(vars, name, value, kind) {
  const environment = variableScopes.get(vars)
  if (
    kind === 'var' &&
    environment?.blockFunctionNames?.has(name) &&
    bindingSources.get(vars)?.get(name) === environment.vars
  ) {
    setBinding(environment.vars, name, value)
    return
  }
  bindingSources.get(vars)?.delete(name)
  if (kind === 'const') {
    if (!constants.has(vars)) constants.set(vars, new Set())
    constants.get(vars).add(name)
  } else {
    constants.get(vars)?.delete(name)
  }
  Object.defineProperty(vars, name, { value, writable: true, configurable: true, enumerable: true })
}

function propertyError(action, object, property) {
  return makeRuntimeError(
    TypeError,
    `Cannot ${action} properties of ${object} (${action === 'read' ? 'reading' : 'setting'} '${String(property)}')`,
  )
}

// ── Safely evaluate an AST expression node against current vars ──
export function evalNode(node, vars) {
  if (!node) return undefined

  switch (node.type) {
    case 'Literal':
      return node.value

    case 'Identifier':
      return readIdentifier(node.name, vars)

    case 'TemplateLiteral': {
      let result = ''
      for (let i = 0; i < node.quasis.length; i++) {
        result += node.quasis[i].value.cooked
        if (i < node.expressions.length) {
          result += String(evalNode(node.expressions[i], vars))
        }
      }
      return result
    }

    case 'BinaryExpression':
    case 'LogicalExpression':
      return evalBinary(node, vars)

    case 'UnaryExpression':
      return evalUnary(node, vars)

    case 'ConditionalExpression': {
      const test = evalNode(node.test, vars)
      return test ? evalNode(node.consequent, vars) : evalNode(node.alternate, vars)
    }

    case 'AssignmentExpression': {
      const val = evalAssign(node, vars)
      return val
    }

    case 'UpdateExpression':
      return evalUpdate(node, vars)

    case 'MemberExpression':
      return evalMember(node, vars)

    case 'CallExpression':
      return evalCall(node, vars)

    case 'ArrayExpression':
      return evalElements(node.elements, vars)

    case 'ObjectExpression': {
      const obj = {}
      for (const prop of node.properties) {
        if (prop.type === 'SpreadElement') {
          const spread = evalNode(prop.argument, vars)
          if (typeof spread === 'object' && spread !== null) Object.assign(obj, spread)
        } else {
          const key =
            !prop.computed && prop.key.type === 'Identifier'
              ? prop.key.name
              : evalNode(prop.key, vars)
          Object.defineProperty(obj, key, {
            value: evalNode(prop.value, vars),
            writable: true,
            enumerable: true,
            configurable: true,
          })
        }
      }
      return obj
    }

    case 'SpreadElement':
      return evalNode(node.argument, vars)

    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
      return createFuncFromNode(node, vars)

    case 'NewExpression': {
      const name = node.callee.type === 'Identifier' ? node.callee.name : null
      if (name && !Object.hasOwn(vars, name)) {
        if (name === 'Array') return makeArray(evalElements(node.arguments, vars))
        if (name === 'Set') return new Set(...evalElements(node.arguments, vars))
        if (name === 'Map') return new Map(...evalElements(node.arguments, vars))
      }
      const ctor = evalNode(node.callee, vars)
      const args = evalElements(node.arguments, vars)
      if (typeof ctor === 'function') return ctor(...args)
      return {}
    }

    case 'ThisExpression':
      return vars['this'] || {}

    case 'ClassExpression':
      return createClassFromNode(
        node,
        vars,
        node.superClass ? evalNode(node.superClass, vars) : null,
      )

    case 'SequenceExpression':
      return node.expressions.reduce((_, expr) => evalNode(expr, vars), undefined)

    default:
      return undefined
  }
}

export function evalBinary(node, vars) {
  const l = evalNode(node.left, vars)
  // Short-circuit for logical
  if (node.operator === '&&') return l ? evalNode(node.right, vars) : l
  if (node.operator === '||') return l ? l : evalNode(node.right, vars)
  if (node.operator === '??') return l !== null && l !== undefined ? l : evalNode(node.right, vars)

  return applyBinary(node.operator, l, evalNode(node.right, vars))
}

function applyBinary(operator, l, r) {
  switch (operator) {
    case '+':
      return l + r
    case '-':
      return l - r
    case '*':
      return l * r
    case '/':
      return l / r
    case '%':
      return l % r
    case '**':
      return l ** r
    case '===':
      return l === r
    case '!==':
      return l !== r
    case '==':
      return l == r
    case '!=':
      return l != r
    case '<':
      return l < r
    case '>':
      return l > r
    case '<=':
      return l <= r
    case '>=':
      return l >= r
    case '&':
      return l & r
    case '|':
      return l | r
    case '^':
      return l ^ r
    case '<<':
      return l << r
    case '>>':
      return l >> r
    case '>>>':
      return l >>> r
    case 'in':
      return l in r
    case 'instanceof':
      return false // simplified
    default:
      return undefined
  }
}

export function evalUnary(node, vars) {
  const arg =
    node.operator === 'typeof' && node.argument.type === 'Identifier'
      ? readIdentifier(node.argument.name, vars, true)
      : evalNode(node.argument, vars)
  switch (node.operator) {
    case '-':
      return -arg
    case '+':
      return +arg
    case '!':
      return !arg
    case 'typeof':
      return typeof arg
    case 'void':
      return undefined
    default:
      return undefined
  }
}

// Resolve the object and property once, then reuse that reference for the write and the trace.
export function resolveWriteTarget(node, vars) {
  if (node.type === 'Identifier') {
    const name = node.name
    return {
      read: () => readIdentifier(name, vars),
      write(value) {
        try {
          setBinding(vars, name, value)
        } catch (error) {
          if (error instanceof Error && error._interpLine == null && nodeLine(node) >= 0) {
            error._interpLine = nodeLine(node)
          }
          throw error
        }
      },
    }
  }
  if (node.type === 'MemberExpression') {
    const object = evalNode(node.object, vars)
    const property = node.computed ? evalNode(node.property, vars) : node.property.name
    const key = typeof property === 'symbol' ? property : String(property)
    return {
      object,
      key,
      read() {
        if (object == null) throw propertyError('read', object, key)
        return object[key]
      },
      write(value) {
        if (object == null) throw propertyError('set', object, key)
        if (typeof object === 'object' || typeof object === 'function') object[key] = value
      },
    }
  }
  return null
}

// Both ordinary destructuring assignments and loop targets use the same writes.
function writePattern(pattern, read, vars, declarationKind) {
  switch (pattern.type) {
    case 'Identifier':
    case 'MemberExpression': {
      if (declarationKind) bindVariable(vars, pattern.name, read(), declarationKind)
      else resolveWriteTarget(pattern, vars).write(read())
      return
    }
    case 'AssignmentPattern':
      writePattern(
        pattern.left,
        () => {
          const value = read()
          return value === undefined ? evalNode(pattern.right, vars) : value
        },
        vars,
        declarationKind,
      )
      return
    case 'ArrayPattern': {
      const value = read()
      if (typeof value?.[Symbol.iterator] !== 'function') {
        throw makeRuntimeError(TypeError, 'Cannot destructure a non-iterable value.')
      }
      const iterator = value[Symbol.iterator]()
      let done = false
      const next = () => {
        if (done) return undefined
        const step = iterator.next()
        done = !!step.done
        return done ? undefined : step.value
      }
      try {
        for (const element of pattern.elements) {
          if (!element) next()
          else if (element.type === 'RestElement') {
            writePattern(
              element.argument,
              () => {
                const remaining = []
                while (!done) {
                  const item = next()
                  if (!done) remaining.push(item)
                }
                return remaining
              },
              vars,
              declarationKind,
            )
          } else writePattern(element, next, vars, declarationKind)
        }
      } finally {
        if (!done) iterator.return?.()
      }
      return
    }
    case 'ObjectPattern': {
      const value = read()
      if (value == null)
        throw makeRuntimeError(TypeError, 'Cannot destructure properties of ' + value + '.')
      const object = Object(value)
      const used = new Set()
      for (const prop of pattern.properties) {
        if (prop.type === 'RestElement') {
          writePattern(
            prop.argument,
            () =>
              Object.fromEntries(
                Reflect.ownKeys(object)
                  .filter(
                    (key) =>
                      !used.has(key) && Object.prototype.propertyIsEnumerable.call(object, key),
                  )
                  .map((key) => [key, object[key]]),
              ),
            vars,
            declarationKind,
          )
          continue
        }
        const property = prop.computed
          ? evalNode(prop.key, vars)
          : (prop.key.name ?? prop.key.value)
        const key = typeof property === 'symbol' ? property : String(property)
        used.add(key)
        writePattern(prop.value, () => object[key], vars, declarationKind)
      }
      return
    }
    default:
      throw makeRuntimeError(TypeError, 'Unsupported assignment target: ' + pattern.type)
  }
}

export function enterCatchScope(handler, error, vars) {
  const value =
    error != null && Object.hasOwn(error, '_thrownValue')
      ? error._thrownValue
      : (error?.message ?? 'error')
  const names = bindingNames(handler.param)
  const scope = handler.param ? copyScope(vars) : vars
  if (handler.param) writePattern(handler.param, () => value, scope, 'let')
  return { scope, names, value }
}

export function bindPattern(pattern, value, vars, kind) {
  writePattern(pattern, () => value, vars, kind)
  return bindingNames(pattern)
}

export function writeLoopTarget(left, value, vars) {
  if (left.type === 'VariableDeclaration') {
    bindPattern(left.declarations[0].id, value, vars, left.kind)
  } else {
    writePattern(left, () => value, vars)
  }
}

export function evalAssign(node, vars, target = resolveWriteTarget(node.left, vars)) {
  const { operator } = node
  if (!target) {
    const value = evalNode(node.right, vars)
    writePattern(node.left, () => value, vars)
    return value
  }
  if (operator === '=') {
    const value = evalNode(node.right, vars)
    target.write(value)
    return value
  }
  const previous = target.read()
  if (
    (operator === '&&=' && !previous) ||
    (operator === '||=' && previous) ||
    (operator === '??=' && previous != null)
  )
    return previous

  const right = evalNode(node.right, vars)
  const value = ['&&=', '||=', '??='].includes(operator)
    ? right
    : applyBinary(operator.slice(0, -1), previous, right)
  target.write(value)
  return value
}

export function evalUpdate(node, vars, target = resolveWriteTarget(node.argument, vars)) {
  const value = target.read()
  const previous = typeof value === 'bigint' ? value : Number(value)
  const one = typeof previous === 'bigint' ? 1n : 1
  const next = node.operator === '++' ? previous + one : previous - one
  target.write(next)
  return node.prefix ? next : previous
}

export function evalMember(node, vars) {
  const obj = evalNode(node.object, vars)
  const prop = node.computed ? evalNode(node.property, vars) : node.property.name
  if (obj == null) throw propertyError('read', obj, prop)

  // Built-in property access
  if (prop === 'length' && (Array.isArray(obj) || typeof obj === 'string')) return obj.length

  return obj[prop]
}

// 数组字面量与参数列表按源代码顺序求值。空槽不创建属性，展开时则使用迭代器的值。
export function evalElements(elements, vars, evaluate = evalNode) {
  const result = []
  for (const element of elements) {
    if (!element) {
      result.length++
    } else if (element.type === 'SpreadElement') {
      const iterable = evaluate(element.argument, vars)
      if (typeof iterable?.[Symbol.iterator] !== 'function')
        throw makeRuntimeError(TypeError, 'Spread value is not iterable')
      for (const value of iterable) result.push(value)
    } else {
      result.push(evaluate(element, vars))
    }
  }
  return result
}

// 限制教学轨迹中单次预分配的快照大小。
function checkArrayLength(length) {
  if (length > 32768) throw makeRuntimeError(RangeError, '数组预分配最多支持 32768 项')
}
function makeArray(args) {
  if (args.length === 1 && typeof args[0] === 'number') checkArrayLength(args[0])
  return Array(...args)
}
export function evalCall(node, vars) {
  // console.log
  if (
    node.callee.type === 'MemberExpression' &&
    node.callee.object.type === 'Identifier' &&
    node.callee.object.name === 'console' &&
    node.callee.property.name === 'log'
  ) {
    return '__CONSOLE_LOG__'
  }

  // Array/Object methods via member expression
  if (node.callee.type === 'MemberExpression') {
    const target = node.callee.object
    // Built-in calls have separate dispatch from user variables.
    const builtin =
      target.type === 'Identifier' &&
      !Object.hasOwn(vars, target.name) &&
      ['Object', 'Math', 'Array'].includes(target.name)
    if (
      target.type === 'Identifier' &&
      !Object.hasOwn(vars, target.name) &&
      unavailableGlobals.has(target.name) &&
      !builtin &&
      !node.callee.computed
    ) {
      throw unavailable(target.name + '.' + node.callee.property.name)
    }
    const obj = builtin ? null : evalNode(target, vars)
    const method = node.callee.computed
      ? evalNode(node.callee.property, vars)
      : node.callee.property.name

    if (builtin) {
      if (target.name === 'Array' && ['from', 'isArray', 'of'].includes(method)) {
        const args = evalElements(node.arguments, vars)
        if (method === 'from') checkArrayLength(args[0]?.length)
        return Array[method](...args)
      }
      if (target.name === 'Object' && ['keys', 'values', 'entries'].includes(method)) {
        return Object[method](...evalElements(node.arguments, vars))
      }
      if (
        target.name === 'Math' &&
        Object.hasOwn(Math, method) &&
        typeof Math[method] === 'function'
      ) {
        return Math[method](...evalElements(node.arguments, vars))
      }
      if (
        (target.name === 'Object' && Object.hasOwn(Object, method)) ||
        (target.name === 'Array' && (Object.hasOwn(Array, method) || method === 'fromAsync'))
      ) {
        throw unavailable(target.name + '.' + String(method))
      }
      throw makeRuntimeError(TypeError, `${target.name}.${String(method)} is not a function`)
    }

    if (obj == null) throw propertyError('read', obj, method)

    const args = evalElements(node.arguments, vars)
    if (Array.isArray(obj)) {
      if (method === 'push') {
        obj.push(...args)
        return obj.length
      }
      if (method === 'pop') return obj.pop()
      if (method === 'shift') return obj.shift()
      if (method === 'unshift') {
        obj.unshift(...args)
        return obj.length
      }
      if (method === 'indexOf') return obj.indexOf(args[0])
      if (method === 'includes') return obj.includes(args[0])
      if (method === 'splice') return obj.splice(...args)
      if (method === 'join') return obj.join(args[0])
      if (method === 'reverse') {
        obj.reverse()
        return obj
      }
      if (method === 'slice') return obj.slice(...args)
      if (method === 'concat') return obj.concat(...args)
      if (method === 'sort') {
        if (args[0] && typeof args[0] === 'function') {
          obj.sort(args[0])
        } else {
          obj.sort()
        }
        return obj
      }
      if (method === 'map' && typeof args[0] === 'function') return obj.map(args[0])
      if (method === 'filter' && typeof args[0] === 'function') return obj.filter(args[0])
      if (method === 'reduce' && typeof args[0] === 'function')
        return args.length > 1 ? obj.reduce(args[0], args[1]) : obj.reduce(args[0])
      if (method === 'forEach' && typeof args[0] === 'function') {
        obj.forEach(args[0])
        return undefined
      }
      if (method === 'find' && typeof args[0] === 'function') return obj.find(args[0])
      if (method === 'findIndex' && typeof args[0] === 'function') return obj.findIndex(args[0])
      if (method === 'every' && typeof args[0] === 'function') return obj.every(args[0])
      if (method === 'some' && typeof args[0] === 'function') return obj.some(args[0])
      if (method === 'flat') return obj.flat(args[0])
    }

    if (typeof obj === 'string') {
      if (method === 'charAt') return obj.charAt(args[0])
      if (method === 'indexOf') return obj.indexOf(args[0])
      if (method === 'slice') return obj.slice(...args)
      if (method === 'substring') return obj.substring(...args)
      if (method === 'toUpperCase') return obj.toUpperCase()
      if (method === 'toLowerCase') return obj.toLowerCase()
      if (method === 'split') return obj.split(args[0])
      if (method === 'trim') return obj.trim()
      if (method === 'replace') return obj.replace(args[0], args[1])
      if (method === 'includes') return obj.includes(args[0])
      if (method === 'startsWith') return obj.startsWith(args[0])
      if (method === 'endsWith') return obj.endsWith(args[0])
      if (method === 'repeat') return obj.repeat(args[0])
    }

    if (typeof obj === 'number') {
      if (method === 'toFixed') return obj.toFixed(args[0])
      if (method === 'toString') return obj.toString(args[0])
    }

    // Generic method call on objects (includes class prototype methods)
    if (obj && typeof obj[method] === 'function') {
      const fn = obj[method]
      if (fn._isInterpreted) {
        fn._thisBinding = obj
        return fn(...args)
      }
      return fn.call(obj, ...args)
    }
    throw makeRuntimeError(TypeError, `${String(method)} is not a function`)
  }

  // User functions and the editor's existing built-in helpers.
  if (node.callee.type === 'Identifier') {
    const { name } = node.callee
    if (!Object.hasOwn(vars, name)) {
      if (name === 'Array') return makeArray(evalElements(node.arguments, vars))
      if (name === 'parseInt') return parseInt(...evalElements(node.arguments, vars))
      if (name === 'parseFloat') return parseFloat(...evalElements(node.arguments, vars))
      if (name === 'String') return String(...evalElements(node.arguments, vars))
      if (name === 'Number') return Number(...evalElements(node.arguments, vars))
      if (name === 'Boolean') return Boolean(...evalElements(node.arguments, vars))
      if (name === 'isNaN') return isNaN(...evalElements(node.arguments, vars))
      if (name === 'isFinite') return isFinite(...evalElements(node.arguments, vars))
    }
    const fn = readIdentifier(name, vars)
    if (typeof fn !== 'function') throw makeRuntimeError(TypeError, `${name} is not a function`)
    return fn(...evalElements(node.arguments, vars))
  }

  const fn = evalNode(node.callee, vars)
  if (typeof fn !== 'function') throw makeRuntimeError(TypeError, 'Expression is not a function')
  return fn(...evalElements(node.arguments, vars))
}

const functionScopes = new WeakMap()

export function enterFunctionScope(fn, args) {
  const { outerVars, strict } = functionScopes.get(fn)
  const local = copyScope(outerVars)
  const { body, params } = fn._astNode
  const statements = body.type === 'BlockStatement' ? body.body : []
  variableScopes.set(local, { strict })
  if (fn._thisBinding !== undefined) {
    bindVariable(local, 'this', fn._thisBinding)
    fn._thisBinding = undefined
  }
  for (let index = 0; index < params.length; index++) {
    const param = params[index]
    if (param.type === 'RestElement') {
      writePattern(param.argument, () => args.slice(index), local, 'let')
    } else {
      writePattern(param, () => args[index], local, 'let')
    }
  }
  initializeVariableScope(statements, local, params, strict)
  return local
}

export function createFuncFromNode(node, outerVars, forceStrict = false) {
  const fn = function (...args) {
    const local = enterFunctionScope(fn, args)
    return node.body.type === 'BlockStatement'
      ? execStmtSimple(node.body, local)?.value
      : evalNode(node.body, local)
  }
  const strict =
    forceStrict ||
    variableScopes.get(outerVars)?.strict ||
    (node.body.type === 'BlockStatement' &&
      node.body.body.some((statement) => statement.directive === 'use strict'))
  functionScopes.set(fn, { outerVars, strict })
  fn._isInterpreted = true
  // Source name from the AST — immune to minifier renaming.
  // Named functions: node.id.name ('makeCounter'); anonymous: null → 'ƒ ()'
  fn._sourceName = node.id ? node.id.name : null
  // [本仓定制] 逐帧步入函数体要用到 AST 节点，所以无条件挂上；
  // 只有闭包追踪才需要外层作用域引用。
  fn._astNode = fn._astNode || node
  if (_globalTrackClosures) {
    fn._closureOuterVars = outerVars
  }
  return fn
}

// ── Closure-detection AST helpers ──────────────────────────────────────────

export function collectIdentifierRefs(node, refs = new Set()) {
  if (!node || typeof node !== 'object') return refs
  if (node.type === 'Identifier') {
    refs.add(node.name)
    return refs
  }
  for (const key of Object.keys(node)) {
    if (key === 'type' || key === 'loc' || key === 'start' || key === 'end' || key === 'range')
      continue
    const child = node[key]
    if (Array.isArray(child))
      child.forEach((c) => {
        if (c && typeof c === 'object') collectIdentifierRefs(c, refs)
      })
    else if (child && typeof child === 'object') collectIdentifierRefs(child, refs)
  }
  return refs
}

export function collectDeclaredNames(bodyNode) {
  const names = new Set()
  function walk(node) {
    if (!node || typeof node !== 'object') return
    if (node.type === 'VariableDeclaration') {
      for (const d of node.declarations) {
        if (d.id && d.id.type === 'Identifier') names.add(d.id.name)
        else if (d.id && d.id.type === 'ObjectPattern')
          d.id.properties.forEach((p) => {
            if (p.value && p.value.type === 'Identifier') names.add(p.value.name)
          })
        else if (d.id && d.id.type === 'ArrayPattern')
          d.id.elements.forEach((e) => {
            if (e && e.type === 'Identifier') names.add(e.name)
          })
      }
    }
    if (node.type === 'FunctionDeclaration' && node.id) names.add(node.id.name)
    // Don't recurse into nested functions — they have their own scope
    if (node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression') return
    for (const key of Object.keys(node)) {
      if (['type', 'loc', 'start', 'end', 'range'].includes(key)) continue
      const child = node[key]
      if (Array.isArray(child))
        child.forEach((c) => {
          if (c && typeof c === 'object') walk(c)
        })
      else if (child && typeof child === 'object') walk(child)
    }
  }
  walk(bodyNode)
  return names
}

const _CLOSURE_BUILTINS = new Set([
  'undefined',
  'null',
  'true',
  'false',
  'Infinity',
  'NaN',
  'console',
  'Math',
  'Object',
  'Array',
  'String',
  'Number',
  'Boolean',
  'parseInt',
  'parseFloat',
  'isNaN',
  'isFinite',
  'arguments',
  'this',
])

/** Returns the set of variable names captured from outer scope by a function node. */
// ── Seed TDZ markers for let/const declared in a statement list ───────────
export function seedTDZ(stmts, vars) {
  for (const s of stmts) {
    if (s.type !== 'VariableDeclaration') continue
    for (const { id } of s.declarations) {
      for (const name of bindingNames(id)) {
        if (s.kind !== 'var') bindVariable(vars, name, TDZ, s.kind)
        else if (!Object.hasOwn(vars, name)) bindVariable(vars, name, undefined)
      }
    }
  }
}

// Function declarations bind before the first statement, in source order so
// the last declaration with the same name wins in a script or function body.
export function initializeStatementList(statements, vars) {
  seedTDZ(statements, vars)
  for (const statement of statements) {
    if (statement.type === 'FunctionDeclaration') {
      bindVariable(vars, statement.id.name, createFuncFromNode(statement, vars))
    }
  }
}

// Web legacy semantics (Annex B): reserve an outer var slot at script or
// function entry. Running the declaration copies its current lexical value.
export function initializeVariableScope(statements, vars, params = [], forceStrict = false) {
  const strict = forceStrict || statements.some((statement) => statement.directive === 'use strict')
  const scope = { strict, vars, blockFunctions: new Set(), blockFunctionNames: new Set() }
  variableScopes.set(vars, scope)
  if (strict) return

  const excludesVar = (statement) =>
    statement?.type === 'ClassDeclaration' ||
    (statement?.type === 'VariableDeclaration' && statement.kind !== 'var')
  const lexicalNames = (list) => collectLexicalNames(list.filter(excludesVar))
  const rootNames = new Set([...params.flatMap(bindingNames), ...lexicalNames(statements)])

  function collectBlock(list, blocked) {
    const names = new Set([...blocked, ...lexicalNames(list)])
    for (const statement of list) collect(statement, names, true)
  }

  function collect(statement, blocked, inBlock = false) {
    if (!statement) return
    switch (statement.type) {
      case 'FunctionDeclaration': {
        const { name } = statement.id
        if (!inBlock || statement.async || statement.generator || blocked.has(name)) return
        scope.blockFunctions.add(statement)
        scope.blockFunctionNames.add(name)
        // An inherited name does not initialize the slot in this function.
        if (!Object.hasOwn(vars, name) || bindingSources.get(vars)?.has(name)) {
          bindVariable(vars, name, undefined)
        }
        return
      }
      case 'BlockStatement':
        collectBlock(statement.body, blocked)
        return
      case 'IfStatement':
        collect(statement.consequent, blocked, true)
        collect(statement.alternate, blocked, true)
        return
      case 'SwitchStatement':
        collectBlock(
          statement.cases.flatMap((branch) => branch.consequent),
          blocked,
        )
        return
      case 'ForStatement':
      case 'ForInStatement':
      case 'ForOfStatement':
        collect(
          statement.body,
          new Set([...blocked, ...lexicalNames([statement.init ?? statement.left])]),
        )
        return
      case 'WhileStatement':
      case 'DoWhileStatement':
        collect(statement.body, blocked)
        return
      case 'TryStatement': {
        collect(statement.block, blocked)
        const param = statement.handler?.param
        // Annex B permits var to share a simple catch parameter, but not a pattern.
        const catchNames = param?.type === 'Identifier' ? [] : bindingNames(param)
        collect(statement.handler?.body, new Set([...blocked, ...catchNames]))
        collect(statement.finalizer, blocked)
        return
      }
    }
  }

  for (const statement of statements) collect(statement, rootNames)
}

export function publishBlockFunction(statement, vars) {
  const scope = variableScopes.get(vars)
  if (!scope?.blockFunctions?.has(statement)) return false
  const { name } = statement.id
  setBinding(scope.vars, name, vars[name])
  return true
}

// ── Collect names scoped to a block ──
function bindingNames(pattern) {
  switch (pattern?.type) {
    case 'Identifier':
      return [pattern.name]
    case 'AssignmentPattern':
      return bindingNames(pattern.left)
    case 'RestElement':
      return bindingNames(pattern.argument)
    case 'ArrayPattern':
      return pattern.elements.flatMap(bindingNames)
    case 'ObjectPattern':
      return pattern.properties.flatMap((prop) => bindingNames(prop.value ?? prop))
    default:
      return []
  }
}

export function collectLexicalNames(stmts) {
  return stmts.flatMap((stmt) => {
    if (stmt?.type === 'VariableDeclaration' && (stmt.kind === 'let' || stmt.kind === 'const')) {
      return stmt.declarations.flatMap(({ id }) => bindingNames(id))
    }
    return stmt?.type === 'ClassDeclaration' || stmt?.type === 'FunctionDeclaration'
      ? bindingNames(stmt.id)
      : []
  })
}

export function detectClosureVarNames(funcNode, outerVarNames) {
  if (!funcNode || !funcNode.body) return new Set()
  const refs = collectIdentifierRefs(funcNode.body)
  const localNames = new Set(
    (funcNode.params || []).map((p) =>
      p.type === 'Identifier' ? p.name : p.type === 'AssignmentPattern' ? p.left.name : '_',
    ),
  )
  if (funcNode.body.type === 'BlockStatement') {
    for (const n of collectDeclaredNames(funcNode.body)) localNames.add(n)
  }
  const captured = new Set()
  for (const ref of refs) {
    if (!localNames.has(ref) && outerVarNames.has(ref) && !_CLOSURE_BUILTINS.has(ref)) {
      captured.add(ref)
    }
  }
  return captured
}

export function createClassFromNode(stmt, outerVars, parentClass) {
  // Find the constructor method
  let ctorNode = null
  const methodDefs = []
  const staticDefs = []
  for (const item of stmt.body.body) {
    if (item.type === 'MethodDefinition') {
      if (item.kind === 'constructor') ctorNode = item.value
      else if (item.static) staticDefs.push(item)
      else methodDefs.push(item)
    }
  }

  // Build the constructor function
  function ClassCtor(...args) {
    const instance = Object.create(ClassCtor.prototype)
    // Run constructor body
    if (ctorNode) {
      const localVars = copyScope(outerVars)
      bindVariable(localVars, 'this', instance)
      ctorNode.params.forEach((p, i) => {
        const name =
          p.type === 'Identifier' ? p.name : p.type === 'AssignmentPattern' ? p.left.name : '_'
        bindVariable(
          localVars,
          name,
          i < args.length
            ? args[i]
            : p.type === 'AssignmentPattern'
              ? evalNode(p.right, outerVars)
              : undefined,
        )
      })
      initializeVariableScope(ctorNode.body.body, localVars, ctorNode.params, true)
      execStmtSimple(ctorNode.body, localVars)
      // Copy this.* assignments back
      for (const [k, v] of Object.entries(localVars.this || {})) {
        instance[k] = v
      }
    }
    return instance
  }

  // Set up prototype chain
  if (parentClass) {
    ClassCtor.prototype = Object.create(parentClass.prototype || {})
    ClassCtor.prototype.constructor = ClassCtor
  }

  // Add prototype methods
  for (const m of methodDefs) {
    const mName = m.key.type === 'Identifier' ? m.key.name : String(evalNode(m.key, outerVars))
    ClassCtor.prototype[mName] = createFuncFromNode(m.value, outerVars, true)
  }

  // Add static methods
  for (const m of staticDefs) {
    const mName = m.key.type === 'Identifier' ? m.key.name : String(evalNode(m.key, outerVars))
    ClassCtor[mName] = createFuncFromNode(m.value, outerVars, true)
  }

  return ClassCtor
}

// Simple statement executor for function bodies (no step tracking)
export function execStmtSimple(stmt, vars) {
  if (!stmt) return null
  switch (stmt.type) {
    case 'VariableDeclaration':
      for (const { id, init } of stmt.declarations) {
        if (
          stmt.kind === 'var' &&
          !init &&
          id.type === 'Identifier' &&
          Object.hasOwn(vars, id.name)
        )
          continue
        bindPattern(id, evalNode(init, vars), vars, stmt.kind)
      }
      return null
    case 'ExpressionStatement':
      evalNode(stmt.expression, vars)
      return null
    case 'ReturnStatement':
      return { __return__: true, value: stmt.argument ? evalNode(stmt.argument, vars) : undefined }
    case 'IfStatement': {
      const branch = evalNode(stmt.test, vars) ? stmt.consequent : stmt.alternate
      return branch?.type === 'FunctionDeclaration'
        ? execSimpleLoopBody(branch, vars)
        : execStmtSimple(branch, vars)
    }
    case 'ForStatement': {
      const names = collectLexicalNames([stmt.init])
      let scope = names.length ? copyScope(vars) : vars
      if (scope !== vars) seedTDZ([stmt.init], scope)
      execStmtSimple(stmt.init, scope)
      let guard = 0
      while (guard++ < 10000) {
        if (stmt.test && !evalNode(stmt.test, scope)) break
        const result = execSimpleLoopBody(stmt.body, scope)
        if (result?.__break__) break
        if (result?.__return__) return result
        if (names.length) scope = copyScope(scope, names)
        if (stmt.update) evalNode(stmt.update, scope)
      }
      return null
    }
    case 'WhileStatement': {
      let guard = 0
      while (guard++ < 10000) {
        if (!evalNode(stmt.test, vars)) break
        const result = execSimpleLoopBody(stmt.body, vars)
        if (result?.__break__) break
        if (result?.__return__) return result
      }
      return null
    }
    case 'DoWhileStatement': {
      let guard = 0
      while (guard++ < 10000) {
        const result = execSimpleLoopBody(stmt.body, vars)
        if (result?.__break__) break
        if (result?.__return__) return result
        if (!evalNode(stmt.test, vars)) break
      }
      return null
    }
    case 'ForOfStatement':
    case 'ForInStatement': {
      const iterable = evalNode(stmt.right, vars)
      const items = stmt.type === 'ForInStatement' ? Object.keys(iterable || {}) : iterable || []
      const names = collectLexicalNames([stmt.left])
      let guard = 0
      for (const item of items) {
        if (guard++ > 10000) break
        const scope = names.length ? copyScope(vars) : vars
        writeLoopTarget(stmt.left, item, scope)
        try {
          const result = execSimpleLoopBody(stmt.body, scope)
          if (result?.__break__) break
          if (result?.__return__) return result
        } finally {
          if (scope !== vars) mergeScope(scope, vars, names)
        }
      }
      return null
    }
    case 'SwitchStatement': {
      const disc = evalNode(stmt.discriminant, vars)
      const statements = stmt.cases.flatMap((branch) => branch.consequent)
      const names = collectLexicalNames(statements)
      const scope = names.length ? copyScope(vars) : vars
      initializeStatementList(statements, scope)
      let matched = false
      try {
        for (const branch of stmt.cases) {
          if (!matched && branch.test && evalNode(branch.test, scope) !== disc) continue
          matched = true
          for (const statement of branch.consequent) {
            if (statement.type === 'BreakStatement') return null
            const result = execStmtSimple(statement, scope)
            if (result?.__return__) return result
          }
        }
        return null
      } finally {
        if (scope !== vars) mergeScope(scope, vars, names)
      }
    }
    case 'TryStatement': {
      try {
        return execStmtSimple(stmt.block, vars)
      } catch (error) {
        if (!stmt.handler || error?.unsupported) throw error
        const { scope, names } = enterCatchScope(stmt.handler, error, vars)
        try {
          return execStmtSimple(stmt.handler.body, scope)
        } finally {
          if (scope !== vars) mergeScope(scope, vars, names)
        }
      } finally {
        const result = execStmtSimple(stmt.finalizer, vars)
        // eslint-disable-next-line no-unsafe-finally -- A JavaScript finally return overrides a pending return or throw.
        if (result?.__return__) return result
      }
    }

    case 'ThrowStatement': {
      const val = evalNode(stmt.argument, vars)
      const err = new Error(typeof val === 'string' ? val : String(val))
      err._thrownValue = val
      throw err
    }
    case 'ClassDeclaration': {
      const name = stmt.id ? stmt.id.name : null
      const parentClass = stmt.superClass ? evalNode(stmt.superClass, vars) : null
      if (name) bindVariable(vars, name, createClassFromNode(stmt, vars, parentClass))
      return null
    }
    case 'FunctionDeclaration':
      publishBlockFunction(stmt, vars)
      return null
    case 'BlockStatement':
      return execSimpleLoopBody(stmt, vars)
    case 'BreakStatement':
    case 'ContinueStatement':
      return null
    default:
      return null
  }
}

function execSimpleLoopBody(stmt, vars) {
  const statements = stmt.type === 'BlockStatement' ? stmt.body : [stmt]
  const names = collectLexicalNames(statements)
  const scope = names.length ? copyScope(vars) : vars
  initializeStatementList(statements, scope)
  try {
    for (const statement of statements) {
      if (statement.type === 'BreakStatement') return { __break__: true }
      if (statement.type === 'ContinueStatement') return null
      const result = execStmtSimple(statement, scope)
      if (result?.__return__) return result
    }
    return null
  } finally {
    if (scope !== vars) mergeScope(scope, vars, names)
  }
}

// ── Helper: detect console.log calls ──
export function isConsoleLog(expr) {
  return (
    expr.type === 'CallExpression' &&
    expr.callee.type === 'MemberExpression' &&
    expr.callee.object.type === 'Identifier' &&
    expr.callee.object.name === 'console' &&
    expr.callee.property.name === 'log'
  )
}

export function detectPhase(val) {
  if (Array.isArray(val)) return 'ds-create'
  if (typeof val === 'object' && val !== null) return 'obj-create'
  if (typeof val === 'function') return 'fn-declare'
  return 'declare'
}
