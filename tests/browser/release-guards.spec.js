import { test, expect } from '@playwright/test'
import { openData } from './open-data.js'

for (const failure of ['404', '断网'])
  test('入口脚本' + failure + '可保留原地址和记录手动重试', async ({ page }) => {
    const path = '/algorithms/graph/bfs?step=7'
    // 保持故障直到手动恢复。避免浏览器内部重发或自动重试抢在断言之前成功。
    const entry = /\/assets\/index-[^/]+\.js$/
    let unavailable = true
    let failures = 0
    let navigations = 0
    await page.route(entry, (r) => {
      if (!unavailable) return r.continue()
      failures++
      return failure === '断网'
        ? r.abort('internetdisconnected')
        : r.fulfill({ status: 404, body: '' })
    })
    await page.route('**/algorithms/graph/bfs*', (r) => {
      if (r.request().isNavigationRequest()) navigations++
      else if (unavailable) return r.abort('internetdisconnected')
      return r.continue()
    })
    await page.goto(path)
    expect(failures).toBeGreaterThan(0)
    const panel = page.locator('#boot-fallback')
    await expect(panel).toBeVisible()
    await expect(panel.getByRole('link')).toHaveAttribute('href', '/')
    await page.evaluate(() => globalThis.localStorage.setItem('release-check', 'changed'))
    await expect(panel).toContainText('暂时无法连接', { timeout: 8000 })
    expect(navigations).toBe(1)
    unavailable = false
    await panel.getByRole('button').click()
    await expect(page.locator('#step-cursor')).toHaveValue('7')
    await expect(panel).toHaveCount(0)
    await expect(page).toHaveURL(path)
    expect(navigations).toBe(2)
    expect(await page.evaluate(() => globalThis.localStorage.getItem('release-check'))).toBe(
      'changed',
    )
  })

test('入口延迟可提示，恢复时撤销超时提示', async ({ page }) => {
  let release
  const slow = new Promise((resolve) => {
    release = resolve
  })
  await page.route(/\/assets\/index-[^/]+\.js$/, async (r) => {
    await slow
    await r.continue()
  })
  try {
    await page.goto('/', { waitUntil: 'commit' })
    await expect(page.locator('#boot-status')).toBeVisible()
    await expect(page.locator('#boot-fallback')).toBeVisible({ timeout: 16000 })
  } finally {
    release()
  }
  await expect(page.locator('[data-lesson="linked-list-insert"]')).toBeVisible()
  await expect(page.locator('#boot-fallback')).toHaveCount(0)
})

test('深链接与缺失资源采用不同回退策略', async ({ request }) => {
  const html = await request.get('/algorithms/graph/bfs?step=7')
  expect(html.status()).toBe(200)
  expect(html.headers()['cache-control']).toContain('no-cache')
  for (const accept of ['*/*', 'text/html']) {
    const missing = await request.get('/assets/missing-entry.js', { headers: { accept } })
    expect(missing.status()).toBe(404)
    expect(await missing.text()).not.toContain('id="app"')
  }
})
for (const course of ['tree/tree-avl', 'sort/heap-sort']) {
  test(course + ' 超过 int 边界保留现有演示并允许修正', async ({ page }) => {
    if (course === 'tree/tree-avl') await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('/algorithms/' + course)
    const slider = page.locator('.pl input[type=range]')
    await slider.press('End')
    const last = await slider.inputValue()
    await openData(page)
    const input = page.getByLabel('输入演示数据')
    const create = page.getByRole('button', { name: '创建', exact: true })
    for (const value of ['2147483648', '-2147483649']) {
      await input.fill('1,' + value)
      await create.click()
      await expect(page.locator('#demo-data-error')).toContainText(
        '第 2 项超出教学代码的 32 位整数范围',
      )
      await expect(input).toBeFocused()
      await expect(page.locator('#demo-data-error')).toBeInViewport({ ratio: 1 })
      await expect(slider).toHaveValue(last)
    }
    await input.fill('-2147483648,2147483647')
    await create.click()
    await expect(page.locator('#demo-data-error')).toHaveCount(0)
    await expect(slider).not.toHaveValue(last)
  })
}
