import { openData } from './open-data.js'
import { expect, test } from '@playwright/test'

function lesson(page, mobile) {
  const controls = page.getByRole('group', { name: '播放控制' })
  const tab = async (name) => {
    if (mobile) await page.getByRole('button', { name, exact: true }).tap()
  }
  const step = async (name = '下一步') => {
    const button = controls.getByRole('button', { name, exact: true })
    if (mobile) await button.tap()
    else await button.click()
  }
  const code = async (statement) => {
    const active = page.locator('.cp__line.is-on')
    await expect(active).toContainText(statement)
    await expect
      .poll(() =>
        active.evaluate((line) => {
          const panel = line.closest('.cp__body')
          const top = panel.getBoundingClientRect().top
          const rect = line.getBoundingClientRect()
          return rect.top >= top && rect.bottom <= top + panel.clientHeight
        }),
      )
      .toBe(true)
  }
  return { step, tab, code }
}

test('KMP keeps the matching statement in view and realigns on fallback', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/string/string-kmp')
  const { step, tab, code } = lesson(page, isMobile)
  await step()
  await step()
  await tab('代码')
  await code('i++; j++;')
  await page.locator('.cp__body').evaluate((panel) => {
    panel.scrollTop = 0
  })
  await step()
  await code('i++; j++;')
  await page.getByLabel('选择代码语言').selectOption('cpp')
  await code('i++; j++;')
  await step()
  await step()
  await tab('画布')
  const matched = page.locator('rect[y="280"].is-ok')
  await expect(matched).toHaveCount(4)
  await step()
  await expect(page.locator('.cv__fail')).toContainText("S[4] = 'A' ≠ T[4] = 'C'")
  await expect(matched).toHaveCount(2)
  await expect(page.locator('rect[y="0"].is-on + text')).toHaveText('2')
  const x = (y) => page.locator(`rect[y="${y}"].is-on`).getAttribute('x')
  expect(await x(280)).toBe(await x(170))
  await tab('代码')
  await code('else j = next[j];')
  for (let i = 0; i < 3; i++) {
    await step()
    await code('i++; j++;')
  }
  await step()
  await code('return i - m;')
  await tab('画布')
  await expect(matched).toHaveCount(5)
  await expect(page.locator('.wb__desc')).toContainText('起点 2。共比较 8 次')
})

test('binary search excludes the midpoint and preserves success through replay', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/search/binary-search')
  const { step, tab, code } = lesson(page, isMobile)
  for (const [size, total, line] of [
    [5, 5, 'low = mid + 1;'],
    [3, 8, 'high = mid - 1;'],
  ]) {
    await step()
    await step()
    await expect(page.locator('.wb__desc')).toContainText(`排除 ${size} 个元素`)
    await expect(page.locator('.cv .is-excluded')).toHaveCount(total)
    await expect(page.locator('.cv__cell.is-on')).toHaveCount(0)
    await tab('代码')
    await code(line)
    await tab('画布')
  }
  await step()
  await step()
  await tab('代码')
  await code('return mid;')
  await step()
  await code('return mid;')
  await tab('画布')
  await expect(page.locator('.wb__desc')).toContainText('返回下标 5')
  await expect(page.locator('.cv__cell.is-on + .cv__val')).toHaveText('41')
  await step('上一步')
  await expect(page.locator('.wb__desc')).toContainText('命中下标 5')
})

test('row and column storage keep the same element at the computed address', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/array/array-store')
  const { step, tab, code } = lesson(page, isMobile)
  await step()
  for (const [value, address, formula] of [
    ['6', 1024, 'i * n + j'],
    ['11', 1044, 'i * n + j'],
    ['6', 1028, 'j * m + i'],
  ]) {
    await step()
    await expect(page.locator('.cv__val.is-on')).toHaveText([value, value])
    await expect(page.locator('.wb__desc')).toContainText(String(address))
    await tab('代码')
    await code('return base + (' + formula + ') * L;')
    await tab('画布')
  }
})

test('stack Pop retains the old slot outside the live stack and steps back cleanly', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/stack/stack-array')
  const { step, tab, code } = lesson(page, isMobile)
  await step()
  await step()
  await tab('代码')
  await code('S.data[++S.top] = x;')
  await step()
  await code('S.data[++S.top] = x;')
  await step()
  await step()
  await code('if (S.top == -1)')
  await step()
  await code('x = S.data[S.top--];')
  await step()
  await code('return true;')
  await tab('画布')
  await expect(page.locator('.wb__desc')).toContainText('x = 40，top = 2')
  await expect(page.locator('.is-excluded .cv__val')).toHaveText('40')
  const top = page.locator('.cv__cell.is-on + .cv__val')
  await expect(top).toHaveText('30')
  await step('上一步')
  await expect(top).toHaveText('30')
  await step('上一步')
  await expect(top).toHaveText('40')
  await expect(page.locator('.is-excluded')).toHaveCount(0)
})

