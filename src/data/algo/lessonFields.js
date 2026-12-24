import { splitIntegerInput } from '../../algorithms/integer-input.ts'

// 顺序与表单一致的字符串快照可直接随课程位置恢复。只有校验通过才生成执行帧。
export function fields(inputs, parse, generate) {
  const def = inputs.map((f) => f.initial)
  return {
    def,
    form: { inputs, parse },
    build(draft = def) {
      if (
        !Array.isArray(draft) ||
        draft.length !== inputs.length ||
        draft.some((v) => typeof v !== 'string')
      )
        throw new RangeError('课程输入格式无效')
      const result = parse(draft)
      if (result.error) throw new RangeError(result.error)
      return generate(...result.args)
    },
  }
}

export function hashFields(initial, examples, generate) {
  const result = fields(
    [{ label: '键序列', initial, hint: '1–12 个整数，−99 至 99' }],
    ([source]) => {
      const tokens = splitIntegerInput(source)
      if (!tokens?.length || tokens.length > 12)
        return { index: 0, error: '请输入 1–12 个整数，逗号或空格分隔，不能有空项。' }
      const bad = tokens.findIndex((s) => !/^[-+]?\d+$/.test(s) || Math.abs(Number(s)) > 99)
      if (bad >= 0) return { index: 0, error: '第 ' + (bad + 1) + ' 项需要 −99 至 99 的整数。' }
      return { args: [tokens.map(Number)] }
    },
    generate,
  )
  result.form.examples = examples
  return result
}

export function searchFields(arr, key, ordered, generate) {
  return fields(
    [
      {
        label: ordered ? '升序数组' : '查找数组',
        initial: arr.join(','),
        hint: '1–10 个整数，−999 至 999，逗号或空格分隔',
      },
      { label: '目标值', initial: String(key), hint: '−999 至 999', short: true },
    ],
    ([source, target]) => {
      const tokens = splitIntegerInput(source)
      if (!tokens || !tokens.length || tokens.length > 10)
        return { index: 0, error: '请输入 1–10 个整数，分隔符之间不能留空。' }
      const valid = (s) => /^[+-]?\d+$/.test(s) && Math.abs(Number(s)) <= 999
      const bad = tokens.findIndex((t) => !valid(t))
      if (bad >= 0) return { index: 0, error: '第 ' + (bad + 1) + ' 项需要是 −999 至 999 的整数。' }
      const values = tokens.map(Number)
      const at = values.findIndex((v, i) => i > 0 && values[i - 1] > v)
      if (ordered && at >= 0)
        return {
          index: 0,
          error:
            '需要非降序。第 ' +
            at +
            ' 项 ' +
            values[at - 1] +
            ' 大于第 ' +
            (at + 1) +
            ' 项 ' +
            values[at] +
            '，请调整顺序。',
        }
      if (!valid(target.trim())) return { index: 1, error: '目标值需要是 −999 至 999 的整数。' }
      return { args: [values, Number(target)] }
    },
    generate,
  )
}

export function stringFields(generate) {
  return fields(
    [
      { label: '主串', initial: 'ABABABCABAB', hint: '1–12 位字母或数字' },
      { label: '模式串', initial: 'ABABC', hint: '1–8 位字母或数字' },
    ],
    ([text, pattern]) => {
      if (!/^[A-Za-z0-9]{1,12}$/.test(text))
        return { index: 0, error: '主串限 1–12 位英文字母或数字，区分大小写。' }
      if (!/^[A-Za-z0-9]{1,8}$/.test(pattern))
        return { index: 1, error: '模式串限 1–8 位英文字母或数字，区分大小写。' }
      return { args: [text, pattern] }
    },
    generate,
  )
}

export function bracketFields(generate) {
  return fields(
    [{ label: '括号串', initial: '{[()]}()', hint: '1–8 个括号 () [] {}' }],
    ([text]) => {
      if (!text.length || text.length > 8 || [...text].some((c) => !'()[]{}'.includes(c)))
        return { index: 0, error: '请输入 1–8 个英文括号 ()、[] 或 {}，可以不配对。' }
      return { args: [text] }
    },
    generate,
  )
}
