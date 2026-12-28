import assert from 'node:assert/strict'
import {
  DRAFT_KEY,
  LAST_SUCCESS_KEY,
  MAX_SOURCE_LENGTH,
  isSampleSource,
  loadEditorSource,
  saveEditorSource,
} from '../src/editor/editorDraft.ts'
import { samples, defaultSample } from '../src/data/editorSamples.js'
import { MAX_STEPS, runCode } from '../src/lib/jstrace/adapt.js'

let passed = 0
function test(name, verify) {
  try {
    verify()
    passed++
    console.log('  ok   ' + name)
  } catch (error) {
    process.exitCode = 1
    console.error('  FAIL ' + name, error)
  }
}

test('冒泡 JS 与课堂按相同条件提前结束，比较、趟数和最终数组一致', () => {
  const sample = samples.find((s) => s.id === 'bubble').code
  for (const [arr, comparisons, rounds] of [
    [[49, 38, 65, 97, 76, 13, 27, 49], 27, 6],
    [[1, 2, 3, 4, 5, 6, 7, 8], 7, 1],
    [[4, 4, 4, 4, 4, 4, 4, 4], 7, 1],
    [[8, 7, 6, 5, 4, 3, 2, 1], 28, 7],
  ]) {
    const code = sample
      .replace(/let arr = .*/, 'let arr = ' + JSON.stringify(arr))
      .replace('if (arr[j]', 'checks++\n    if (arr[j]')
      .replace('let flag = false', 'passes++\n  let flag = false')
    const result = runCode('let checks=0, passes=0\n' + code + '\nconsole.log(checks, passes)')
    assert.ok(!result.error, result.error)
    assert.deepEqual(result.output, [
      JSON.stringify([...arr].sort((a, b) => a - b)),
      comparisons + ' ' + rounds,
    ])
  }
})

test('数组、调用、动态键、稀疏数组遵循 JavaScript 求值语义', () => {
  for (const [code, expected] of [
    ['const a=[3,1,2];const b=[...a];a[0]=8;console.log(b.length,b[0])', '3 3'],
    ['console.log(...[],Math.max(...[1,2,3]),...[4,5])', '3 4 5'],
    ['const b=[];let i=0;b.push(...[i++],i++,...[i++]);console.log(b,i)', '[0,1,2] 3'],
    ['function add(a,b){return a+b} console.log(add(...[4,5]))', '9'],
    ['let i=0;const a=[1];a.fill(...[i++]); console.log(i,a[0])', '1 0'],
    ['let i=0;const k="A";const d={[k]:0,k:1,[i++]:2};console.log(d.A,d.k,d[0],i)', '0 1 2 1'],
    [
      'const a=[1,,undefined];const b=[...a];console.log(a.length,1 in a,2 in a,1 in b)',
      '3 false true true',
    ],
    ['const o={a:3}; console.log(Object.keys(...[o]))', '["a"]'],
  ]) {
    const result = runCode(code)
    assert.ok(!result.error, result.error)
    assert.deepEqual(result.output, [expected], code)
  }
  for (const code of ['let a=[...1]', 'Math.max(...null)', 'console.log(...{})']) {
    assert.match(runCode(code).error, /TypeError.*iterable/)
  }
})

test('基础数组、Set 与 Map 以及同名局部绑定', () => {
  for (const [code, expected] of [
    ['let a=Array(3).fill(0);console.log(a,Array.from({length:3},(_,i)=>i))', '[0,0,0] [0,1,2]'],
    ['const s=new Set([1,2,1]);s.add(3);console.log(s.size,...s)', '3 1 2 3'],
    ['const dist=new Map();dist.set("A",0);console.log(dist.get("A"),dist.has("B"))', '0 false'],
    ['const Array=x=>x+1;console.log(Array(2))', '3'],
  ])
    assert.deepEqual(runCode(code).output, [expected], code)
})

