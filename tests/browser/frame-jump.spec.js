import { expect, test } from '@playwright/test'

for (const [name, path, expectedMax, offset] of [
  ['editor', '/editor', 81, 1],
  ['bfs', '/algorithms/graph/bfs', 26, 0],
]) {
  test(`${name} 长轨迹可输入帧号，越界收敛且不写入额外记录`, async ({ page }) => {
    await page.goto(path)
    if (name === 'editor') await page.getByRole('button', { name: '运行代码', exact: true }).click()
    const field = page.getByRole('spinbutton', { name: '跳转到帧' })
    await expect(field).toHaveValue(String(offset))
    await field.fill(String(expectedMax + 20))
    await field.press('Enter')
    await expect(field).toHaveValue(String(expectedMax))
    await expect(page.locator('output').first()).toContainText(` / ${expectedMax}`)
    await field.fill(String(offset - 1))
    await field.press('Enter')
    await expect(field).toHaveValue(String(offset))
  })
}
