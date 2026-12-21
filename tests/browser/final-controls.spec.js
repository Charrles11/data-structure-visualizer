import { expect, test } from '@playwright/test'

test('练习中心可把待复习题直接筛到记录列表', async ({ page }) => {
  await page.goto('/practice')
  const retry = page.locator('.pv__retries')
  if ((await retry.count()) === 0) {
    await page.getByRole('link', { name: /无头单链表 · 错序改线/ }).click()
    await page.getByRole('radio', { name: '节点 40', exact: true }).check()
    await page.getByRole('button', { name: '提交答案' }).click()
    await page.getByRole('button', { name: '关闭结果' }).click()
    await page.goto('/practice')
  }
  await expect(page.locator('.pv__retries')).toBeVisible()
  await page.getByRole('button', { name: '在记录中查看错题' }).click()
  await expect(page.locator('.pv__select').nth(1)).toHaveValue('wrong')
  await expect(page.locator('.list')).toContainText('答错')
})

test('链表和 Lomuto 工作台可以从关键步骤下拉定位', async ({ page }) => {
  for (const path of [
    '/algorithms/list/linked-list-insert',
    '/algorithms/sort/quick-sort-lomuto',
  ]) {
    await page.goto(path)
    const select = page.getByLabel('跳到关键步骤')
    await expect(select).toBeVisible()
    const options = select.locator('option')
    expect(await options.count()).toBeGreaterThan(1)
    if (path.includes('lomuto')) {
      const swaps = options.filter({ hasText: '交换 A[' })
      await expect(swaps).toHaveCount(2)
      await select.selectOption(await swaps.last().getAttribute('value'))
      await expect(page.locator('.wb__desc')).toContainText('交换 A[1] 与 A[3]')
    }
    const target = await options.nth(1).getAttribute('value')
    await select.selectOption(target)
    await expect(page.locator('.wb__desc-idx')).toHaveText(String(Number(target) + 1))
  }
})