test('不支持的语法应在执行前定位，内置能力与真正的未声明变量分开提示', () => {
  for (const [code, feature] of [
    ['const v={}; console.log(v?.a)', '可选链'],
    ['async function load() {}', 'async'],
    ['function* gen() {}', '生成器'],
    ['import("example")', '动态导入'],
    ['export const n = 2', '模块'],
  ]) {
    const r = runCode('console.log(42)\n' + code)
    assert.equal(r.diagnostic?.kind, 'unsupported', code)
    assert.equal(r.diagnostic.line, 2)
    assert.ok(r.diagnostic.column > 0 && r.diagnostic.message.includes(feature), code)
    assert.deepEqual(r.frames, [])
  }
  for (const api of [
    'Promise.resolve(1)',
    'JSON.stringify([1])',
    'Array.fromAsync([])',
    'new Date()',
    'Object.assign({}, {})',
    'console.warn(1)',
  ]) {
    const r = runCode('console.log(7)\ntry {' + api + '} catch(e) {}')
    assert.equal(r.diagnostic?.kind, 'unsupported', api)
    assert.equal(r.diagnostic.line, 2)
    assert.deepEqual(r.output, ['7'])
    assert.doesNotMatch(r.diagnostic.hint, /先声明/)
  }
  assert.deepEqual(runCode('const Promise={resolve:x=>x};console.log(Promise.resolve(4))').output, [
    '4',
  ])
  assert.match(runCode('console.log(missing)').diagnostic.hint, /先声明/)
  assert.deepEqual(runCode('const q=[];q.push(2,3);q.unshift(1);console.log(q.shift(),q)').output, [
    '1 [2,3]',
  ])
})

const source = { code: 'let list = [2]\nlist.push(4)', sampleId: defaultSample.id }
const instant = '2026-12-09T05:00:00.000Z'
const record = { version: 1, ...source, updatedAt: instant }

function memoryStorage(raw, key = DRAFT_KEY) {
  const map = new Map(raw === undefined ? [] : [[key, raw]])
  return {
    getItem: (id) => map.get(id) ?? null,
    setItem: (id, value) => map.set(id, value),
    removeItem: (id) => map.delete(id),
  }
}

test('空存储和空白草稿可区分', () => {
  const storage = memoryStorage()
  assert.deepEqual(loadEditorSource(DRAFT_KEY, storage), { status: 'empty' })
  assert.equal(saveEditorSource(DRAFT_KEY, { ...source, code: '' }, storage), 'saved')
  assert.equal(loadEditorSource(DRAFT_KEY, storage).record.code, '')
})

test('沿用旧 UI 草稿，且保存的新草稿优先于旧版本', () => {
  const legacy = { code: '', sampleId: 'removed-sample' }
  const storage = memoryStorage(JSON.stringify(legacy), 'tuzhan.editor.draft.v1')
  const loaded = loadEditorSource(DRAFT_KEY, storage)
  assert.equal(loaded.status, 'ok')
  assert.equal(loaded.record.code, '')
  assert.equal(loaded.record.sampleId, defaultSample.id)
  assert.deepEqual(loadEditorSource(LAST_SUCCESS_KEY, storage), { status: 'empty' })
  assert.equal(saveEditorSource(DRAFT_KEY, source, storage), 'saved')
  assert.equal(loadEditorSource(DRAFT_KEY, storage).record.code, source.code)
})

test('草稿、时间和所选示例可以完整往返，最近成功独立保存', () => {
  const storage = memoryStorage()
  assert.equal(
    saveEditorSource(DRAFT_KEY, source, storage, () => new Date(instant)),
    'saved',
  )
  const example = { code: defaultSample.code, sampleId: defaultSample.id }
  assert.equal(
    saveEditorSource(LAST_SUCCESS_KEY, example, storage, () => new Date(instant)),
    'saved',
  )
  assert.deepEqual(loadEditorSource(DRAFT_KEY, storage), { status: 'ok', record })
  assert.equal(loadEditorSource(LAST_SUCCESS_KEY, storage).record.code, defaultSample.code)
})

for (const [name, raw, reason] of [
  ['JSON 损坏', '{invalid', 'json'],
  ['模型版本不匹配', JSON.stringify({ ...record, version: 2 }), 'version'],
  ['代码类型错误', JSON.stringify({ ...record, code: 57 }), 'shape'],
  ['示例已不存在', JSON.stringify({ ...record, sampleId: 'unknown-example' }), 'shape'],
  ['保存时间不合法', JSON.stringify({ ...record, updatedAt: 'no-date' }), 'shape'],
  [
    '保存的内容过大',
    JSON.stringify({ ...record, code: 'a'.repeat(MAX_SOURCE_LENGTH + 1) }),
    'too-large',
  ],
]) {
  test(name + '时清理损坏记录', () => {
    const storage = memoryStorage(raw)
    assert.deepEqual(loadEditorSource(DRAFT_KEY, storage), { status: 'invalid', reason })
    assert.equal(storage.getItem(DRAFT_KEY), null)
  })
}

