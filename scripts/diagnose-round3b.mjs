import { createServer } from 'vite'
const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
})
const { buildSteps } = await vite.ssrLoadModule('/src/data/algo/index.js')
const f = (slug, vals) => buildSteps(slug, vals).frames

function dump(title, frames, lineKey = 'line') {
  console.log('\n===== ' + title + ' (' + frames.length + ' 帧) =====')
  frames.forEach((x, i) => {
    const vars = (x.vars || []).map((v) => `${v.k}=${v.v}`).join(' ')
    console.log(
      `[${i + 1}] L${x[lineKey]} | ${x.desc.replace(/\n/g, ' / ').slice(0, 150)} | ${vars}`,
    )
  })
}

// 1/2: 18 输入指针 + 归约变量
dump('18 表达式 3+5*2-4', f('stack-expression', []))
// 3: 02 无头封口
dump('02 无头链表 1,999,2', f('link-no-head', [1, 999, 2]))
// 4: 52 后移距离
dump('52 折半插入 4,3,2,1', f('binary-insert-sort', [4, 3, 2, 1]))
// 5: 53 整组提示
dump('53 希尔排序 49,38,65,97,76,13,27,49', f('shell-sort', [49, 38, 65, 97, 76, 13, 27, 49]))
// 6: 55 末帧指针
dump('55 首元素快排 2,2', f('quick-sort', [2, 2]))
await vite.close()