for (const [slug, values] of [
  ['link-double-no-head', ['30', '20', '25', '10']],
  ['link-double-head', ['Ø', '30', '25', '20', '10']],
]) {
  test(slug + ' 双链表改线、语言切换、回退和尾插', async ({ page, isMobile }) => {
    await page.goto('/algorithms/list/' + slug)
    const { step, tab, code } = lesson(page, isMobile)
    const language = page.getByLabel('选择代码语言')
    const assignment = 's->next = p->next;'
    await step()
    await tab('代码')
    await code(assignment)
    await language.selectOption('cpp')
    await code(assignment)
    await step()
    await code(assignment)
    await tab('画布')
    await expect(page.locator('.cv__link.is-hot:not(.is-prior)')).toHaveCount(1)
    await step('上一步')
    await expect(page.locator('.cv__link.is-hot')).toHaveCount(0)
    await step()
    await tab('代码')
    await language.selectOption('c')
    for (const statement of ['p->next->prior = s;', 's->prior = p;', 'p->next = s;']) {
      await step()
      await code(statement)
    }
    await tab('画布')
    await expect(page.locator('[data-node-id] .cv__val')).toHaveText(values)
    await expect(page.locator('.cv__link.is-prior')).toHaveCount(values.length - 1)
    await expect(page.locator('.cv__link:not(.is-prior)')).toHaveCount(values.length - 1)

    await openData(page)
    await page.getByLabel('输入演示数据').fill('7')
    await page.getByRole('button', { name: '创建', exact: true }).click()
    await step()
    await step()
    await expect(page.locator('.wb__desc')).toContainText('跳过')
    await tab('代码')
    await code(assignment)
    await step()
    await code('s->prior = p;')
    await step()
    await code('p->next = s;')
    await tab('画布')
    await expect(page.locator('[data-node-id] .cv__val')).toHaveText([
      ...values.filter((v) => v === 'Ø'),
      '7',
      '25',
    ])
  })
}

test('AVL records the first node, LL imbalance and reattached root', async ({ page, isMobile }) => {
  await page.goto('/algorithms/tree/tree-avl')
  const { step, tab, code } = lesson(page, isMobile)
  await step()
  const current = page.locator('.cv__node.is-on + .cv__val')
  await expect(current).toHaveText('30')
  await tab('代码')
  await code('return NewNode(key);')
  await step()
  await step()
  await code('UpdateHeight(T);')
  for (let i = 0; i < 4; i++) await step()
  await code('return Rebalance(T);')
  await tab('画布')
  await expect(page.locator('.wb__desc')).toContainText('LL 型失衡')
  await expect(current).toHaveText('30')
  await step()
  await expect(page.locator('.cv__val')).toHaveText(['20', '10', '30'])
  await expect(current).toHaveText('20')
  await tab('代码')
  await code('return B;')
  await step('上一步')
  await code('return Rebalance(T);')
})

for (const [path, frame, statement, selector, text, variable] of [
  ['tree/tree-threaded', 4, 'p->lchild = pre;', '.cv__note', '保留 2 的右孩子 5', 'pre 4 → 2'],
  ['graph/dijkstra', 6, 'dist[v] = candidate;', '.cv__note', '松弛 C→F', 'dist[F] ∞ → 5'],
  ['graph/critical-path', 10, 'vl[v] = min', '.cv__note', 'vl(v5) = 6', 'vl(v5) 6'],
  ['search/search-unsorted', 6, 'return i;', '.cv__note', '返回 3', '比较次数 4'],
  ['search/search-sorted', 6, 'return -1;', '.cv__note', '返回 -1', '比较次数 4'],
  ['search/red-black-tree', 15, 'key < p->key', '.cv__note', '15 < 20', 'cur 10'],
  ['sort/merge-sort', 10, 'A[i] <= A[j]', '.merge-buffer', '原 0', 'k 1 → 2'],
]) {
  test('P1 frame sync ' + path, async ({ page, isMobile }) => {
    await page.goto('/algorithms/' + path)
    const { step, tab, code } = lesson(page, isMobile)
    if (path === 'sort/merge-sort') {
      await openData(page)
      await page.getByLabel('输入演示数据').fill('2,1,2')
      await page.getByRole('button', { name: '创建', exact: true }).click()
    }
    for (let i = 1; i < frame; i++) await step()
    await expect(page.locator(selector)).toContainText(text)
    if (path === 'search/red-black-tree') {
      await expect(page.locator('.cv__focus-ring')).toBeVisible()
      await expect(page.locator('.cv__node.is-on + .cv__val')).toHaveText('20')
    }
    if (path === 'tree/tree-threaded') await expect(page.locator('.cv__thread')).toHaveCount(2)
    if (path === 'graph/critical-path')
      await expect(page.locator('.cv__label').filter({ hasText: 'vl6' })).toHaveCount(1)
    if (isMobile) await page.getByRole('button', { name: /查看变量/ }).tap()
    await expect(page.locator('.values')).toContainText(variable)
    await tab('代码')
    await code(statement)
    await step('上一步')
    await step()
    await code(statement)
    await tab('画布')
    await expect(page.locator(selector)).toContainText(text)
  })
}