test('上限内可保存，超过上限保留旧记录', () => {
  const storage = memoryStorage()
  const boundary = { ...source, code: '\u0000'.repeat(MAX_SOURCE_LENGTH) }
  assert.equal(saveEditorSource(DRAFT_KEY, boundary, storage), 'saved')
  assert.equal(
    saveEditorSource(DRAFT_KEY, { ...boundary, code: boundary.code + 'x' }, storage),
    'too-large',
  )
  assert.equal(loadEditorSource(DRAFT_KEY, storage).record.code, boundary.code)
})

test('禁用存储、读写异常和清理异常均不会抛出', () => {
  const fail = () => {
    throw new Error('Storage unavailable')
  }
  const writeFail = { ...memoryStorage(), setItem: fail }
  const readFail = { ...memoryStorage(), getItem: fail }
  const cleanupFail = { ...memoryStorage('{bad json'), removeItem: fail }
  assert.deepEqual(loadEditorSource(DRAFT_KEY, null), { status: 'unavailable' })
  assert.deepEqual(loadEditorSource(DRAFT_KEY, readFail), { status: 'unavailable' })
  assert.deepEqual(loadEditorSource(DRAFT_KEY, cleanupFail), { status: 'unavailable' })
  assert.equal(saveEditorSource(DRAFT_KEY, source, writeFail), 'unavailable')
  globalThis.window = Object.defineProperty({}, 'localStorage', { get: fail })
  try {
    assert.deepEqual(loadEditorSource(DRAFT_KEY), { status: 'unavailable' })
    assert.equal(saveEditorSource(DRAFT_KEY, source), 'unavailable')
  } finally {
    delete globalThis.window
  }
})

test('仅把逐字相同的示例当作原文', () => {
  for (const item of samples) assert.equal(isSampleSource(item.code), true)
  for (const code of ['', source.code, defaultSample.code + '\n'])
    assert.equal(isSampleSource(code), false)
})

test('所有内置示例仍能成功生成轨迹', () => {
  for (const sample of samples) {
    const result = runCode(sample.code)
    assert.equal(result.error, null, sample.id)
    assert.equal(result.truncated, false, sample.id)
    assert.ok(result.frames.length > 1, sample.id)
  }
})

test('自定义程序从第一条语句生成轨迹，输出按步保存', () => {
  const result = runCode(source.code + '\nconsole.log(list)')
  assert.equal(result.error, null)
  assert.deepEqual(result.frames[0].state.arr, [2])
  assert.deepEqual(result.frames[1].state.arr, [2, 4])
  assert.deepEqual(result.output, ['[2,4]'])
})

test('语法错误带 1 基行列和修改建议，包含文件末尾缺符号', () => {
  for (const [code, line, column] of [
    ['let list = [2]\nlet broken = )', 2, 14],
    ['let list = [\n', 2, 1],
  ]) {
    const result = runCode(code)
    assert.equal(result.diagnostic.kind, 'syntax')
    assert.equal(result.diagnostic.line, line)
    assert.equal(result.diagnostic.column, column)
    assert.match(result.diagnostic.hint, /括号/)
    assert.deepEqual(result.frames, [])
  }
})

test('运行错误定位到内层语句，保留中止前的数组和输出', () => {
  const result = runCode(
    'let list = [2]\nif (true) {\n  list.push(7)\n  console.log(list)\n  let first = later\n}\nlet later = 1',
  )
  assert.equal(result.diagnostic.kind, 'runtime')
  assert.equal(result.diagnostic.line, 5)
  assert.equal(result.diagnostic.column, null)
  assert.match(result.diagnostic.hint, /先声明并赋值/)
  assert.deepEqual(result.frames.at(-1).state.arr, [2, 7])
  assert.deepEqual(result.frames.at(-1).output, ['[2,7]'])
  assert.equal(result.frames.at(-1).line, 3)
})

