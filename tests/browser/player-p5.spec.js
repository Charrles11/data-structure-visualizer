import { test, expect } from '@playwright/test'
const button = (page, name) => page.getByRole('button', { name, exact: true })
for (const [name, path] of [
  ['bfs', '/algorithms/graph/bfs'],
  ['list', '/algorithms/list/linked-list-insert'],
  ['sort', '/algorithms/sort/quick-sort-lomuto'],
  ['editor', '/editor'],
]) {
  test(name + ' 切代码暂停、倍速同步、单步、回到起点和重播', async ({ page, isMobile }, info) => {
    await page.goto(path)
    if (name === 'editor') await button(page, '运行代码').click()
    const slider = page.getByRole('slider').first()
    const speed = page.getByRole('button', { name: /切换倍速/ })
    const settings = page.locator('.pl__settings summary,.player-settings summary')
    await expect(slider).toBeVisible()
    const reset = button(page, '回到起点')
    if (await reset.isEnabled()) await reset.click()
    await expect(speed).toHaveText('0.5×')
    await speed.click()
    await expect(speed).toHaveText('1×')
    await speed.click()
    await expect(speed).toHaveText('1.5×')
    await settings.click()
    await expect(page.getByLabel('播放速度')).toHaveValue('1.5')
    await page.getByLabel('播放速度').selectOption('2')
    await settings.click()
    await expect(speed).toHaveText('2×')
    await button(page, '播放').click()
    await expect(button(page, '暂停')).toBeVisible()
    if (isMobile) await button(page, '代码').tap()
    else await button(page, '暂停').click()
    await expect(button(page, '播放')).toBeVisible()
    const current = await slider.inputValue()
    await page.waitForTimeout(750)
    await expect(slider).toHaveValue(current)
    if (name === 'editor') {
      const input = page.getByRole('textbox', { name: '代码编辑器' })
      await input.press('ArrowRight')
      await expect(slider).toHaveValue(current)
    }
    await button(page, '播放').press('ArrowRight')
    await expect(slider).toHaveValue(String(Number(current) + 1))
    await button(page, '播放').press('ArrowLeft')
    await expect(slider).toHaveValue(current)
    if (globalThis.process.env.P5_EVIDENCE)
      await page.screenshot({
        path: globalThis.process.env.P5_EVIDENCE + '/' + info.project.name + '-' + name + '.png',
        animations: 'disabled',
      })
    await slider.press('End')
    await button(page, '重播').click()
    await expect(button(page, '暂停')).toBeVisible()
    await button(page, '回到起点').click()
    await expect(slider).toHaveValue('0')
    await expect(button(page, '播放')).toBeVisible()
  })
}