test('P1 left rotation shows the new black root at the rotation statement', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/search/red-black-tree')
  const { step, tab, code } = lesson(page, isMobile)
  await openData(page)
  await page.getByLabel('输入演示数据').fill('10,20,30')
  await page.getByRole('button', { name: '创建', exact: true }).click()
  for (let i = 1; i < 13; i++) await step()
  await expect(page.locator('.cv__note')).toContainText('左旋完成，子树根为 20')
  await expect(page.locator('.cv__node.tone-black.is-on + .cv__val')).toHaveText('20')
  await tab('代码')
  await code('RotateLeft(T, g);')
})

for (const [path, frame, checks] of [
  [
    'graph/graph-matrix',
    2,
    [['A — B', '已加边 0 → 1', 'G.edge[i][j] = G.edge[j][i] = 1;', '.cv__val.is-on', ['1', '1']]],
  ],
  [
    'graph/graph-link',
    11,
    [
      ['C ≠ F', '比较次数 0 → 1', 'p->adjvex == target', '.cv__node.is-scan + .cv__val', ['C']],
      ['B ≠ F', '比较次数 1 → 2', 'p->adjvex == target', '.cv__node.is-scan + .cv__val', ['B']],
      ['A 与 F 不相邻', '返回值 false', 'return false;', '.cv__edge.is-hot', []],
    ],
  ],
  [
    'graph/dfs',
    11,
    [
      ['待入栈 E', '深度 5', 'DFS(G, w);', '.cv__barVal', [...'ABCDF']],
      ['访问 E', '深度 5 → 6', 'visited[v] = 1;', '.cv__barVal', [...'ABCDFE']],
      ['回溯到 F', '深度 6 → 5', 'return;', '.cv__barVal', [...'ABCDF']],
    ],
  ],
  [
    'graph/kruskal',
    6,
    [
      ['丢 A—D', '总权 10', 'if (ru != rv)', '.cv__w.is-drop', ['5']],
      ['选 B—C', '总权 10 → 15', 'Union(ru, rv);', '.cv__w.is-tree', ['1', '5', '3', '4', '2']],
    ],
  ],
  [
    'search/b-tree',
    7,
    [['20 升为根', '树高 1 → 2', 'NewRoot(upKey, p, q)', '.cv__val', ['20', '10', '30']]],
  ],
  [
    'sort/heap-sort',
    11,
    [
      ['97 归位', '已归位 1', 'swap(A[0], A[i])', '.cv__bar.is-done + .cv__barnum', ['97']],
      ['76 上移到 0', 'temp 38', 'A[k] = A[i]; k = i;', '.cv__ghostText', ['暂存值 38']],
    ],
  ],
]) {
  test('P2 teaching frames ' + path, async ({ page, isMobile }) => {
    await page.goto('/algorithms/' + path)
    const { step, tab, code } = lesson(page, isMobile)
    if (path === 'search/b-tree') {
      await openData(page)
      await page.getByLabel('输入演示数据').fill('10,20,30')
      await page.getByRole('button', { name: '创建', exact: true }).click()
    }
    for (let i = 1; i < frame; i++) await step()
    for (const [index, [note, variable, statement, selector, expected]] of checks.entries()) {
      if (index) await step()
      await expect(page.locator('.cv__note')).toContainText(note)
      await expect(page.locator(selector)).toHaveText(expected)
      if (isMobile) await page.getByRole('button', { name: /查看变量/ }).tap()
      await expect(page.locator('.values')).toContainText(variable)
      if (isMobile) await page.getByRole('button', { name: /收起变量/ }).tap()
      await tab('代码')
      await code(statement)
      await tab('画布')
    }
    await step('上一步')
    await step()
    await expect(page.locator('.cv__note')).toContainText(checks.at(-1)[0])
    await tab('代码')
    await code(checks.at(-1)[2])
  })
}