test('手动 throw 的原文不被当成语法坐标', () => {
  const result = runCode('let value = 1\nthrow "(99:99)"')
  assert.equal(result.diagnostic.kind, 'runtime')
  assert.equal(result.diagnostic.line, 2)
  assert.match(result.error, /\(99:99\)/)
})

test('空值属性读写和未声明变量报错并保留真实执行轨迹', () => {
  for (const [statement, type, hint] of [
    ['console.log(null.x)', 'TypeError', /确认对象已赋值/],
    ['let obj; obj.x = 1', 'TypeError', /确认对象已赋值/],
    ['console.log(missingVariable)', 'ReferenceError', /先声明并赋值/],
    ['let fn = 42; fn()', 'TypeError', /确认要调用的值是函数/],
  ]) {
    const result = runCode(`let list = [2]\nlist.push(7)\n${statement}\nlist.push(9)`)
    assert.equal(result.diagnostic.kind, 'runtime')
    assert.equal(result.diagnostic.line, 3)
    assert.match(result.error, new RegExp(type))
    assert.match(result.diagnostic.hint, hint)
    assert.deepEqual(result.frames.at(-1).state.arr, [2, 7])
    assert.deepEqual(result.output, [])
  }
})

test('合法的 undefined、内置方法和可捕获的运行错误仍然正常', () => {
  const result = runCode(
    [
      'console.log(typeof missingVariable, ({}).missing, later)',
      'var later = 1',
      'console.log(Math.max(1, 2), Object.keys({ a: 1 }), typeof Infinity, typeof NaN)',
      'try { console.log(null.x) } catch (error) { console.log(error.name) }',
      'try { console.log(missingVariable) } catch (error) { console.log(error.name) }',
    ].join('\n'),
  )
  assert.equal(result.diagnostic, null)
  assert.deepEqual(result.output, [
    'undefined undefined undefined',
    '2 ["a"] number number',
    'TypeError',
    'ReferenceError',
  ])
  const tdz = runCode('console.log(typeof later)\nlet later = 1')
  assert.match(tdz.error, /ReferenceError.*before initialization/)
})

for (const code of [
  'while(true){}',
  'for(;;){}',
  'do {} while(true)',
  'try { while(true){} } catch (e) { console.log("caught") }',
]) {
  test(code + ' 统一按预算截断，先前帧仍可播放', () => {
    const result = runCode(code)
    assert.equal(result.truncated, true)
    assert.equal(result.error, null)
    assert.equal(result.frames.length, MAX_STEPS)
    assert.match(result.frames.at(-1).desc, /900 步/)
    assert.deepEqual(result.output, [])
  })
}

test('真实完成的 550 次轻量循环不会在第 500 次静默结束', () => {
  const result = runCode('let i = 0\nwhile (i++ < 550) {}\nconsole.log(i)')
  assert.equal(result.truncated, false)
  assert.deepEqual(result.output, ['551'])
})

test('非默认预算在结尾帧使用调用方的上限', () => {
  const result = runCode('while(true){}', { maxSteps: 20 })
  assert.equal(result.truncated, true)
  assert.equal(result.frames.length, 20)
  assert.match(result.frames.at(-1).desc, /20 步/)
})

test('截断帧只显示预算内已生成快照的状态和输出', () => {
  const result = runCode('let n = 1\nn = 2\nconsole.log(n)', { maxSteps: 3 })
  assert.equal(result.truncated, true)
  assert.deepEqual(result.output, [])
  assert.deepEqual(result.frames.at(-1).vars, result.frames.at(-2).vars)
})

test('const 绑定拒绝赋值和递增，保留之前的有效帧和错误位置', () => {
  for (const operation of ['n = 2', 'n += 2', 'n++', '++n']) {
    const result = runCode(`const n = 1\nlet values = [n]\n${operation}\nvalues.push(2)`)
    assert.match(result.error, /TypeError/, operation)
    assert.equal(result.diagnostic.line, 3)
    assert.match(result.diagnostic.hint, /const/)
    assert.deepEqual(result.frames.at(-1).state.arr, [1])
  }
})

