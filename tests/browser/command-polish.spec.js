import { expect, test } from '@playwright/test'

const search = (page) => page.getByRole('button', { name: '搜索课程和操作' })
const menu = (page) => page.getByRole('dialog', { name: '课程和快捷操作' })
const box = (page) => menu(page).getByRole('combobox')
const options = (page) => menu(page).getByRole('option')

test('全局搜索 · 空结果清空后回到首项，关闭后焦点回原位', async ({ page }) => {
  await page.goto('/practice')
  await search(page).click()
  await expect(box(page)).toBeFocused()
  await box(page).press('ArrowUp')
  await expect(options(page).last()).toBeInViewport()
  await box(page).fill('查无此课')
  await expect(menu(page).getByRole('status')).toContainText('没有匹配')
  await expect(box(page)).not.toHaveAttribute('aria-activedescendant')
  await box(page).press('Enter')
  await menu(page).getByRole('button', { name: '清空搜索' }).click()
  await expect(box(page)).toBeFocused()
  await expect(box(page)).toHaveValue('')
  await expect(options(page)).toHaveCount(65)
  await expect(options(page).first()).toBeInViewport()
  await expect(options(page).first()).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Escape')
  await expect(search(page)).toBeFocused()
  await expect(page.locator('#cmd-list')).toHaveCount(0)
})

test('全局搜索 · 组合输入期间方向键和回车交给输入法，选课后打开对应课程', async ({ page }) => {
  await page.goto('/')
  const catalog = page.getByLabel('搜索算法')
  await catalog.focus()
  await page.keyboard.press('Control+k')
  await expect(box(page)).toBeFocused()
  for (const key of ['ArrowDown', 'Enter']) {
    const accepted = await box(page).evaluate(
      (input, key) =>
        input.dispatchEvent(
          new globalThis.KeyboardEvent('keydown', {
            key,
            isComposing: true,
            bubbles: true,
            cancelable: true,
          }),
        ),
      key,
    )
    expect(accepted).toBe(true)
  }
  await expect(options(page).first()).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Control+k')
  await expect(catalog).toBeFocused()
  await page.keyboard.press('Control+k')
  await box(page).fill('bfs')
  await expect(options(page).first()).toContainText('广度优先')
  await box(page).press('Enter')
  await expect(page).toHaveURL(/\/algorithms\/graph\/bfs/)
  await expect(menu(page)).toBeHidden()
})

test('全局搜索 · 窄屏点按、横屏滚动与减动', async ({ page }, { project }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/practice')
  const hit = async (locator) => (project.use.hasTouch ? locator.tap() : locator.click())
  const target = async (button) => {
    const { width, height } = await button.boundingBox()
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44)
  }
  await target(search(page))
  await hit(search(page))
  await box(page).fill('排序')
  const close = menu(page).getByRole('button', { name: '关闭' })
  await target(close)
  await target(menu(page).getByRole('button', { name: '清空搜索' }))
  await expect(menu(page)).toHaveCSS('animation-name', 'none')
  await page.setViewportSize({ width: 568, height: 280 })
  await expect(box(page)).toHaveValue('排序')
  await box(page).press('ArrowUp')
  await expect(options(page).last()).toBeInViewport({ ratio: 0.99 })
  await expect(close).toBeInViewport({ ratio: 0.99 })
  await expect(menu(page)).toBeInViewport({ ratio: 0.99 })
  await hit(close)
  await expect(search(page)).toBeFocused()
})

test('全局搜索 · 站内减动独立生效，点外部退出不改变偏好', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/practice')
  await search(page).click()
  await box(page).fill('减少动画')
  await box(page).press('Enter')
  await search(page).click()
  await expect(menu(page)).toHaveCSS('animation-name', 'none')
  await expect(menu(page)).toContainText('恢复动画')
  await page.mouse.click(3, 3)
  await expect(search(page)).toBeFocused()
  await page.keyboard.press('Control+k')
  await box(page).fill('恢复动画')
  await box(page).press('Enter')
  await expect(menu(page)).toBeHidden()
})
