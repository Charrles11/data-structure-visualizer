import { test, expect } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
for (const path of ['graph/bfs', 'list/linked-list-insert', 'sort/bubble-sort']) {
  test(path + ' 简介正文可见，阅读时暂停，仅原先播放中才恢复', async ({ page }) => {
    await page.goto('/algorithms/' + path)
    const step = page.locator(path === 'graph/bfs' ? '#step-cursor' : '.pl .slider input')
    const intro = button(page, '算法简介')
    const popup = page.getByRole('dialog', { name: '算法简介' })
    const inputLabel = await button(
      page,
      path === 'graph/bfs' ? '自定义输入' : '自定义数据',
    ).innerText()
    await intro.click()
    await expect(popup).toContainText('打开「' + inputLabel.trim() + '」')
    const paragraph = popup.locator('p').first()
    await expect(paragraph).toBeVisible()
    if (path === 'graph/bfs') await expect(paragraph).toContainText('用队列一层层扩展')
    await expect(paragraph).toHaveCSS('clip-path', 'none')
    const bounds = await paragraph.boundingBox()
    expect(bounds.width).toBeGreaterThan(180)
    expect(bounds.height).toBeGreaterThan(15)
    await page.keyboard.press('Escape')
    await expect(intro).toBeFocused()
    await expect(button(page, '播放')).toBeVisible()
    await page.clock.install()
    await button(page, '播放').click()
    await intro.click()
    await expect(popup).toBeVisible()
    const paused = await step.inputValue()
    await page.clock.fastForward(5000)
    await expect(step).toHaveValue(paused)
    await button(page, '返回演示').click()
    await expect(button(page, '暂停')).toBeVisible()
    await page.clock.fastForward(5000)
    await expect(step).not.toHaveValue(paused)
    await button(page, '暂停').click()
  })
}