test('内部可变绑定可遮蔽外层 const，const 对象属性仍可更新', () => {
  const result = runCode(
    [
      'const i = 7',
      'const arr = [1, 2]',
      'if (true) { let i = 0; arr[i++] = 5; }',
      'function set(i) { i++; arr[1] = i; }',
      'set(8)',
      'for (let i = 0; i < 1; i++) { arr[0]++; }',
      'for (const value of arr) { arr[1] = value; }',
      'console.log(arr, i)',
    ].join('\n'),
  )
  assert.equal(result.error, null)
  assert.deepEqual(result.output, ['[6,6] 7'])
  for (const code of [
    'const i = 0\nfunction bad() { i++; }\nbad()',
    'const i = 0\nconst bad = () => { i++; }\nconst result = bad()',
    'for (const i of [0]) { i++; }',
    'const [i] = [0]\ni++',
    'const i = 5\nfor (let i = 0; i < 1; i++) {}\ni++',
  ]) {
    assert.match(runCode(code).error, /TypeError/, code)
  }
})

test('写入复用带副作用的对象与下标，沿用 JavaScript 左到右的求值顺序', () => {
  const result = runCode(
    [
      'const arr = [10, 20, 30]',
      'let i = 0',
      'arr[i++] += i + 4',
      'const old = arr[i++]++',
      'arr[i++] = i',
      'console.log(arr, i, old)',
    ].join('\n'),
  )
  assert.equal(result.error, null)
  assert.deepEqual(result.output, ['[15,21,3] 3 20'])
  assert.ok(result.frames.some((frame) => frame.state.arr?.join(',') === '15,20,30'))
  const nested = runCode(
    [
      'const holder = { data: [[1, 2], [3, 4]] }',
      'let i = 0',
      'holder.data[i++][0] *= 5',
      'console.log(holder.data, i)',
    ].join('\n'),
  )
  assert.equal(nested.error, null)
  assert.deepEqual(nested.output, ['[[5,2],[3,4]] 1'])
})

test('for...of 按轮写入数组元素并执行循环体，带副作用的目标只求值一次', () => {
  const statement = 'for (data[i++] of [4, 8, 12]) { runs++; }'
  const input = ['const data = [0, 0, 0]', 'let i = 0', 'let runs = 0']
  const plain = runCode([...input, statement, 'console.log(data, i, runs)'].join('\n'))
  assert.equal(plain.error, null)
  assert.deepEqual(plain.output, ['[4,8,12] 3 3'])
  for (const array of ['4,0,0', '4,8,0', '4,8,12']) {
    assert.ok(
      plain.frames.some((frame) => frame.state.arr?.join(',') === array),
      array,
    )
  }
  const callback = runCode(
    [...input, `[0].forEach(() => { ${statement} });`, 'console.log(data, i, runs)'].join(';\n'),
  )
  assert.equal(callback.error, null)
  assert.deepEqual(callback.output, plain.output)
  const keys = runCode('const out = [""]\nfor (out[0] in {a: 1, b: 2}) {}\nconsole.log(out)')
  assert.equal(keys.error, null)
  assert.deepEqual(keys.output, ['["b"]'])
})

test('逐帧函数和回调使用声明处绑定，调用处同名 const 保持原值', () => {
  const result = runCode(
    [
      'let x = 0;',
      'const arr = [0];',
      'function set(value = x + 1) { arr[0] = x = value; return x; }',
      '{ const x = 99; const first = set(); console.log(first, x); set(); }',
      'const third = [0].map(() => set());',
      'console.log(arr, x, third);',
    ].join('\n'),
  )
  assert.equal(result.error, null)
  assert.deepEqual(result.output, ['1 99', '[3] 3 [3]'])
  const closures = runCode(
    [
      'const callbacks = [];',
      'for (let i = 0; i < 3; i++) callbacks.push(() => i);',
      'function counter(start) { let n = start; return () => ++n; }',
      'const next = counter(4);',
      'console.log(callbacks.map(f => f()), next(), next());',
    ].join('\n'),
  )
  assert.equal(closures.error, null)
  assert.deepEqual(closures.output, ['[0,1,2] 5 6'])
})

