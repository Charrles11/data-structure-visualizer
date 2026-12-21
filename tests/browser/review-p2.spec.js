import { openData } from './open-data.js'
import { test, expect } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const controls = (page) => page.getByRole('group', { name: '播放控制' })
const metric = (page, label) => page.locator('.kpi').filter({ hasText: label }).locator('strong')
async function statistics(page) {
  await page.goto('/practice')
  await page.locator('.pv__statistics summary').click()
}
async function finishAgain(page) {
  await button(page, '上一步').click()
  await button(page, '下一步').click()
}
async function answer(page, choice) {
  const quiz = page.locator('.guided-quiz')
  await quiz.getByRole('radio', { name: choice, exact: true }).check()
  await button(quiz, '提交答案').click()
  await button(quiz, '关闭结果').click()
  await expect(page).toHaveURL(/\/practice$/)
}

test('冒泡排序 24 帧只记一次，后台时长、拖动和重播不重复记账', async ({ page }) => {
  await page.clock.install()
  await page.goto('/algorithms/sort/bubble-sort')
  const slider = controls(page).getByRole('slider')
  await slider.press('End')
  await slider.press('Home')
  const hidden = (flag) =>
    page.evaluate((flag) => {
      const doc = globalThis.document
      Object.defineProperty(doc, 'hidden', { configurable: true, value: flag })
      doc.dispatchEvent(new Event('visibilitychange'))
    }, flag)
  await hidden(true)
  await page.clock.fastForward(120000)
  await hidden(false)
  for (let i = 0; i < 23; i++) await button(page, '下一步').click()
  await expect(controls(page).locator('output')).toHaveText('24 / 24')
  await finishAgain(page)
  await statistics(page)
  await expect(metric(page, '完成演示')).toHaveText('1')
  await expect(metric(page, '首次正确率')).toHaveText('—')
  await expect(metric(page, '累计提交')).toHaveText('0')
  await expect(metric(page, '学习时长')).toHaveText(/^\d+ 秒$/)
  await expect(page.locator('.row').filter({ hasText: '冒泡排序' })).toHaveCount(1)
  await button(page, '恢复示例数据').click()
  await expect(metric(page, '真实记录')).toHaveText('1')
  await button(page, '清空全部').click()
  await button(page, '确认清空').click()
  await expect(metric(page, '完成演示')).toHaveText('0')
  await statistics(page)
  await expect(metric(page, '真实记录')).toHaveText('0')
})

test('三门引导课跳到末帧不记，播放或单步结束才计入，恢复不重复', async ({ page }) => {
  for (const [i, path] of [
    'graph/bfs',
    'list/linked-list-insert',
    'sort/quick-sort-lomuto',
  ].entries()) {
    await page.goto('/algorithms/' + path)
    await page.getByRole('slider').first().press('End')
    await statistics(page)
    await expect(metric(page, '完成演示')).toHaveText(String(i))
    await page.goto('/algorithms/' + path)
    await button(page, '上一步').click()
    if (i === 1) {
      await button(page, '播放').click()
      await expect(button(page, '下一步')).toBeDisabled()
    } else await button(page, '下一步').click()
    await finishAgain(page)
    await page.reload()
    await expect(button(page, '下一步')).toBeDisabled()
    await statistics(page)
    await expect(metric(page, '完成演示')).toHaveText(String(i + 1))
  }
})

