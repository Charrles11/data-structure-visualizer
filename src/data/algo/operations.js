import { withIntegerInput } from './_util'

// 纯数字沿用原来的教学脚本。自定义序列使用可直接保存、回显的中文指令。
const actions = {
  stack: ['入栈', '出栈'],
  queue: ['入队', '出队'],
  circular: ['入队', '出队'],
  deque: ['队头入队', '队尾入队', '队头出队', '队尾出队'],
}
export const maxOperations = 32
export const inserts = (label) => label.endsWith('入栈') || label.endsWith('入队')

// 一个操作可能分多帧，回看时定位到这个操作的第一条实际语句。
export function* markOperations(ops, recorder) {
  for (const [index, op] of ops.entries()) {
    const first = recorder.frames.length
    yield op
    for (let i = first; i < recorder.frames.length; i++) {
      recorder.frames[i].operation = {
        index,
        label: op.token,
        first,
        last: recorder.frames.length - 1,
      }
    }
  }
}

function example(kind, values) {
  const [push, pop] = actions[kind]
  if (kind === 'deque') return [...values.map((v) => '队尾入队 ' + v), '队头入队 5', '队头入队 1']
  const steps = values.map((v) => push + ' ' + v)
  if (kind === 'circular') {
    if (values.length >= 3) steps.splice(3, 0, pop)
  } else steps.push(pop)
  return steps
}

export function sequenceInput(generate, maxItems, kind, linked = false) {
  const labels = actions[kind]
  const limit = linked ? maxItems : null
  const sample = (values) => example(kind, values)
  function validate(tokens) {
    if (!tokens.length || tokens.length > maxOperations)
      return '请设置 1–' + maxOperations + ' 次操作。'
    let count = 0
    for (const [i, token] of tokens.entries()) {
      const [name, value, ...rest] = String(token).split(' ')
      if (!labels.includes(name) || rest.length || (!inserts(name) && value !== undefined))
        return '第 ' + (i + 1) + ' 次操作无效。'
      if (inserts(name)) {
        if (
          !/^[+-]?\d+$/.test(value ?? '') ||
          Number(value) < -2147483648 ||
          Number(value) > 2147483647
        )
          return '第 ' + (i + 1) + ' 次操作需要 −2147483648 至 2147483647 的整数。'
        count++
        if (limit && count > limit)
          return (
            '第 ' +
            (i + 1) +
            ' 次操作超出画布展示上限（同时 ' +
            limit +
            ' 个节点），请先' +
            labels[1] +
            '。'
          )
      } else count = Math.max(0, count - 1)
    }
  }
  function run(tokens, custom) {
    const error = validate(tokens)
    if (error) throw new RangeError(error)
    const ops = tokens.map((token) => {
      const [name, v] = token.split(' ')
      return { token, name, value: v === undefined ? undefined : Number(v) }
    })
    return generate(ops, custom)
  }
  const legacy = withIntegerInput((values) => run(sample(values), false), maxItems)
  return {
    operations: { labels, limit, sample, validate, kind },
    parseInput: legacy.parseInput,
    build(values) {
      return Array.isArray(values) && typeof values[0] === 'string'
        ? run(values, true)
        : legacy.build(values)
    },
  }
}
