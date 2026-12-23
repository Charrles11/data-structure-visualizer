import { expect, test } from '@playwright/test'

const bfs = '/algorithms/graph/bfs'
const quiz = (page) => page.locator('.guided-quiz')
const bfsStep = (page) => page.locator('output[for="step-cursor"]')

async function expectOriginalGraph(page) {
  await expect(page.getByLabel('示例图')).toHaveValue('')
  await expect(page.getByLabel('邻居顺序')).toHaveValue('desc')
  await expect(bfsStep(page)).toHaveText('3 / 26')
  await expect(page.getByRole('button', { name: '播放', exact: true })).toBeVisible()
}

async function predict(page, choice) {
  await expect(quiz(page).getByRole('heading', { level: 2 })).toBeFocused()
  await quiz(page).getByRole('radio', { name: choice, exact: true }).check()
  await quiz(page).getByRole('button', { name: '提交答案' }).click()
  await expect(quiz(page).getByRole('heading', { level: 3 })).toBeFocused()
}

test('BFS 课内继续演示保存答案帧，刷新后仍停在该帧', async ({ page }) => {
  await page.goto(bfs)
  await page.getByRole('button', { name: '出队预测' }).click()
  await predict(page, 'B')
  const position = await bfsStep(page).innerText()
  await quiz(page).getByRole('button', { name: '继续演示' }).click()
  await expect(quiz(page)).toHaveCount(0)
  await expect(bfsStep(page)).toHaveText(position)
  await page.reload()
  await expect(bfsStep(page)).toHaveText(position)
})

for (const exit of ['退出练习', '关闭结果']) {
  test(`课内换图后通过「${exit}」恢复原图、步号和续学`, async ({ page }) => {
    await page.goto('/')
    await page.locator('.catalog__course[data-lesson=bfs]').click()
    await page.getByLabel('邻居顺序').selectOption('desc')
    await page.getByRole('button', { name: '自定义输入' }).click()
    await page.locator('#bfs-input').getByLabel('节点', { exact: true }).fill('S L R T')
    await page
      .locator('#bfs-input')
      .getByLabel('无向边', { exact: true })
      .fill('S-L, S-R, R-T, L-T')
    await page.locator('#bfs-input').getByLabel('起点', { exact: true }).fill('S')
    await page.getByRole('button', { name: '应用输入' }).click()
    for (let index = 0; index < 3; index += 1) {
      await page.getByRole('button', { name: '下一步', exact: true }).click()
    }
    await expectOriginalGraph(page)
    const courseUrl = page.url()
    await page.getByRole('button', { name: '出队预测' }).click()
    await predict(page, 'R')
    await quiz(page).getByText('换图再做一题', { exact: true }).click()
    await expect(page.getByLabel('示例图')).toHaveValue('transfer')
    await expect(quiz(page).getByRole('heading', { level: 2 })).toBeFocused()
    if (exit === '关闭结果') {
      await predict(page, 'L')
      await quiz(page).getByText('换图再做一题', { exact: true }).click()
      await expect(page.getByLabel('示例图')).toHaveValue('diamond')
      await predict(page, 'B')
    }

    await quiz(page).getByRole('button', { name: exit }).click()
    await expect(quiz(page)).toHaveCount(0)
    await expect(page.getByRole('button', { name: '出队预测' })).toBeFocused()
    await expect(page).toHaveURL(courseUrl)
    await expectOriginalGraph(page)
    await page.reload()
    await expectOriginalGraph(page)
    await page.goto('/')
    await page.getByRole('link', { name: /继续学习 BFS/ }).click()
    await expectOriginalGraph(page)
  })
}

test('从 BFS 步骤分享链接进入，换题退出后仍保留原分享地址', async ({ page }) => {
  await page.goto(bfs + '?preset=diamond&order=desc&step=3')
  await expect(bfsStep(page)).toHaveText('3 / 26')
  const sharedUrl = page.url()
  await page.getByRole('button', { name: '出队预测' }).click()
  await predict(page, 'C')
  await quiz(page).getByRole('button', { name: '换图再做一题' }).click()
  await quiz(page).getByRole('button', { name: '退出练习' }).click()
  await expect(page).toHaveURL(sharedUrl)
  await page.reload()
  await expect(page.getByLabel('示例图')).toHaveValue('diamond')
  await expect(page.getByLabel('邻居顺序')).toHaveValue('desc')
  await expect(bfsStep(page)).toHaveText('3 / 26')
})

test('从 BFS 练习记录入口换图后仍返回练习中心', async ({ page }) => {
  await page.goto('/practice')
  await page.getByRole('link', { name: /BFS 出队预测/ }).click()
  await predict(page, 'B')
  await quiz(page).getByRole('link', { name: '换图再做一题' }).click()
  await expect(page).toHaveURL(/preset=transfer.*from=practice/)
  await quiz(page).getByRole('button', { name: '退出练习' }).click()
  await expect(page).toHaveURL(/\/practice$/)
  await expect(page.getByRole('heading', { name: '开始练习' })).toBeVisible()
})

for (const [title, option] of [
  ['无头单链表 · 错序改线', '节点 40'],
  ['Lomuto 快排 · 基准归位', '0'],
]) {
  test(`${title} 的题目、作答及反馈焦点`, async ({ page, isMobile }) => {
    await page.goto('/practice')
    const entry = page.getByRole('link', { name: new RegExp(title) })
    if (isMobile) await entry.tap()
    else await entry.press('Enter')

    const heading = quiz(page).getByRole('heading', { name: title })
    await expect(heading).toBeFocused()
    await expect(heading).toBeInViewport()
    await page.keyboard.press('Tab')
    await expect(quiz(page).getByRole('button', { name: '退出练习' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(quiz(page).getByRole('radio', { name: option, exact: true })).toBeFocused()
    await page.keyboard.press('Space')
    await page.keyboard.press('Tab')
    const submit = quiz(page).getByRole('button', { name: '提交答案' })
    await expect(submit).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(quiz(page).getByRole('heading', { level: 3 })).toBeFocused()
    await quiz(page).getByRole('button', { name: '重看答案动画' }).click()
    await quiz(page).getByRole('button', { name: '关闭结果' }).click()
    await expect(page).toHaveURL(/\/practice$/)
  })
}
