import { expect, test } from '@playwright/test'

for (const [name, path, expectedMax, offset] of [
  ['editor', '/editor', 102, 1],
  ['bfs', '/algorithms/graph/bfs', 26, 0],
]) {
  test(`${name} 长轨迹可输入帧号，越界收敛且不写入额外记录`, async ({ page }) => {
    await page.goto(path)
    if (name === 'editor') await page.getByRole('button', { name: '运行代码', exact: true }).click()
    const field = page.getByRole('spinbutton', { name: '跳转到帧' })
    await expect(field).toHaveValue(String(offset))
    await field.fill(String(expectedMax + 20))
    await expect(page.locator('.frame-range')).toBeVisible()
    await field.press('Enter')
    await expect(field).toHaveValue(String(expectedMax))
    await expect(page.locator('output').first()).toContainText(` / ${expectedMax}`)
    await field.fill(String(offset - 1))
    await field.press('Enter')
    await expect(field).toHaveValue(String(offset))
  })

  test(`${name} 播放中编辑帧号会暂停，确认后保持暂停，取消恢复当前位置`, async ({ page }) => {
    await page.goto(path)
    if (name === 'editor') await page.getByRole('button', { name: '运行代码', exact: true }).click()
    const field = page.getByRole('spinbutton', { name: '跳转到帧' })
    const play = page.getByRole('button', { name: '播放', exact: true })
    await play.click()
    await field.fill('23')
    await expect(play).toBeVisible()
    await page.waitForTimeout(1800)
    await expect(field).toHaveValue('23')
    await field.press('Enter')
    await expect(page.locator('.frame-jump output')).toContainText('23 /')
    await expect(play).toBeVisible()
    await field.fill('10')
    await field.press('Escape')
    await expect(field).toHaveValue('23')
    await field.blur()
    await expect(page.locator('.frame-jump output')).toContainText('23 /')
  })
}