test('catch 参数可修改且不泄漏，逐帧、回调和回调内循环均尊重外层常量', () => {
  const result = runCode(
    [
      'const err = 1;',
      'let clean = 0;',
      'try { throw 2; } catch (err) { err++; console.log(err); }',
      'const value = [0].map(() => {',
      '  try { throw 2; } catch (err) { err++; return err; } finally { clean++; }',
      '});',
      'const perLoop = [0].map(() => { for (let err = 0; err < 1; err++) {} return err; });',
      'console.log(value, err, clean, perLoop);',
    ].join('\n'),
  )
  assert.equal(result.error, null)
  assert.deepEqual(result.output, ['3', '[3] 1 1 [1]'])
})

test('const 的数组、对象与嵌套解构写入会报错，合法解构仍会执行', () => {
  for (const statement of ['[n] = [2]', '({ n } = { n: 2 })', '({ a: [n] } = { a: [2] })']) {
    for (const [assignment, line] of [
      [statement, 3],
      ['[0].map(() => {\n' + statement + ';\n});', 4],
    ]) {
      const result = runCode('const n = 1;\nconst arr = [n];\n' + assignment + ';\nconsole.log(n);')
      assert.match(result.error, /TypeError.*constant/, statement)
      assert.equal(result.diagnostic.line, line)
      assert.deepEqual(result.frames.at(-1).state.arr, [1])
      assert.deepEqual(result.output, [])
    }
  }
  const legal = runCode(
    [
      'let a = 0, b = 0, rest = [];',
      'const arr = [1, 2];',
      '[arr[1], a] = arr;',
      '({ b = 3 } = {});',
      '[, ...rest] = [4, 5, 6];',
      'console.log(arr, a, b, rest);',
    ].join('\n'),
  )
  assert.equal(legal.error, null)
  assert.deepEqual(legal.output, ['[1,1] 1 3 [5,6]'])
})

test('catch 保留显式抛出的 undefined，逐帧和回调使用同一语义', () => {
  const source = [
    'const arr = [0, 0, 0];',
    'try { throw undefined; } catch (e) { arr[0] = e === undefined ? 1 : 2; }',
    '[0].forEach(() => {',
    '  try { throw undefined; } catch (e) { arr[1] = e === undefined ? 1 : 2; }',
    '});',
    'try { throw null; } catch (e) { arr[2] = e === null ? 1 : 2; }',
    'console.log(arr);',
  ].join('\n')
  const result = runCode(source)
  assert.equal(result.error, null)
  assert.deepEqual(result.output, ['[1,1,1]'])
  assert.ok(result.frames.some(({ line, state }) => line === 1 && state.arr?.join(',') === '1,0,0'))
})

test('普通函数在声明行之前可调用，仍逐帧进入函数体', () => {
  const code = [
    'const arr = [0];',
    'set();',
    'function set() {',
    '  arr[0] = 5;',
    '}',
    'console.log(arr);',
  ].join('\n')
  const result = runCode(code)
  assert.equal(result.error, null)
  assert.deepEqual(result.output, ['[5]'])
  const call = result.frames.findIndex(({ line }) => line === 1)
  const write = result.frames.findIndex(({ line, state }) => line === 3 && state.arr?.[0] === 5)
  const declaration = result.frames.findIndex(({ line }) => line === 2)
  assert.ok(call >= 0 && call < write && write < declaration)
})

test('函数提升适用于每次函数调用、回调和块，遵守遮蔽和初始化边界', () => {
  const result = runCode(
    [
      '"use strict";',
      'const arr = [];',
      'function outer(value) {',
      '  arr.push(inner());',
      '  function inner() { return value + 1; }',
      '}',
      'outer(1);',
      'outer(2);',
      'const mapped = [3].map(value => {',
      '  return inner();',
      '  function inner() { return value + 1; }',
      '});',
      'arr.push(mapped[0]);',
      '{ arr.push(inner()); function inner() { return 5; } }',
      'console.log(arr, typeof inner);',
    ].join('\n'),
  )
  assert.equal(result.error, null)
  assert.deepEqual(result.output, ['[2,3,4,5] undefined'])

  const earlyExpression = runCode('f();\nconst f = () => 1;')
  assert.match(earlyExpression.error, /ReferenceError.*before initialization/)
  assert.equal(earlyExpression.diagnostic.line, 1)

  const realMissing = runCode('missing();')
  assert.match(realMissing.error, /ReferenceError.*missing is not defined/)
})

