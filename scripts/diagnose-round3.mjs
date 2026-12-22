/** 第三批教学修复：复现 7 门课的失败样例。 */
import { createServer } from 'vite'

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
})
const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')

function show(key, values, label) {
  const { frames } = buildSteps(key, values)
  console.log(`\n===== ${key} ${label} (${values}) frames=${frames.length} =====`)
  frames.forEach((f, i) => {
    const note = (f.state && f.state.note) || ''
    const vars = (f.vars || []).map((v) => `${v.k}=${v.v}`).join(' ')
    console.log(`[${i}] L${f.line + 1}: ${f.desc} | note:${note} | ${vars}`)
    if (f.state && f.state.nodes)
      console.log(
        `     nodes=${f.state.nodes.map((n) => `${n.id}:${n.val}${n.head ? 'H' : ''}${n.next != null ? '>' + n.next : '>null'}`).join(' ')}`,
      )
    if (f.state && f.state.arr)
      console.log(
        `     arr=${f.state.arr.join(',')} sorted=${JSON.stringify(f.state.sorted || [])} markers=${JSON.stringify(f.state.markers || [])}`,
      )
  })
}

// 02 / 04 尾插：输入 999 应该作为普通值被保留，而不是提前结束
show('link-no-head', [1, 999, 2], '无头尾插 1,999,2')
show('link-head-node', [1, 999, 2], '有头尾插 1,999,2')

// 17 括号：首字符应为序号 1、代码下标 i=0
show('stack-bracket', [], '括号匹配默认串')

// 18 表达式：读入 + 应压栈，结果 9
show('stack-expression', [], '表达式 3+5*2-4')

// 52 折半插入：有序 1,2,3,4 的比较次数结论
show('binary-insert-sort', [1, 2, 3, 4], '折半插入有序')

// 53 希尔：默认序列第 12 帧附近
show('shell-sort', [49, 38, 65, 97, 76, 13, 27, 49], '希尔默认')

// 55 首元素快排：2,2 等值
show('quick-sort', [2, 2], '快排等值 2,2')

await vite.close()
