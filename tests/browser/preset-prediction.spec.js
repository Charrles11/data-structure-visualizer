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
