import { expect, test } from '@playwright/test'

const preferenceKey = 'tuzhan.editorSplit.v1'
const wide = { width: 1366, height: 768 }
const narrow = { width: 360, height: 640 }
const splitOf = (page) => page.getByRole('separator', { name: '调整代码和画布宽度' })
const stored = (page) => page.evaluate((key) => localStorage.getItem(key), preferenceKey)

async function expectShare(page, value) {
  await expect(splitOf(page)).toHaveAttribute('aria-valuenow', String(value))
  expect(await stored(page)).toBe(String(value))
}

const widths = (page) =>
  page
    .locator('.ed__pane')
    .evaluateAll((panes) => panes.map((pane) => pane.getBoundingClientRect().width))

async function startDrag(page, target) {
  const box = await splitOf(page).boundingBox()
  const [code, view] = await widths(page)
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + ((code + view) * target) / 100 - code, y, { steps: 6 })
}

test('编辑器拖动只在释放时写入，刷新恢复实际栏宽，双击复位', async ({ page }) => {
  await page.setViewportSize(wide)
  await page.goto('/editor')
  const split = splitOf(page)
  await expect(split).toHaveAttribute('aria-valuenow', '42')
  await startDrag(page, 53)
  await expect(split).toHaveAttribute('aria-valuenow', '53')
  expect(await stored(page)).toBeNull()
  await page.mouse.up()
  await expectShare(page, 53)
  await page.reload()
  await expectShare(page, 53)
  await page.setViewportSize(narrow)
  await expect(page.getByRole('group', { name: '代码实验视图' })).toBeVisible()
  await page.setViewportSize(wide)
  await expectShare(page, 53)
  const [code, view] = await widths(page)
  expect(Math.round((100 * code) / (code + view))).toBe(53)
  await split.dblclick()
  await page.reload()
  await expectShare(page, 42)
})

test('编辑器键盘调整、边界和复位即时保存，未完成的拖动遇到窄屏不会覆盖偏好', async ({ page }) => {
  await page.setViewportSize(wide)
  await page.goto('/editor')
  const split = splitOf(page)
  for (const [key, share] of [
    ['Home', 28],
    ['ArrowLeft', 28],
    ['End', 72],
    ['ArrowRight', 72],
    ['Enter', 42],
    ['ArrowLeft', 40],
  ]) {
    await split.press(key)
    await expectShare(page, share)
  }
  await startDrag(page, 50)
  await expect(split).toHaveAttribute('aria-valuenow', '50')
  await page.setViewportSize(narrow)
  await expect(page.getByRole('group', { name: '代码实验视图' })).toBeVisible()
  await page.mouse.up()
  await page.setViewportSize(wide)
  await expectShare(page, 40)
  await page.reload()
  await expectShare(page, 40)
})

test('编辑器切换预设后窄屏刷新与代码结果切换均保留宽屏偏好', async ({ page, isMobile }) => {
  await page.setViewportSize(wide)
  await page.goto('/editor')
  const preset = page.getByRole('button', { name: '画布优先', exact: true })
  if (isMobile) await preset.tap()
  else await preset.click()
  await expectShare(page, 30)
  await page.setViewportSize(narrow)
  await page.reload()
  const tabs = page.getByRole('group', { name: '代码实验视图' })
  await expect(tabs).toBeVisible()
  await expect(splitOf(page)).toHaveCount(0)
  for (const name of ['结果', '代码']) {
    const tab = tabs.getByRole('button', { name, exact: true })
    if (isMobile) await tab.tap()
    else await tab.click()
    await expect(tab).toHaveAttribute('aria-pressed', 'true')
    expect(await stored(page)).toBe('30')
  }
  await page.setViewportSize(wide)
  await expectShare(page, 30)
  await expect(preset).toHaveAttribute('aria-pressed', 'true')
})

test.describe('触屏调整编辑器分栏', () => {
  test.use({ hasTouch: true })

  test('系统取消手势时撤回临时宽度，再次拖动松手正常保存', async ({ page }) => {
    await page.setViewportSize(wide)
    await page.goto('/editor')
    const split = splitOf(page)
    await split.press('ArrowRight')
    const touch = await page.context().newCDPSession(page)
    for (const type of ['touchCancel', 'touchEnd']) {
      const box = await split.boundingBox()
      const x = box.x + box.width / 2
      const y = box.y + box.height / 2
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x + 160, y }],
      })
      await expect(split).not.toHaveAttribute('aria-valuenow', '44')
      const moved = Number(await split.getAttribute('aria-valuenow'))
      expect(await stored(page)).toBe('44')
      await touch.send('Input.dispatchTouchEvent', { type, touchPoints: [] })
      await expectShare(page, type === 'touchCancel' ? 44 : moved)
    }
    await touch.detach()
  })
})

test('编辑器损坏和越界偏好回退默认值，下一次手动调整可重新保存', async ({ page }) => {
  await page.setViewportSize(wide)
  await page.goto('/editor')
  const split = splitOf(page)
  for (const raw of ['坏值', '27', '73', '52.5', '0x30']) {
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [preferenceKey, raw])
    await page.reload()
    await expect(split).toHaveAttribute('aria-valuenow', '42')
  }
  await split.press('ArrowRight')
  await expectShare(page, 44)
})

test('编辑器无法访问浏览器存储时仍能调整栏宽与运行代码', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      get() {
        throw new DOMException('storage is blocked', 'SecurityError')
      },
    })
  })
  await page.setViewportSize(wide)
  await page.goto('/editor')
  const split = splitOf(page)
  await expect(split).toHaveAttribute('aria-valuenow', '42')
  await split.press('ArrowRight')
  await expect(split).toHaveAttribute('aria-valuenow', '44')
  await page.getByRole('button', { name: '运行代码' }).click()
  await expect(page.locator('.pl output')).toHaveText('1 / 102')
})