test('遇到声明语句时不会重绑已提升或后来被修改的函数', () => {
  const result = runCode(
    [
      'const arr = [];',
      'var f;',
      'const first = f;',
      'arr.push(f());',
      'function f() { return 1; }',
      'arr.push(first === f ? 1 : 0);',
      'f = () => 3;',
      'function f() { return 2; }',
      'arr.push(f());',
      'console.log(arr);',
    ].join('\n'),
  )
  assert.equal(result.error, null)
  assert.deepEqual(result.output, ['[2,1,3]'])
})

test('非严格块在进入时可以调用，执行声明后才更新外层绑定', () => {
  const source = [
    'const read = () => f;',
    'const arr = [];',
    'console.log(f);',
    'if (true) {',
    '  arr.push(f());',
    '  console.log(read());',
    '  function f() { return 7; }',
    '}',
    'const published = read();',
    'console.log(arr, published());',
  ].join('\n')
  const result = runCode(source)
  assert.equal(result.error, null)
  assert.deepEqual(result.output, ['undefined', 'undefined', '[7] 7'])
  const publication = result.frames.find((frame) => frame.line === 6)
  assert.match(publication?.desc, /写入外层绑定/)
})

test('未执行的声明保持外层 undefined，已跳过的声明不覆盖现有值', () => {
  const cases = [
    ['if (false) { function f() { return 7; } } console.log(f);', ['undefined']],
    ['try { throw 1; function f() { return 7; } } catch (err) {} console.log(f);', ['undefined']],
    ['var f = 3; if (false) { function f() { return 7; } } console.log(f);', ['3']],
    [
      'switch (1) { case 1: console.log(f()); break; case 2: function f() { return 7; } } console.log(f);',
      ['7', 'undefined'],
    ],
    [
      'if (true) function f() { return 7; } else function g() { return 8; } console.log(f(), g);',
      ['7 undefined'],
    ],
  ]
  for (const [source, expected] of cases) {
    const result = runCode(source)
    assert.equal(result.error, null, source)
    assert.deepEqual(result.output, expected, source)
  }
})

test('非严格块的外层绑定留在所属函数，参数与词法绑定不会被覆盖', () => {
  const cases = [
    [
      'const a = [0].map(() => { if (true) { function f() { return 7; } } return f(); }); console.log(a, typeof f);',
      ['[7] undefined'],
    ],
    [
      'function g() { let n = 3; var f = 1; { function f() { return n + 4; } } return f(); } const v = g(); console.log(v, typeof f);',
      ['7 undefined'],
    ],
    ['function g(f) { { function f() { return 7; } } return f; } console.log(g(5));', ['5']],
    ['const f = 3; { function f() { return 7; } console.log(f()); } console.log(f);', ['7', '3']],
    [
      '{ let f = 3; { function f() { return 7; } } console.log(f); } console.log(typeof f);',
      ['3', 'undefined'],
    ],
    [
      'for (let f of [3]) { { function f() { return 7; } } console.log(f); } console.log(typeof f);',
      ['3', 'undefined'],
    ],
    [
      'try { throw 3; } catch (f) { { function f() { return 7; } } console.log(f); } console.log(f());',
      ['3', '7'],
    ],
    [
      'try { throw {f: 3}; } catch ({f}) { { function f() { return 7; } } console.log(f); } console.log(typeof f);',
      ['3', 'undefined'],
    ],
    ['{ f = () => 9; function f() { return 7; } } console.log(f());', ['9']],
  ]
  for (const [source, expected] of cases) {
    const result = runCode(source)
    assert.equal(result.error, null, source)
    assert.deepEqual(result.output, expected, source)
  }
})