test('同一题答错、回看、重做及另一题首答分别统计', async ({ page }) => {
  await page.goto('/practice')
  await page.getByRole('link', { name: /BFS 出队预测/ }).click()
  await answer(page, 'C')
  await page.locator('.pv__statistics summary').click()
  await expect(metric(page, '累计提交')).toHaveText('1')
  await expect(metric(page, '答对次数')).toHaveText('0')
  await expect(metric(page, '首次正确率')).toHaveText('0%')
  await expect(metric(page, '待复习题数')).toHaveText('1')
  await expect(page.locator('.row').first().locator('.row__status')).toHaveText('答错')
  await page.locator('.pv__retries').getByRole('link', { name: '看当时的步骤' }).click()
  await page.getByRole('slider').first().press('End')
  await finishAgain(page)
  await page.goto('/practice')
  await page.getByRole('link', { name: '再做一次' }).click()
  await answer(page, 'B')
  await page.locator('.pv__statistics summary').click()
  await expect(metric(page, '累计提交')).toHaveText('2')
  await expect(metric(page, '首次正确率')).toHaveText('0%')
  await expect(metric(page, '待复习题数')).toHaveText('0')
  await page.getByRole('link', { name: /Lomuto 快排 · 基准归位/ }).click()
  await answer(page, '2')
  await statistics(page)
  await expect(metric(page, '完成演示')).toHaveText('0')
  await expect(metric(page, '累计提交')).toHaveText('3')
  await expect(metric(page, '答对次数')).toHaveText('2')
  await expect(metric(page, '首次正确率')).toHaveText('50%')
  await page.getByRole('combobox', { name: '状态', exact: true }).selectOption('correct')
  await expect(page.locator('.row')).toHaveCount(2)
  await page.getByRole('combobox', { name: '状态', exact: true }).selectOption('wrong')
  await expect(page.locator('.row')).toHaveCount(1)
  expect(
    await page.evaluate(
      () => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth,
    ),
  ).toBeLessThanOrEqual(1)
})

test('编辑器语法失败移除旧输出和播放栏，保留成功代码及本次错误前的有效轨迹', async ({
  page,
  isMobile,
}) => {
  await page.goto('/editor')
  const field = page.getByRole('textbox', { name: '代码编辑器' })
  async function run(code) {
    if (isMobile) await button(page, '代码').click()
    await field.fill(code)
    await button(page, '运行代码').click()
  }
  await run('console.log(42)')
  await controls(page).getByRole('slider').press('End')
  await expect(page.locator('.ed__log-line')).toContainText('42')
  await run('let a = ;')
  await expect(page.getByRole('region', { name: '运行反馈' })).toBeVisible()
  if (isMobile) await button(page, '结果').click()
  await expect(page.locator('.ed__log-line')).toHaveCount(0)
  await expect(page.locator('.ed__log-empty')).toHaveText('本次运行没有输出')
  await expect(controls(page)).toHaveCount(0)
  await expect(page.locator('.ed__canvas svg')).toHaveCount(0)
  await button(page, '回到上次能运行的代码').click()
  await expect(field).toHaveValue('console.log(42)')
  await run('console.log(7)\nconst a=1\na=2')
  await button(page, '查看出错前一步').click()
  await expect(page.locator('.ed__log-line')).toHaveCount(1)
  await expect(page.locator('.ed__log-line')).toContainText('7')
  await expect(controls(page)).toBeVisible()
})

test('两轮演示各自完成，已打开的统计页同步新增并保留自定义输入', async ({ page, context }) => {
  await statistics(page)
  const other = await context.newPage()
  await other.goto('/algorithms/list/linked-list-insert')
  await openData(other)
  await other.getByLabel('初始链表').fill('7,7,9')
  await other.getByLabel('插入下标（从 0 开始）').fill('1')
  await other.getByLabel('新节点值').fill('-3')
  await button(other, '创建').click()
  for (let i = 0; i < 4; i++) await button(other, '下一步').click()
  await expect(metric(page, '完成演示')).toHaveText('1')
  await expect(page.locator('.row').first().locator('.row__vals')).toHaveText(
    '[7,7,9] · 下标 1 插入 -3',
  )
  await openData(other)
  await other.getByLabel('插入方式').selectOption('wrong-order')
  await controls(other).getByRole('slider').press('End')
  await finishAgain(other)
  await expect(metric(page, '完成演示')).toHaveText('2')
  await expect(page.locator('.row').first().locator('.row__vals')).toHaveText(
    '[10,20,40] · 下标 2 插入 30（错序）',
  )
  await statistics(other)
  await button(other, '清空全部').click()
  await button(other, '确认清空').click()
  await expect(metric(page, '完成演示')).toHaveText('0')
})
