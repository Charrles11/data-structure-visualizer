import { test, expect } from '@playwright/test'

async function checkTargets(page) {
  const badTargets = await page
    .locator('main :is(a, button, summary):visible')
    .evaluateAll((items) =>
      items
        .filter((item) => {
          const { width, height, left, right } = item.getBoundingClientRect()
          return width < 44 || height < 44 || left < 0 || right > globalThis.innerWidth
        })
        .map((item) => item.textContent.trim()),
    )
  expect(badTargets).toEqual([])
  expect(
    await page.evaluate(
      () => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth,
    ),
  ).toBeLessThanOrEqual(0)
}

test('关于页首屏可直接体验 BFS，键盘可查看项目实现和进入编辑器', async ({ page }) => {
  await page.goto('/about')
  const main = page.getByRole('main')
  const demo = main.getByRole('link', { name: '打开 BFS', exact: true })
  await expect(demo).toBeInViewport({ ratio: 1 })
  await expect(demo).toHaveAttribute('href', '/algorithms/graph/bfs')
  await expect(main.getByRole('link', { name: '查看练习记录' })).toHaveAttribute(
    'href',
    '/practice',
  )
  await checkTargets(page)
  const details = main.locator('summary').filter({ hasText: '项目实现' })
  await details.press('Enter')
  await expect(main.getByText('数据层', { exact: true })).toBeVisible()
  await expect(main.getByText('渲染层', { exact: true })).toBeVisible()
  await details.press('Space')
  await expect(main.getByText('数据层', { exact: true })).toBeHidden()
  await main.getByRole('link', { name: '打开编辑器' }).press('Enter')
  await expect(page).toHaveURL(/\/editor$/)
})

test('窄屏和短横屏的异常页保留标题焦点和可操作的恢复入口', async ({ page, isMobile }) => {
  const main = page.getByRole('main')
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/wrong-url')
  await expect(main.getByRole('heading', { name: '页面未找到' })).toBeFocused()
  await checkTargets(page)
  await main.getByRole('link', { name: '返回首页' }).press('Enter')
  await expect(page).toHaveURL(/\/$/)
  if (isMobile) await page.setViewportSize({ width: 568, height: 320 })
  await page.goto('/algorithms/graph/missing')
  await expect(main.getByRole('heading', { name: '课程未找到' })).toBeFocused()
  await checkTargets(page)
  const demo = main.getByRole('link', { name: '打开 BFS 演示' })
  await expect(demo).toBeInViewport({ ratio: 1 })
  await demo.click()
  await expect(page).toHaveURL(/\/algorithms\/graph\/bfs$/)
})

test('组件加载失败时保留重试入口，网络恢复后可重新打开目标地址', async ({ page }) => {
  // 构建版可能先预加载再导入同一资源，保持中断直到用户主动重试。
  const aboutModule = /\/AboutView(?:\.vue|-[^/]+\.js)(?:\?.*)?$/
  await page.route(aboutModule, (route) => route.abort())
  await page.goto('/about')
  await expect(page.getByRole('heading', { name: '页面加载失败' })).toBeFocused()
  await checkTargets(page)
  await page.unroute(aboutModule)
  await page.getByRole('button', { name: '重新加载页面' }).click()
  await expect(
    page.getByRole('main').getByRole('link', { name: '打开 BFS', exact: true }),
  ).toBeVisible()
})
