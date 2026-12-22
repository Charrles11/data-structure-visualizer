import { expect, test } from '@playwright/test'

for (const path of [
  '/algorithms/graph/bfs',
  '/algorithms/list/linked-list-insert',
  '/algorithms/sort/quick-sort-lomuto',
  '/editor',
]) {
  test(path + ' 后台暂停，未松手的预览撤销，恢复后不补交', async ({ page }) => {
    await page.goto(path)
    const button = (name) => page.getByRole('button', { name, exact: true })
    if (path === '/editor') await button('运行代码').click()
    const slider = page.getByRole('slider').first()
    const hidden = (flag) =>
      page.evaluate((value) => {
        Object.defineProperty(globalThis.document, 'hidden', { configurable: true, value })
        globalThis.document.dispatchEvent(new globalThis.Event('visibilitychange'))
      }, flag)
    await button('播放').click()
    await expect(button('暂停')).toBeVisible()
    await hidden(true)
    await hidden(false)
    await expect(button('播放')).toBeVisible({ timeout: 1800 })
    const saved = await slider.inputValue()
    await slider.dispatchEvent('pointerdown')
    await slider.evaluate((el) => {
      el.value = el.max
      el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
    })
    await expect(page.locator('.slider .preview')).toBeVisible()
    await hidden(true)
    await hidden(false)
    // 模拟浏览器恢复后补发旧落点，不能仅靠重置滑块数值通过。
    await slider.evaluate((el) => {
      el.value = el.max
      el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
    })
    await expect(page.locator('.slider .preview')).toHaveCount(0)
    await expect(slider).toHaveValue(saved)
    await slider.press('ArrowRight')
    await expect(slider).toHaveValue(String(Number(saved) + 1))
  })
}
