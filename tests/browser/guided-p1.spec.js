import { test, expect } from '@playwright/test'
const list = '/algorithms/list/linked-list-insert'
const sort = '/algorithms/sort/quick-sort-lomuto'
const bfs = '/algorithms/graph/bfs'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const settings = (page) => page.locator('.pl__settings summary,.player-settings summary').first()
const toggle = (page) => page.getByRole('checkbox', { name: '始终展开详细说明' })
const details = (page) => page.locator('.why:visible').first()
const progress = (page) =>
  page.evaluate(() =>
    Object.entries(localStorage)
      .filter(([k]) => k.startsWith('tuzhan.progress'))
      .sort(),
  )
test('单步展开与全局偏好独立，跨三课与刷新保留，预测不提供展开入口', async ({ page }) => {
  await page.goto(list + '?step=4')
  const old = await progress(page)
  await expect(details(page)).toHaveAttribute('aria-expanded', 'false')
  await details(page).press('Enter')
  await expect(page.locator('.wb__desc')).toContainText('丢掉后半段')
  expect(await progress(page)).toEqual(old)
  await button(page, '下一步').click()
  await expect(details(page)).toHaveAttribute('aria-expanded', 'false')
  await settings(page).click()
  await toggle(page).check()
  await settings(page).click()
  for (const url of [sort + '?step=11', bfs + '?step=4', list + '?step=4']) {
    await page.goto(url)
    await expect(details(page)).toHaveAttribute('aria-expanded', 'true')
  }
  await page.reload()
  await expect(details(page)).toHaveAttribute('aria-expanded', 'true')
  await button(page, '预测链表改线').click()
  await expect(page.locator('.guided-quiz')).toBeVisible()
  await expect(page.locator('.why')).toHaveCount(0)
  await expect(page.locator('.wb__desc')).not.toContainText('丢掉后半段')
  await button(page, '退出练习').click()
  await page.goto(bfs)
  await settings(page).click()
  await toggle(page).uncheck()
  await page.reload()
  await expect(details(page)).toHaveAttribute('aria-expanded', 'false')
})
