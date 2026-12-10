import assert from 'node:assert/strict'
import {
  DRAFT_KEY, LAST_SUCCESS_KEY, MAX_SOURCE_LENGTH, isSampleSource, loadEditorSource, saveEditorSource,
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
  assert.equal(saveEditorSource(DRAFT_KEY, source, storage, () => new Date(instant)), 'saved')
  const example = { code: defaultSample.code, sampleId: defaultSample.id }
  assert.equal(saveEditorSource(LAST_SUCCESS_KEY, example, storage, () => new Date(instant)), 'saved')
  assert.deepEqual(loadEditorSource(DRAFT_KEY, storage), { status: 'ok', record })
  assert.equal(loadEditorSource(LAST_SUCCESS_KEY, storage).record.code, defaultSample.code)
})

for (const [name, raw, reason] of [
  ['JSON 损坏', '{invalid', 'json'],
  ['模型版本不匹配', JSON.stringify({ ...record, version: 2 }), 'version'],
  ['代码类型错误', JSON.stringify({ ...record, code: 57 }), 'shape'],
  ['示例已不存在', JSON.stringify({ ...record, sampleId: 'unknown-example' }), 'shape'],
  ['保存时间不合法', JSON.stringify({ ...record, updatedAt: 'no-date' }), 'shape'],
  ['保存的内容过大', JSON.stringify({ ...record, code: 'a'.repeat(MAX_SOURCE_LENGTH + 1) }), 'too-large'],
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
  assert.equal(saveEditorSource(DRAFT_KEY, { ...boundary, code: boundary.code + 'x' }, storage), 'too-large')
  assert.equal(loadEditorSource(DRAFT_KEY, storage).record.code, boundary.code)
})

test('禁用存储、读写异常和清理异常均不会抛出', () => {
  const fail = () => { throw new Error('Storage unavailable') }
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
  for (const code of ['', source.code, defaultSample.code + '\n']) assert.equal(isSampleSource(code), false)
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
  const result = runCode('let list = [2]\nif (true) {\n  list.push(7)\n  console.log(list)\n  let first = later\n}\nlet later = 1')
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

test('null.x 和未声明变量读取记录解释器现有行为', () => {
  const readNull = runCode('console.log(null.x)')
  const readMissing = runCode('console.log(missingVariable)')
  for (const result of [readNull, readMissing]) {
    assert.equal(result.diagnostic, null)
    assert.deepEqual(result.output, ['undefined'])
  }
})

for (const code of ['while(true){}', 'for(;;){}', 'do {} while(true)', 'try { while(true){} } catch (e) { console.log("caught") }']) {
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

console.log(`\n${passed} cases passed`)
