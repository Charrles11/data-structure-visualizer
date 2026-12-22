import { expect, test } from '@playwright/test'
import { presetQuizzes } from '../../src/practice/trackQuiz'

test('首页预测标识与题库一致，刷新后可从待复习恢复原题', async ({ page }) => {
  await page.goto('/')
  const courses = page.locator('.catalog__course').filter({ hasText: '含预测练习' })
  const slugs = [...new Set(presetQuizzes.map((question) => question.slug))].sort()
  await expect(courses).toHaveCount(slugs.length)
  expect(
    await courses.evaluateAll((links) => links.map((link) => link.dataset.lesson).sort()),
  ).toEqual(slugs)
  const question = presetQuizzes[0]
  await page.goto('/practice')
  await page.locator('.pv__exercise').filter({ hasText: question.title }).click()
  const wrong = question.options.find((option) => option !== question.answer)
  await page.locator('.guided-quiz').getByRole('radio', { name: wrong, exact: true }).check()
  await page.getByText('提交答案').click()
  await expect(page.locator('.guided-quiz')).toContainText(question.optionFeedback[wrong])
  await page.goto('/?status=retry')
  await expect(page.locator('.catalog__retry')).toHaveCount(1)
  await page.route('**/quizSummary-*.js', (route) => route.abort(), { times: 1 })
  await page.reload()
  await expect(page.getByText('作答记录暂时无法显示。')).toBeVisible()
  await page.getByRole('button', { name: '重试', exact: true }).click()
  await expect(page).toHaveURL(/status=retry/)
  await page.locator('.catalog__retry').click()
  await expect(page.locator('.guided-quiz')).toContainText(question.prompt)
})

test('残缺、冲突和过期的练习链接不会静默进入演示或覆盖作答', async ({ page }) => {
  const path = '/algorithms/string/string-kmp'
  for (const query of [
    '?practice',
    '?review=retired',
    '?practice=kmp-bad&input=%7B',
    '?practice=a&review=b',
  ]) {
    await page.goto(path + query)
    await expect(page.getByRole('heading', { name: '无法恢复这道练习' })).toBeVisible()
    await expect(page.locator('.guided-quiz, .pl')).toHaveCount(0)
    await page.keyboard.press('End')
  }
  await page.getByRole('link', { name: '打开本课演示' }).click()
  await expect(page.locator('.frame-jump input')).toHaveValue('1')
  await expect(page).toHaveURL(/string-kmp$/)
  await page.goto(path + '?review=retired')
  await page.getByRole('link', { name: '返回练习', exact: true }).click()
  await expect(page).toHaveURL(/\/practice$/)
  await expect(page.locator('.pv__exercise')).toHaveCount(12)
  expect(
    await page.evaluate(() =>
      Object.keys(globalThis.localStorage).filter((k) =>
        k.startsWith('tuzhan.practice.answer.v2:'),
      ),
    ),
  ).toEqual([])
})

for (const question of presetQuizzes) {
  test(question.title + ' · 锁步、答错、回看、重做', async ({ page }) => {
    await page.goto('/practice')
    await page.locator('.pv__exercise').filter({ hasText: question.title }).click()
    const quiz = page.locator('.guided-quiz')
    const frame = page.locator('.frame-jump input')
    await expect(quiz).toContainText(question.prompt)
    await expect(frame).toHaveAttribute('max', String(question.reach + 1))
    await expect(page.getByLabel('跳到关键步骤')).toHaveCount(0)
    const wrong = question.options.find((option) => option !== question.answer)
    await quiz.getByRole('radio', { name: wrong, exact: true }).check()
    await quiz.getByText('提交答案').click()
    await expect(quiz).toContainText(question.optionFeedback[wrong])
    await expect(frame).toHaveValue(String(question.revealAt + 1))
    await quiz.getByText('查看作答记录').click()
    const retry = page.locator('.pv__retries')
    await retry.getByText('看当时的步骤').click()
    await expect(frame).toHaveValue(String(question.revealAt + 1))
    await page.goBack()
    await retry.getByText('再做一次').click()
    await page.reload()
    await quiz.getByRole('radio', { name: question.answer, exact: true }).check()
    await quiz.getByText('提交答案').click()
    await expect(quiz).toContainText('答对了')
    await quiz.getByText('查看作答记录').click()
    await expect(page.getByText('暂无待回练的错题')).toBeVisible()
  })
}

for (const question of presetQuizzes) {
  test(question.title + ' · 检查点前逐帧回看时画布不消失', async ({ page }) => {
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.goto('/practice')
    await page.locator('.pv__exercise').filter({ hasText: question.title }).click()
    const frame = page.locator('.frame-jump input')
    const previous = page.getByRole('button', { name: '上一步', exact: true })
    for (let index = question.reach; index >= 0; index--) {
      await expect(frame).toHaveValue(String(index + 1))
      await expect(page.locator('svg.cv')).toBeVisible()
      if (index) await previous.click()
    }
    expect(errors).toEqual([])
  })
}
for (const slug of new Set(presetQuizzes.map((q) => q.slug))) {
  test(slug + ' · 从课程换题并退出后恢复演示', async ({ page }) => {
    const [first, second] = presetQuizzes.filter((q) => q.slug === slug)
    await page.goto('/algorithms/' + first.category + '/' + slug)
    await page.getByRole('button', { name: '下一步', exact: true }).click()
    await page.getByRole('button', { name: '预测练习' }).click()
    const quiz = page.locator('.guided-quiz')
    await quiz.getByRole('radio', { name: first.answer, exact: true }).check()
    await quiz.getByText('提交答案').click()
    await quiz.getByText('换一题').click()
    await expect(quiz).toContainText(second.prompt)
    await quiz.getByText('退出练习').click()
    await expect(page.locator('.frame-jump input')).toHaveValue('2')
  })
}