test('严格脚本、带指令的函数和继承严格模式的回调均保留块级作用域', () => {
  const cases = [
    [
      '"use strict"; { console.log(f()); function f() { return 7; } } console.log(typeof f);',
      ['7', 'undefined'],
    ],
    [
      'function g() { "use strict"; { function f() { return 7; } } return typeof f; } console.log(g());',
      ['undefined'],
    ],
    [
      '"use strict"; const a = [0].map(() => { { function f() { return 7; } } return typeof f; }); console.log(a);',
      ['["undefined"]'],
    ],
    [
      'class Demo { run() { { function f() { return 7; } } return typeof f; } } const d = new Demo(); console.log(d.run());',
      ['undefined'],
    ],
  ]
  for (const [source, expected] of cases) {
    const result = runCode(source)
    assert.equal(result.error, null, source)
    assert.deepEqual(result.output, expected, source)
  }
  const outside = runCode('"use strict";\n{ function f() { return 7; } }\nf();')
  assert.match(outside.error, /ReferenceError.*f is not defined/)
  assert.equal(outside.diagnostic.line, 3)
})

test('链表按对象身份连线，别名、相同值、删除和回退不串帧', () => {
  const r = runCode(
    'let head={val:2,next:{data:2,next:null}}\nlet p=head\nlet t={value:2,next:p.next}\np.next=t\np=p.next\nt.next=null',
  )
  assert.equal(r.error, null)
  const frames = r.frames.map((f) => f.linked)
  assert.deepEqual(
    frames[1].state.nodes.map((n) => n.id),
    [1, 2],
  )
  assert.equal(frames[1].state.pointers[0].label, 'head / p')
  assert.equal(frames[2].state.nodes.find((n) => n.id === 1).next, 2)
  assert.deepEqual(
    frames[3].state.nodes.map((n) => [n.id, n.next]),
    [
      [1, 3],
      [3, 2],
      [2, null],
    ],
  )
  assert.deepEqual(
    frames[3].change.links.map((l) => [l.id, l.from, l.to]),
    [[1, 2, 3]],
  )
  assert.equal(frames[4].state.pointers.find((p) => p.label.includes('p')).id, 3)
  assert.equal(frames[5].state.nodes.find((n) => n.removed).id, 2)
  assert.equal(frames.at(-1).state.nodes.length, 2)
  assert.deepEqual(
    frames[0].state.nodes.map((n) => n.next),
    [2, null],
  )
})
test('链表样例、循环、异常后继和截断均显式表达', () => {
  const sample = runCode(samples.find((s) => s.id === 'linked-insert').code)
  assert.deepEqual(sample.output, ['10', '20', '30'])
  assert.deepEqual(
    sample.frames[3].linked.state.nodes.map((n) => n.val),
    ['10', '20', '30'],
  )
  const cycle = runCode('let a={val:1,next:null};a.next=a;console.log(a);a.next=null;')
  assert.equal(cycle.error, null)
  assert.match(cycle.output[0], /循环引用/)
  assert.equal(cycle.frames[1].linked.state.nodes[0].next, 1)
  assert.match(cycle.frames[1].objects[0].text, /回到第 1 个节点/)
  assert.equal(cycle.frames.at(-1).linked.state.nodes[0].next, null)
  const invalid = runCode('let h={val:1,next:undefined};h.next=3;h.next=null')
  assert.equal(invalid.frames[0].linked.undefinedNext, true)
  assert.equal(invalid.frames[1].linked.invalid, true)
  assert.match(invalid.frames[2].linked.change.text, /非节点 → null/)
  const long = runCode('let h=null;for(let i=0;i<14;i++){h={data:i,next:h}}')
  const list = long.frames.at(-1).linked
  assert.equal(list.truncated, true)
  assert.equal(list.state.nodes.filter((n) => !n.removed).length, 12)
  assert.equal(list.state.nodes.find((n) => n.val === '2').end, '…')
  assert.equal(runCode('let config={next:null}').frames[0].linked, null)
})

test('清空后的末帧保持空链表，普通 null 和已离开作用域的变量不参与', () => {
  const r = runCode('let other=null; let head={val:1,next:null}; head=null;console.log(head)')
  assert.equal(r.error, null)
  assert.equal(r.frames[0].linked, null)
  for (const frame of r.frames.slice(-3)) {
    assert.deepEqual(frame.linked.state.nodes, [])
    assert.deepEqual(frame.linked.state.emptyPointers, ['head'])
  }
  const scoped = runCode('function f(){let p={val:1,next:null};p=null;} f();let other=null;')
  assert.equal(scoped.frames.at(-1).linked, null)
})

console.log(`\n${passed} cases passed`)