for (const [path, start, checks] of [
  [
    'list/link-circular-double',
    9,
    [
      [
        '反向连接待更新',
        '前驱 ID 1',
        'p->prior->next = p->next;',
        '.cv__val',
        ['Ø', '30', 'X', '20', '10'],
      ],
      ['双向环恢复', '表长 3', 'p->next->prior = p->prior;', '.cv__val', ['Ø', '30', '20', '10']],
    ],
  ],
  [
    'list/link-static',
    3,
    [
      ['取出 1 号槽', 'avail 1 → 2', 'avail = L[s].next;', '.cv__val.is-on', ['·', '·', '2', '3']],
      ['data[1] = 12', 'next[0] -1', 'L[s].next = L[0].next;', '.cv__val.is-on', ['12', '-1']],
      ['头插完成', 'next[0] -1 → 1', 'L[0].next = s;', '.cv__val.is-on', ['Ø', '12', '1', '-1']],
    ],
  ],
  [
    'stack/queue-array',
    5,
    [
      ['front = 1，rear = 3', 'front 0 → 1', 'x = Q.data[Q.front++];', '.cv__val', ['20', '30']],
      ['尾部可写 5', '前端闲置 1', 'return MAXSIZE - Q.rear;', '.cv__val', ['20', '30']],
    ],
  ],
  [
    'stack/queue-link-head',
    1,
    [
      [
        'front = rear = 头结点',
        'rear 头结点',
        'Q.front = Q.rear = new LNode{};',
        '.cv__ptr',
        ['front / rear'],
      ],
      ['入队 10', 'rear 头结点 → #1', 'Q.rear = p;', '.cv__ptr', ['front', 'rear']],
    ],
  ],
  [
    'stack/queue-link-no-head',
    2,
    [
      ['入队 10', 'rear NULL → #1', 'Q.front = p; Q.rear = p;', '.cv__ptr', ['front / rear']],
      ['入队 20', 'rear #1 → #2', 'Q.rear = p;', '.cv__ptr', ['front', 'rear']],
    ],
  ],
  [
    'stack/queue-circular',
    10,
    [
      [
        'front = 1，rear = 0',
        'rear 7 → 0',
        'Q.rear = (Q.rear + 1) % MAXSIZE;',
        '.cv__badge',
        ['front', 'rear'],
      ],
      [
        '已满',
        '判满 true',
        'return (Q.rear + 1) % MAXSIZE == Q.front;',
        '.cv__badge',
        ['front', 'rear'],
      ],
    ],
  ],
]) {
  test('结构复核 ' + path, async ({ page, isMobile }) => {
    await page.goto('/algorithms/' + path)
    const { step, tab, code } = lesson(page, isMobile)
    for (let i = 1; i < start; i++) await step()
    for (const [i, [note, variable, line, selector, values]] of checks.entries()) {
      if (i) await step()
      await expect(page.locator('.cv__note')).toContainText(note)
      await expect(page.locator(selector)).toHaveText(values)
      if (path === 'list/link-circular-double' && i === 1) {
        await expect(page.locator('.cv__link.is-prior')).toHaveCount(4)
        await expect(page.locator('.cv__link:not(.is-prior)')).toHaveCount(4)
      }
      if (isMobile) await page.getByRole('button', { name: /查看变量/ }).tap()
      await expect(page.locator('.values')).toContainText(variable)
      if (isMobile) await page.getByRole('button', { name: /收起变量/ }).tap()
      await tab('代码')
      await code(line)
      await tab('画布')
    }
    await step('上一步')
    await expect(page.locator('.cv__note')).toContainText(checks.at(-2)[0])
    await step()
    await expect(page.locator('.cv__note')).toContainText(checks.at(-1)[0])
  })
}

test('结构复核 单个输入只入队一次，顺序队列写满后区分前端闲置和尾部空间', async ({
  page,
  isMobile,
}) => {
  for (const [slug, data, end] of [
    ['queue-circular', '7', 2],
    ['queue-array', '1,2,3,4,5,6,7,8', 10],
  ]) {
    await page.goto('/algorithms/stack/' + slug)
    await openData(page)
    await page.getByLabel('输入演示数据').fill(data)
    await page.getByRole('button', { name: '创建', exact: true }).click()
    const slider = page.locator('.slider input')
    await expect(slider).toHaveAttribute('max', String(end))
    await slider.press('End')
    await expect(slider).toHaveValue(String(end))
    if (slug === 'queue-circular') {
      await expect(page.locator('.cv__val')).toHaveText(['7'])
      await expect(page.locator('.cv__note')).toContainText('未满 · front = 0，rear = 1')
    } else {
      await expect(page.locator('.cv__val')).toHaveText(['2', '3', '4', '5', '6', '7', '8'])
      await expect(page.locator('.cv__badge')).toHaveText(['front', 'rear=8'])
      await expect(page.locator('.wb__desc')).toContainText('发生假溢出')
    }
    await lesson(page, isMobile).tab('代码')
    await lesson(page, isMobile).code(
      slug === 'queue-circular' ? 'return (Q.rear + 1)' : 'return MAXSIZE - Q.rear',
    )
  }
})

