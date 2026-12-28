import { expect, test } from '@playwright/test'
import { openData } from './open-data.js'

const bubble = '/algorithms/sort/bubble-sort'
const button = (p, name) => p.getByRole('button', { name, exact: true })
const seek = (p, n) =>
  p
    .getByRole('slider')
    .first()
    .evaluate((input, frame) => {
      input.value = String(frame - 1)
      input.dispatchEvent(new Event('change', { bubbles: true }))
    }, n)
test('冒泡 · 默认画面完整，放大与前后对照保留位置和重复值身份', async ({ page, isMobile }) => {
  await page.goto(bubble)
  await seek(page, 14)
  const chart = page.locator('.cvw')
  await expect(page.locator('.wb__desc')).toContainText('交换前')
  await expect(page.locator('.wb__diff')).toHaveCount(0)
  if (!isMobile) {
    await expect(page.locator('.side')).toBeHidden()
    await expect(page.locator('.cp__line.is-on')).toContainText('swap(')
    await button(page, '扩大画布').click()
    await expect(page.locator('.wb__code')).toBeHidden()
    await button(page, '还原布局').click()
    await expect(page.locator('.wb__code')).toBeVisible()
  } else {
    await page.setViewportSize({ width: 320, height: 568 })
  }
  await expect
    .poll(() => chart.evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBeLessThanOrEqual(1)
  await expect(page.locator('.cv__barnum')).toHaveCount(8)
  await expect(page.locator('.cv__barnum').last()).toBeInViewport({ ratio: 0.98 })
  await button(page, '前后对照').click()
  const rows = page.locator('.bubble-compare tbody tr')
  await expect(rows).toHaveCount(2)
  for (const [index, ids] of [
    [0, ['2', '7']],
    [1, ['7', '2']],
  ]) {
    const row = rows.nth(index)
    await expect(row.locator('td').nth(1)).toHaveAttribute('data-element', '0')
    for (const [i, id] of ids.entries())
      await expect(row.locator('td').nth(i + 4)).toHaveAttribute('data-element', id)
  }
  await button(page, '上一步').click()
  await expect(rows.last().locator('th')).toHaveText('第 13 帧')
  await button(page, '下一步').click()
  await button(page, isMobile ? '画布' : '返回代码').click()
  await expect(page.locator('.pl output')).toHaveText('14 / 24')
  await expect(page.locator('.wb__desc')).toBeInViewport({ ratio: 0.98 })
  await button(page, '下一步').click()
  await expect(page.locator('.pl output')).toHaveText('15 / 24')
})
test('冒泡 · 减少动效仍能核对相等项与起始帧，对照不劫持方向键', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(bubble)
  await page.getByLabel('演示模式').selectOption('detail')
  await openData(page)
  await page.getByLabel('输入演示数据').fill('4,4,1')
  await button(page, '创建').click()
  await button(page, '自定义数据').click()
  await seek(page, 1)
  await button(page, '前后对照').click()
  const rows = page.locator('.bubble-compare tbody tr')
  await expect(rows).toHaveCount(1)
  await button(page, '下一步').click()
  await expect(page.locator('.bubble-compare')).toContainText('相等，保持原顺序')
  await page.getByRole('region', { name: '数组快照' }).press('ArrowRight')
  await expect(rows.last().locator('th')).toHaveText('第 2 帧')
})
