import { expect, test } from '@playwright/test'
import { openData } from './open-data.js'
async function seek(page, frame) {
  await page.locator('.pl .slider input').evaluate((el, n) => {
    el.value = String(n - 1)
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, frame)
}
const byButton = (page, name) => page.getByRole('button', { name, exact: true })
for (const width of [1366, 1440]) {
  test('桌面首屏与全屏保留分栏及进度 ' + width, async ({ page, isMobile }) => {
    test.skip(isMobile, '桌面布局')
    const height = width === 1366 ? 768 : 900
    await page.setViewportSize({ width, height })
    await page.goto('/algorithms/sort/bubble-sort')
    await seek(page, 18)
    const split = page.getByRole('separator', { name: '调整画布和代码宽度' })
    await split.press('ArrowRight')
    await expect(split).toHaveAttribute('aria-valuenow', '57')
    await expect(page.locator('.pl output')).toHaveText('18 / 24')
    for (const selector of [
      '.wb__title',
      '.wb__canvas',
      '.cp__line.is-on',
      '.values',
      '.wb__desc',
      '.pl__btn--play',
    ]) {
      const box = await page.locator(selector).boundingBox()
      expect(box?.y, selector).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height, selector).toBeLessThanOrEqual(height)
    }
    const left = await page.locator('.wb__canvas').boundingBox()
    const right = await page.locator('.wb__code').boundingBox()
    const detail = await page.locator('.wb__step').boundingBox()
    expect(detail.width).toBeGreaterThan(left.width + right.width)
    expect(detail.y).toBeGreaterThanOrEqual(right.y + right.height - 1)
    await byButton(page, '工作台全屏').click()
    await expect(page.locator('[data-workbench-stage]:fullscreen')).toHaveCount(1)
    await byButton(page, '退出全屏').click()
    await expect(page.locator(':fullscreen')).toHaveCount(0)
    await expect(split).toHaveAttribute('aria-valuenow', '57')
    await expect(page.locator('.pl output')).toHaveText('18 / 24')
    const grip = await split.boundingBox()
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
    await page.mouse.down()
    await page.mouse.move(grip.x - 70, grip.y + grip.height / 2)
    await page.mouse.up()
    expect(Number(await split.getAttribute('aria-valuenow'))).toBeLessThan(55)
    await split.press('Enter')
    await expect(split).toHaveAttribute('aria-valuenow', '55')
    await byButton(page, '扩大画布').click()
    await expect(page.locator('.wb__code')).toBeHidden()
    await byButton(page, '还原布局').click()
    await expect(page.locator('.wb__code')).toBeVisible()
    expect(
      await page.evaluate(() => globalThis.document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
  })
}
test('行定位不静默回绕，返回位置独立于单步', async ({ page, isMobile }) => {
  test.skip(isMobile, '桌面执行栏')
  await page.goto('/algorithms/sort/bubble-sort')
  await seek(page, 18)
  const swap = page.locator('.cp__line').filter({ hasText: 'swap(' }).first()
  for (const n of [19, 20, 20]) {
    await swap.click()
    await expect(page.locator('.pl output')).toHaveText(n + ' / 24')
  }
  await expect(page.getByText('已到本行最后一次执行')).toBeVisible()
  await byButton(page, '回到首次').click()
  await expect(page.locator('.pl output')).toHaveText('2 / 24')
  await byButton(page, '下次执行').click()
  await byButton(page, '上次执行').click()
  await expect(page.locator('.pl output')).toHaveText('2 / 24')
  await byButton(page, '返回第 18 帧').click()
  await expect(page.locator('.pl output')).toHaveText('18 / 24')
  await swap.click()
  await page.keyboard.press('ArrowRight')
  await expect(swap).not.toBeFocused()
  await expect(page.locator('.pl output')).toHaveText('20 / 24')
})
test('自定义冒泡交换帧在分栏、单步和重看后保持一致', async ({ page, isMobile }) => {
  test.skip(isMobile, '桌面联调')
  await page.goto('/algorithms/sort/bubble-sort')
  await openData(page)
  await page.getByLabel('输入演示数据').fill('49,38,65,13,27')
  await byButton(page, '创建').click()
  await seek(page, 3)
  await expect(page.locator('.wb__desc')).toContainText('A[2] = 65 > A[3] = 13')
  await expect(page.locator('.cp__line.is-on')).toContainText('swap(')
  const values = page.locator('.values')
  const before = await values.textContent()
  await byButton(page, '上一步').click()
  await byButton(page, '下一步').click()
  await byButton(page, '重看本步').click()
  await expect(values).toHaveText(before)
  await page.setViewportSize({ width: 780, height: 760 })
  await expect(page.locator('.wb__pane .wb__desc')).toBeVisible()
  await byButton(page, '代码').click()
  await expect(page.locator('.cp__line.is-on')).toContainText('swap(')
  await page.setViewportSize({ width: 1366, height: 768 })
  await expect(page.locator('#workbench-detail .wb__desc')).toContainText('A[2] = 65')
})
test('BFS 首屏与全屏共用原播放器', async ({ page, isMobile }) => {
  test.skip(isMobile, '桌面布局')
  await page.goto('/algorithms/graph/bfs')
  await byButton(page, '下一步').click()
  await expect(page.locator('#bfs-detail .step-explanation')).toBeInViewport()
  await expect(page.locator('.current-code')).toBeInViewport()
  await expect(page.locator('.player')).toHaveCount(1)
  await byButton(page, '工作台全屏').click()
  await byButton(page, '退出全屏').click()
  await expect(page.locator('output[for=step-cursor]')).toHaveText('1 / 26')
})
