import { expect, test } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const layouts = [
  ['代码优先', 0.7],
  ['画布优先', 0.3],
  ['并排', 0.42],
]

async function checkSplit(page, name, share) {
  await button(page, name).click()
  await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.ed__main')).not.toHaveClass(/ed__main--animating/)
  const [left, right] = await page
    .locator('.ed__pane')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))
  expect(left / (left + right)).toBeCloseTo(share, 2)
  expect(
    await page
      .locator('.ed__main,.ed__file')
      .evaluateAll((els) => els.every((el) => el.scrollWidth <= el.clientWidth + 1)),
  ).toBe(true)
}

test('手动布局切换保留源码、反向选区与原生撤销记录', async ({ page, isMobile }) => {
  test.skip(isMobile, '桌面分栏')
  await page.goto('/editor')
  const input = page.locator('.ed__ta')
  const original = await input.inputValue()
  await input.focus()
  await input.press('Control+End')
  await page.keyboard.insertText(' // test')
  await input.evaluate((el) => el.setSelectionRange(9, 18, 'backward'))
  for (const [name, share] of layouts) {
    await checkSplit(page, name, share)
    await expect(input).toBeFocused()
    await expect(input).toHaveValue(original + ' // test')
    expect(
      await input.evaluate((el) => [el.selectionStart, el.selectionEnd, el.selectionDirection]),
    ).toEqual([9, 18, 'backward'])
  }
  await input.press('ControlOrMeta+z')
  await expect(input).toHaveValue(original)
})

test('保持当前执行行、帧、倍速和缩放后的画布中心', async ({ page, isMobile }) => {
  test.skip(isMobile, '桌面分栏')
  await page.goto('/editor')
  await button(page, '运行代码').click()
  await page.getByRole('slider').press('ArrowRight')
  const rate = page.locator('.timeline-action.rate')
  await expect(rate).toHaveText('0.5×')
  await rate.click()
  await expect(rate).toHaveText('1×')
  await rate.click()
  await button(page, '放大图形').click()
  const view = page.locator('.cvw')
  await view.evaluate((el) => {
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2 + 30
    el.scrollTop = (el.scrollHeight - el.clientHeight) / 2 - 20
  })
  const position = () =>
    view.evaluate((el) => [
      el.scrollLeft + el.clientWidth / 2,
      el.scrollTop + el.clientHeight / 2,
      el.scrollWidth,
      el.scrollHeight,
    ])
  const initial = await position()
  const line = await page.locator('.ed__row.is-on').textContent()
  for (const [name, share] of layouts) {
    await checkSplit(page, name, share)
    await expect(page.locator('.pl output')).toHaveText('2 / 102')
    await expect(page.locator('.ed__row.is-on')).toHaveText(line)
    await expect(page.locator('.timeline-action.rate')).toHaveText('1.5×')
    await expect(button(page, '还原图形')).toHaveAttribute('aria-pressed', 'true')
    const now = await position()
    for (const [i, value] of now.entries())
      expect(Math.abs(value - initial[i])).toBeLessThanOrEqual(2)
  }
  // The wider layout clamps the left edge. Returning restores the chosen offset.
  await checkSplit(page, '代码优先', 0.7)
  await view.evaluate((el) => {
    el.scrollLeft = 15
    el.scrollTop = 25
  })
  await checkSplit(page, '画布优先', 0.3)
  await checkSplit(page, '代码优先', 0.7)
  expect(await view.evaluate((el) => [el.scrollLeft, el.scrollTop])).toEqual([15, 25])
  await button(page, '还原图形').click()
  await page.setViewportSize({ width: 901, height: 720 })
  for (const [name, share] of layouts) await checkSplit(page, name, share)
})

test('窄屏仍使用代码与结果页签，回到桌面保留布局', async ({ page, isMobile }) => {
  await page.goto('/editor')
  if (!isMobile) {
    await button(page, '画布优先').press('Enter')
    await page.setViewportSize({ width: 900, height: 720 })
  }
  await expect(page.getByRole('group', { name: '编辑器布局' })).toHaveCount(0)
  await button(page, '运行代码').click()
  await expect(page.locator('.ed__pane--viz')).toBeVisible()
  await button(page, '代码').click()
  await expect(page.locator('.ed__ta')).toBeVisible()
  await button(page, '结果').click()
  await expect(page.locator('.ed__pane--viz')).toBeVisible()
  if (!isMobile) {
    await page.setViewportSize({ width: 1280, height: 720 })
    await expect(button(page, '画布优先')).toHaveAttribute('aria-pressed', 'true')
  }
})
