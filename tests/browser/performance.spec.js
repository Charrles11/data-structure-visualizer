import { test, expect } from '@playwright/test'

test('首页按需加载课程，快捷菜单关闭后释放候选列表', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.catalog__course')).toHaveCount(60)
  const resources = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter((r) => r.name.endsWith('.js'))
      .map((r) => [r.name, r.decodedBodySize]),
  )
  expect(resources.length).toBeGreaterThan(0)
  expect(resources.map(([url]) => url).join(' ')).not.toMatch(
    /\/(PlayerControls|WorkbenchView|EditorView)-/,
  )
  const size = resources.reduce((sum, [, bytes]) => sum + bytes, 0)
  expect(size).toBeGreaterThan(0)
  expect(size).toBeLessThan(260000)
  const list = page.locator('#cmd-list')
  await expect(list).toHaveCount(0)
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Control+k')
    await expect(list.locator('li')).toHaveCount(65)
    await page.getByRole('combobox', { name: '搜索课程和操作' }).fill('bfs')
    await expect(list).toContainText('广度优先')
    await page.keyboard.press('Escape')
    await expect(list).toHaveCount(0)
  }
})
for (const path of ['/algorithms/list/linked-list-insert', '/editor', '/algorithms/graph/bfs']) {
  test(path + ' 打开快捷菜单同步暂停，关闭后可继续单步', async ({ page }) => {
    await page.goto(path)
    const button = (name) => page.getByRole('button', { name, exact: true })
    if (path === '/editor') await button('运行代码').click()
    const slider = page.locator('#step-cursor,.pl input[type=range]').first()
    await button('播放').click()
    await expect(button('暂停')).toBeVisible()
    await page.keyboard.press('Control+k')
    const dialog = page.locator('dialog.commands')
    await expect(dialog).toBeVisible()
    const index = Number(await slider.inputValue())
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(button('播放')).toBeVisible()
    await button('下一步').click()
    await expect(slider).toHaveValue(String(index + 1))
  })
}
