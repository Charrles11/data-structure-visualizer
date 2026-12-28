import { expect, test } from '@playwright/test'

async function openDirectory(page) {
  await page.goto('/algorithms/sort/quick-sort-lomuto')
  const toggle = page.locator('#workbench-sidebar-toggle')
  const panel = page.locator('#workbench-course-sidebar')
  await expect(toggle).toBeVisible()
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()
  await expect(panel).toBeInViewport({ ratio: 0.99 })
  return {
    toggle,
    panel,
    directory: panel.getByRole('navigation', { name: '算法目录' }),
    search: panel.getByLabel('搜索算法'),
  }
}

test('深层课程打开目录自动定位，普通课和三门引导课保留课型与简介', async ({ page }) => {
  const { directory } = await openDirectory(page)
  const selected = directory.locator('a[aria-current="page"]')
  await expect(selected).toBeInViewport({ ratio: 0.99 })
  await expect(selected).toHaveAccessibleName(/Lomuto 快排.*引导学习/)
  await expect(directory.getByText('可预测', { exact: true })).toHaveCount(3)
  const bubble = directory.getByRole('link', { name: /冒泡排序.*基础演示/ })
  await expect(bubble).toHaveAttribute('title', /相邻两两比较/)
  await expect(bubble).toHaveText('冒泡排序')
  expect(await directory.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('别名检索、无结果和清空不丢焦点，回到原课程和折叠状态', async ({ page, isMobile }) => {
  const { panel, directory, search } = await openDirectory(page)
  const sort = directory.getByRole('button', { name: '排序', exact: true })
  await sort.click()
  await search.fill('广搜')
  await expect(directory.getByRole('link', { name: /BFS/ })).toBeInViewport()
  await search.fill('没有这门课')
  await expect(directory.getByRole('status')).toContainText('没有匹配')
  const clear = panel.getByRole('button', { name: '清空' })
  if (isMobile) expect((await clear.boundingBox()).width).toBeGreaterThanOrEqual(44)
  await clear.click()
  await expect(search).toBeFocused()
  await expect(sort).toHaveAttribute('aria-expanded', 'false')
  await expect(sort).toBeInViewport()
  await sort.click()
  await search.fill('广搜')
  await search.clear()
  await expect(directory.locator('[aria-current="page"]')).toBeInViewport()
})

test('键盘收起和重开目录时焦点归位，切到默认收起的冒泡课不留隐藏焦点', async ({
  page,
  isMobile,
}) => {
  const { panel, toggle, search, directory } = await openDirectory(page)
  await search.press('Escape')
  await expect(toggle).toBeFocused()
  await expect(panel).toBeHidden()
  await toggle.press('Enter')
  const close = panel.getByRole('button', { name: '关闭目录' })
  await expect(isMobile ? close : search).toBeFocused()
  if (isMobile) expect((await close.boundingBox()).height).toBeGreaterThanOrEqual(44)
  const bubble = directory.getByRole('link', { name: /冒泡排序/ })
  await bubble.press('Enter')
  await expect(page).toHaveURL(/\/sort\/bubble-sort/)
  await expect(panel).toBeHidden()
  await expect(toggle).toBeFocused()
})

test('站内减动覆盖目录展开和分组折叠，窄横屏当前行可读', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 568, height: 320 })
  await page.addInitScript(() => localStorage.setItem('tuzhan.reducedMotion', 'true'))
  const { panel, directory } = await openDirectory(page)
  const sort = directory.getByRole('button', { name: '排序', exact: true })
  await sort.click()
  await expect(sort).toHaveAttribute('aria-expanded', 'false')
  await expect(sort.locator('svg').last()).toHaveCSS('transition-duration', '0s')
  await expect(panel).toHaveCSS('transition-duration', '0s')
  await sort.click()
  await expect(directory.locator('[aria-current="page"]')).toBeInViewport({ ratio: 0.99 })
})

test('触屏切横屏仍定位当前课程，轻触抽屉外只关闭目录', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const { panel, directory, toggle } = await openDirectory(page)
  await expect(directory.getByRole('button', { name: '排序', exact: true })).toBeInViewport({
    ratio: 0.99,
  })
  await page.setViewportSize({ width: 568, height: 320 })
  await expect(directory.locator('[aria-current="page"]')).toBeInViewport({ ratio: 0.99 })
  await page.mouse.click(420, 172)
  await expect(panel).toBeHidden()
  await expect(toggle).toBeFocused()
  await expect(page).toHaveURL(/\/sort\/quick-sort-lomuto$/)
})