test('expression evaluation aligns input, reductions and return on both layouts', async ({
  page,
  isMobile,
}) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.location().url.endsWith('/favicon.ico'))
      errors.push(message.text())
  })
  await page.goto('/algorithms/stack/stack-expression')
  const { step, tab, code } = lesson(page, isMobile)
  const values = page.locator('.values')
  const value = (label, text) =>
    expect(values.getByRole('button', { name: new RegExp('^' + label) })).toContainText(text)
  const checkCode = async (statement) => {
    await tab('代码')
    await code(statement)
    await tab('画布')
  }

  await step()
  // 初始帧仅有三项，桌面在第一个读取帧才出现展开按钮。
  await page.getByRole('button', { name: /查看变量/ }).click()
  await value('当前字符', '3')
  await checkCode('ReadNumber(expr, &i)')
  await step()
  await value('当前字符', '+')
  await checkCode('Push(OPTR, expr[i]); i++;')
  await step()
  await value('当前字符', '5')
  await value('i（下标）', '1 → 2')
  await tab('代码')
  const language = page.getByLabel('选择代码语言')
  await language.selectOption('cpp')
  await expect(language).toHaveValue('cpp')
  await code('ReadNumber(expr, &i)')
  await step('上一步')
  await step()
  await code('ReadNumber(expr, &i)')
  await language.selectOption('c')
  await expect(language).toHaveValue('c')
  await code('ReadNumber(expr, &i)')
  await tab('画布')

  for (const { steps, pointer, operation, description } of [
    { steps: 4, pointer: '5', operation: '5 * 2 = 10', description: '5*2 在此进入归约' },
    { steps: 2, pointer: '5', operation: '3 + 10 = 13', description: '3+10 在此进入归约' },
    { steps: 4, pointer: '7', operation: '13 - 4 = 9', description: '13-4 在此进入归约' },
  ]) {
    for (let j = 0; j < steps; j += 1) await step()
    await value('i（下标）', pointer)
    await expect(page.locator('.wb__desc')).toContainText(operation)
    await value('计算', operation)
    await value('归约', description)
    await checkCode('Push(OPND, Operate(a, theta, b))')
  }

  await step()
  await value('结果', '9')
  await checkCode('return GetTop(OPND)')
  expect(errors).toEqual([])
})

test('表达式双栈在弹出、回压、回退时同步', async ({ page }, info) => {
  await page.goto('/algorithms/stack/stack-expression')
  const next = page.getByRole('button', { name: '下一步', exact: true })
  const svg = page.locator('svg.expression')
  const check = async (nums, ops, token) => {
    await expect(svg.locator('.stack').first().locator('.entry')).toHaveText(nums)
    await expect(svg.locator('.stack').last().locator('.entry')).toHaveText(ops)
    await expect(svg.locator('.current text')).toHaveText(token)
  }
  await check([], ['#'], '3')
  for (let i = 0; i < 5; i++) await next.click()
  await check(['3', '5', '2'], ['#', '+', '*'], '2')
  if (process.env.EXPRESSION_OUT)
    await page.screenshot({ path: process.env.EXPRESSION_OUT + '/' + info.project.name + '.png' })
  for (const [a, b, token, pop, result] of [
    [['3'], ['#', '+'], '-', '5 * 2', '10'],
    [[], ['#'], '-', '3 + 10', '13'],
    [[], ['#'], '#', '13 - 4', '9'],
  ]) {
    if (token === '#') {
      await next.click()
      await next.click()
    }
    await next.click()
    await check(a, b, token)
    await expect(svg.locator('.action')).toContainText('弹出 ' + pop)
    await next.click()
    await check([...a, result], b, token)
    await expect(svg.locator('.action')).toContainText(pop + ' = ' + result)
    await page.getByRole('button', { name: '上一步', exact: true }).click()
    await check(a, b, token)
    await next.click()
  }
  await next.click()
  await expect(svg.locator('.action')).toContainText('结果 9')
})
