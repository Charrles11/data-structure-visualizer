import { expect, test } from '@playwright/test'

const quiz = (page) => page.locator('.guided-quiz')
const tapOrClick = (locator, mobile) => (mobile ? locator.tap() : locator.click())
const rows = (page, title) => page.locator('.row').filter({ hasText: title })

async function openExercise(page, title, mobile) {
  await expect(page.getByRole('heading', { name: '开始练习' })).toBeVisible()
  await tapOrClick(page.getByRole('link', { name: new RegExp(title) }), mobile)
  await expect(quiz(page).getByRole('heading', { level: 2 })).toBeFocused()
}

async function submit(page, choice, mobile) {
  await quiz(page).getByRole('radio', { name: choice, exact: true }).check()
  await tapOrClick(quiz(page).getByRole('button', { name: '提交答案' }), mobile)
  await expect(quiz(page).getByRole('heading', { level: 3 })).toBeFocused()
}

async function closeResult(page, mobile) {
  await tapOrClick(quiz(page).getByRole('button', { name: '关闭结果' }), mobile)
  await expect(page).toHaveURL(/\/practice$/)
}

test('预先打开的两个标签页交错提交同一道 BFS 题，各保留一条记录', async ({
  page,
  context,
  isMobile,
}) => {
  const other = await context.newPage()
  for (const tab of [page, other]) {
    await tab.goto('/practice')
    await openExercise(tab, 'BFS 出队预测', isMobile)
  }

  await submit(page, 'B', isMobile)
  await submit(other, 'C', isMobile)
  for (const tab of [page, other]) {
    await closeResult(tab, isMobile)
    await tab.reload()
    await expect(rows(tab, '选择 B · 正确答案 B')).toHaveCount(1)
    await expect(rows(tab, '选择 C · 正确答案 B')).toHaveCount(1)
  }
})

test('另一个标签页提交 BFS 后，已完成的 Lomuto 错题保持完成', async ({
  page,
  context,
  isMobile,
}) => {
  await page.goto('/practice')
  await openExercise(page, 'Lomuto 快排 · 基准归位', isMobile)
  await submit(page, '3', isMobile)
  await closeResult(page, isMobile)

  const other = await context.newPage()
  await other.goto('/practice')
  const wrongExercises = (tab) => tab.locator('section[aria-labelledby="practice-retry"]')
  await expect(wrongExercises(other)).toContainText('Lomuto')
  await openExercise(other, 'BFS 出队预测', isMobile)

  await tapOrClick(wrongExercises(page).getByRole('link', { name: '再做一次' }), isMobile)
  await submit(page, '2', isMobile)
  await closeResult(page, isMobile)
  await expect(wrongExercises(page)).not.toContainText('Lomuto')

  await submit(other, 'C', isMobile)
  await expect(rows(page, '选择 C · 正确答案 B')).toHaveCount(1)
  await closeResult(other, isMobile)
  for (const tab of [page, other]) {
    await tab.reload()
    await expect(rows(tab, '选择 3 · 正确答案 2')).toHaveCount(1)
    await expect(rows(tab, '选择 2 · 正确答案 2')).toHaveCount(1)
    await expect(wrongExercises(tab)).not.toContainText('Lomuto')
    await expect(wrongExercises(tab).getByRole('link', { name: '看当时的步骤' })).toHaveCount(1)
    await expect(wrongExercises(tab).getByRole('link', { name: '再做一次' })).toHaveCount(1)
  }
})

test('编辑器定位 const 重赋值并保留前序帧，副作用下标只执行一次', async ({ page, isMobile }) => {
  await page.goto('/editor')
  const source = page.getByRole('textbox', { name: '代码编辑器' })
  const run = page.getByRole('button', { name: '运行代码' })
  const controls = page.getByRole('group', { name: '播放控制' })
  await source.fill('let arr = [0, 0];\nconst x = 1;\nx = 2;\narr[0] = x;')
  await tapOrClick(run, isMobile)
  const diagnostic = page.getByRole('region', { name: '运行反馈' })
  await expect(diagnostic.getByRole('heading')).toHaveText(/运行错误.*第 3 行/)
  await expect(diagnostic).toContainText('const 声明的变量不能重新赋值')
  await tapOrClick(diagnostic.getByRole('button', { name: '查看出错前一步' }), isMobile)
  await expect(controls.locator('output')).toHaveText('2 / 2')
  await tapOrClick(diagnostic.getByRole('button', { name: '定位到代码' }), isMobile)
  await expect(source).toBeFocused()

  await source.fill('let arr = [10,20,30];\nlet i = 0;\narr[i++] += 5;\nconsole.log(arr, i);')
  await tapOrClick(run, isMobile)
  await controls.getByRole('slider').press('End')
  await expect(page.locator('.ed__console')).toContainText('[15,20,30] 1')
  await expect(diagnostic).toHaveCount(0)
})

test('从对象历史返回时还原帧和画布元素焦点', async ({ page, isMobile }) => {
  await page.goto('/algorithms/sort/bubble-sort')
  const cell = page.getByRole('button', { name: /查看数组下标 0/ })
  if (isMobile) await cell.tap()
  else await cell.press('Enter')
  const history = page.getByRole('region', { name: '对象历史' })
  const moments = history.getByLabel('跳转到对象变化')
  await expect(moments.locator('option:enabled')).toHaveCount(1)
  await history.getByRole('button', { name: '查看后续' }).click()
  const destination = await moments.locator('option:enabled').last().getAttribute('value')
  expect(Number(destination)).toBeGreaterThan(0)
  await moments.selectOption(destination)
  await history.getByRole('button', { name: '返回第 1 帧' }).press('Enter')
  await expect(history).toHaveCount(0)
  await expect(page.getByRole('group', { name: '播放控制' }).locator('output')).toHaveText(/^1 \/ /)
  await expect(cell).toBeFocused()
})

test('对象在原帧尚未出现时，回到步骤说明的焦点', async ({ page, isMobile }) => {
  await page.goto('/algorithms/list/linked-list-insert')
  const origin = page.getByRole('button', { name: '查看节点 10 的连接' })
  await tapOrClick(origin, isMobile)
  const controls = page.getByRole('group', { name: '播放控制' })
  for (let frame = 0; frame < 3; frame += 1) {
    await tapOrClick(controls.getByRole('button', { name: '下一步', exact: true }), isMobile)
  }
  const addedNode = page.getByRole('button', { name: '查看节点 30 的连接' })
  await tapOrClick(addedNode, isMobile)
  await page.getByRole('button', { name: '返回第 1 帧' }).press('Enter')
  await expect(addedNode).toHaveCount(0)
  await expect(controls.locator('output')).toHaveText(/^1 \/ /)
  await expect(page.locator('.wb__step')).toBeFocused()
})
