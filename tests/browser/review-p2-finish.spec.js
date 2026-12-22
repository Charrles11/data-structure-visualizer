import { test, expect } from '@playwright/test'
import { categories, allAlgorithms } from '../../src/data/algorithms.js'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const lessons = allAlgorithms.filter((a) => a.learningMode === 'guided')
test('编辑器说明可用键盘关闭，未支持语法与运行中的 API 分别定位', async ({ page, isMobile }) => {
  await page.goto('/editor')
  if (isMobile) await button(page, '代码').click()
  const help = button(page, '支持范围')
  await help.press('Enter')
  await expect(page.getByRole('dialog')).toContainText('shift')
  await page.keyboard.press('Escape')
  await expect(help).toBeFocused()
  const field = page.getByRole('textbox', { name: '代码编辑器' })
  const panel = page.getByRole('region', { name: '运行反馈' })
  await field.fill('const a={x:1}\nconsole.log(a?.x)')
  await button(page, '运行代码').click()
  await expect(panel).toContainText(/暂不支持 可选链.*第 2 行/)
  await expect(page.getByRole('group', { name: '播放控制' })).toHaveCount(0)
  await button(page, '定位到代码').click()
  await expect(field).toBeFocused()
  await field.fill('console.log(42)\nPromise.resolve(1)')
  await button(page, '运行代码').click()
  await expect(panel).toContainText(/暂不支持 Promise.resolve.*第 2 行/)
  await expect(panel).not.toContainText('先声明')
  await button(page, '查看出错前一步').click()
  await expect(page.locator('.ed__log-line')).toContainText('42')
})

test('语言选项均有对应内容，切换不改变步骤，BFS 区分伪代码与完整示例', async ({
  page,
  isMobile,
}) => {
  const language = page.getByLabel('选择代码语言')
  for (const [path, options] of [
    ['list/linked-list-insert', ['cpp']],
    ['sort/bubble-sort', ['cpp']],
    ['sort/radix-sort', ['c', 'cpp']],
  ]) {
    await page.goto('/algorithms/' + path)
    await button(page, '下一步').click()
    if (isMobile) await button(page, '代码').click()
    await expect(language).toBeVisible()
    expect(
      await language.locator('option').evaluateAll((els) => els.map((el) => el.value)),
    ).toEqual(options)
    await expect(page.locator('.cp__tip')).toContainText('教学片段')
    const line = page.locator('.cp__line.is-on')
    const before = await line.innerText()
    for (const value of [...options, options[0]]) {
      await language.selectOption(value)
      await expect(line).toHaveText(before)
      await expect(page.locator('.pl output')).toHaveText(/^2 \/ /)
      if (value === 'cpp')
        await expect(page.locator('.cp__code')).toContainText('using namespace std;')
    }
  }
  await page.goto('/algorithms/graph/bfs')
  if (isMobile) await button(page, '代码').click()
  await expect(button(page, '伪代码')).toBeVisible()
  await button(page, 'C++17 可编译示例').click()
  await expect(page.getByLabel('BFS C++17 代码')).toContainText('int main(')
})

test('关于页课程数量与注册表一致，步骤入口能打开 BFS 第 7 步', async ({ page }) => {
  await page.goto('/about')
  await expect(page.locator('.nums__item strong')).toHaveText(
    [
      allAlgorithms.length,
      categories.length,
      lessons.length,
      allAlgorithms.length - lessons.length,
    ].map(String),
  )
  await expect(page.locator('.about')).not.toContainText(/聚光|手绘圈|涟漪/)
  await page.getByRole('link', { name: '打开第 7 步' }).click()
  await expect(page.locator('output').filter({ hasText: /^7 \/ / })).toBeVisible()
})

async function wrong(page, title, option) {
  await page.goto('/practice')
  await page.getByRole('link', { name: new RegExp(title) }).press('Enter')
  const quiz = page.locator('.guided-quiz')
  await quiz.getByRole('radio', { name: option, exact: true }).check()
  await button(quiz, '提交答案').click()
  await button(quiz, '关闭结果').click()
  await expect(page).toHaveURL(/\/practice$/)
}

test('翻页播报页码，末页删除唯一记录后焦点返回可操作项', async ({ page }) => {
  await wrong(page, 'BFS 出队预测', 'C')
  const nav = page.getByRole('navigation', { name: '记录分页' })
  const next = button(nav, '下一页')
  await expect(next).toHaveAccessibleDescription(/第 1 页，共 2 页/)
  await next.press('Enter')
  await expect(page.locator('#records-page')).toContainText('第 2 页，共 2 页')
  await expect(page.locator('.row__link').first()).toBeFocused()
  await button(nav, '上一页').press('Space')
  await expect(next).toHaveAccessibleDescription(/第 1 页/)
  await next.press('Enter')
  await page.locator('.row__del').press('Enter')
  await expect(nav).toHaveCount(0)
  await expect(page.locator('.row__del').first()).toBeFocused()
  await expect(page.locator('#records-page')).toContainText('第 1 页，共 1 页')
})

for (const [title, wrongChoice, correct] of [
  ['BFS 出队预测', 'C', 'B'],
  ['无头单链表 · 错序改线', 'NULL', '节点 30（自身）'],
  ['Lomuto 快排 · 基准归位', '3', '2'],
]) {
  test('键盘独立重做并返回错题区 ' + title, async ({ page }) => {
    await wrong(page, title, wrongChoice)
    const retry = page.getByRole('link', { name: '再做一次' })
    await expect(retry).toHaveAccessibleDescription(/你的选择.*正确答案/)
    await retry.press('Enter')
    const quiz = page.locator('.guided-quiz')
    await expect(quiz.getByRole('heading', { level: 2 })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(button(quiz, '退出练习')).toBeFocused()
    await page.keyboard.press('Tab')
    const choices = quiz.getByRole('radio')
    await expect(choices.first()).toBeFocused()
    await page.keyboard.press('Space')
    const target = quiz.getByRole('radio', { name: correct, exact: true })
    for (let n = 0; n < (await choices.count()) && !(await target.isChecked()); n++)
      await page.keyboard.press('ArrowRight')
    await expect(target).toBeChecked()
    await page.keyboard.press('Tab')
    await expect(button(quiz, '提交答案')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(quiz.getByRole('heading', { name: '答对了' })).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(button(quiz, '关闭结果')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#practice-retry')).toBeFocused()
    await expect(page.locator('#practice-retry')).toHaveAccessibleDescription(/暂无待回练/)
    await expect(retry).toHaveCount(0)
  })
}
