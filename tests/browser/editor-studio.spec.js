import { expect, test } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const run = (page) => button(page, '运行代码').click()
const field = (page) => page.getByRole('textbox', { name: '代码编辑器' })
const output = (page) => button(page, '输出')

// 可见还须检查祖先裁切及固定底栏，单纯 toBeVisible 不能覆盖这类遮挡。
async function readable(locator) {
  await expect(locator).toBeVisible()
  await expect
    .poll(() =>
      locator.evaluate((el) => {
        const { left, right, top, bottom } = el.getBoundingClientRect()
        return [top + 2, bottom - 2].every((y) =>
          el.contains(el.ownerDocument.elementFromPoint((left + right) / 2, y)),
        )
      }),
    )
    .toBe(true)
}

test('初访只显示一条运行提示，手动展开与收拢输出不会触发执行', async ({ page, isMobile }) => {
  await page.goto('/editor')
  if (isMobile) await button(page, '结果').click()
  await expect(page.locator('.ed__blank')).toContainText('运行后')
  await expect(output(page)).toHaveAttribute('aria-expanded', 'false')
  await output(page).click()
  await expect(page.locator('.ed__log-empty')).toBeVisible()
  await output(page).click()
  await expect(page.locator('.ed__log')).toBeHidden()
  await expect(page.locator('.pl')).toHaveCount(0)
})

test('首次输出自动展开，用户收拢后回退重放不抢焦点，新运行不遗留输出', async ({ page }) => {
  await page.goto('/editor')
  await field(page).fill('let arr = [1, 2]\narr[0] = 3\nconsole.log(arr)')
  await run(page)
  await expect(output(page)).toHaveAttribute('aria-expanded', 'false')
  const slider = page.getByRole('slider')
  await slider.press('End')
  await expect(output(page)).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('.ed__log-line')).toContainText('[3,2]')
  await output(page).click()
  await slider.press('Home')
  await slider.press('End')
  await expect(output(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(slider).toBeFocused()
  if (await button(page, '代码').isVisible()) await button(page, '代码').click()
  await field(page).fill('let n = 5')
  await expect(page.getByText('代码已改，重新运行后更新结果')).toBeVisible()
  await run(page)
  await expect(output(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('.ed__log-line')).toHaveCount(0)
})

for (const [width, height] of [
  [320, 568],
  [360, 640],
  [568, 320],
  [844, 390],
  [1366, 768],
]) {
  test(`错误提示与定位、首行输出无需滚动即可阅读 ${width}×${height}`, async ({
    page,
    isMobile,
  }) => {
    test.skip(width < 901 !== isMobile, '按设备验收')
    await page.setViewportSize({ width, height })
    await page.goto('/editor')
    const code = field(page)
    await code.fill('let arr = [8, 3, 5]\nlet i = 0\narr[i] = 7\nconsole.log(arr)')
    await run(page)
    await page.getByRole('slider').press('End')
    await readable(page.locator('.ed__log-line'))
    const number = page.locator('.ed__canvas .cv__val').first()
    await readable(number)
    expect(
      await number.evaluate(
        (el) => parseFloat(globalThis.getComputedStyle(el).fontSize) * el.getScreenCTM().a,
      ),
    ).toBeGreaterThanOrEqual(11)
    await expect(page.locator('.ed__canvas .cv__ptr').first()).toBeInViewport({ ratio: 1 })
    if (isMobile) await button(page, '代码').click()
    const broken = 'let arr = [1, 2]\nlet value = ;\nconsole.log(arr)'
    await code.fill(broken)
    await run(page)
    await readable(page.locator('.ed__diagnostic p').first())
    const locate = button(page, '定位到代码')
    await readable(locate)
    await locate.click()
    await expect(code).toBeFocused()
    await expect(code).toHaveValue(broken)
    expect(await code.evaluate((el) => el.selectionStart)).toBe(broken.indexOf(';'))
  })
}

test('宽屏点按调节以 2% 为步长，边界、复位及刷新均保持', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 740 })
  await page.goto('/editor')
  const split = page.getByRole('separator')
  await button(page, '增加代码宽度').click()
  await expect(split).toHaveAttribute('aria-valuenow', '44')
  await page.reload()
  await expect(split).toHaveAttribute('aria-valuenow', '44')
  await button(page, '减少代码宽度').click()
  await expect(split).toHaveAttribute('aria-valuenow', '42')
  await split.press('Home')
  await expect(button(page, '减少代码宽度')).toBeDisabled()
  await split.press('End')
  await expect(button(page, '增加代码宽度')).toBeDisabled()
  await button(page, '并排').click()
  await expect(split).toHaveAttribute('aria-valuenow', '42')
})

test('减动下快速开合输出，键盘滚动日志不会误触播放器', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/editor')
  await field(page).fill('for (let i=0; i<10; i++) console.log(i)')
  await run(page)
  await page.getByRole('slider').press('End')
  const frame = page.locator('.pl output')
  const last = await frame.textContent()
  await output(page).evaluate((el) => {
    for (let i = 0; i < 6; i++) el.click()
  })
  const log = page.getByRole('region', { name: '执行输出' })
  await expect(log).toBeVisible()
  await expect(log).toHaveCSS('animation-name', 'none')
  await log.press('ArrowLeft')
  expect(await frame.textContent()).toBe(last)
  await log.press('Space')
  expect(await frame.textContent()).toBe(last)
  await expect(button(page, '暂停')).toHaveCount(0)
})

test('小横屏的三节点改线可直接读完，说明、指针变化和图形互不遮挡', async ({ page, isMobile }) => {
  test.skip(!isMobile, '触屏横屏')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/editor')
  await page.getByLabel('选择示例').selectOption('linked-insert')
  await run(page)
  const slider = page.getByRole('slider')
  for (let i = 0; i < 3; i++) await slider.press('ArrowRight')
  for (const [width, height] of [
    [540, 320],
    [568, 320],
    [640, 360],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    const viewport = page.locator('.ed__diagram .cvw')
    await expect
      .poll(() => viewport.evaluate((el) => el.scrollWidth - el.clientWidth))
      .toBeLessThanOrEqual(1)
    const desc = await page.locator('.ed__desc').boundingBox()
    const delta = await page.locator('.ed__delta').boundingBox()
    expect(desc.y + desc.height).toBeLessThanOrEqual(delta.y)
    await expect(viewport.locator('.cv__val')).toHaveText(['10', '20', '30'])
    const box = await viewport.boundingBox()
    for (const label of await viewport.locator('.cv__val, .cv__ptr').all()) {
      const item = await label.boundingBox()
      expect(item.x).toBeGreaterThanOrEqual(box.x)
      expect(item.x + item.width).toBeLessThanOrEqual(box.x + box.width)
      expect(item.y + item.height).toBeLessThanOrEqual(box.y + box.height)
    }
  }
})
