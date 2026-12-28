import { expect, test } from '@playwright/test'

test('编辑器分段拖动跨过两位数再拖回，轨道不移位，预览与松手落点一致', async ({
  page,
  isMobile,
}) => {
  await page.goto('/editor')
  await page.getByRole('button', { name: '运行代码', exact: true }).click()
  const slider = page.locator('.pl__timeline input[type=range]')
  const count = page.locator('.pl__timeline output')
  await expect(count).toHaveText('1 / 102')
  await slider.scrollIntoViewIfNeeded()
  const track = async () => {
    const { x, width } = await slider.boundingBox()
    return { x, width }
  }
  const initial = await track()
  const box = await slider.boundingBox()
  const y = box.y + box.height / 2
  const touch = isMobile ? await page.context().newCDPSession(page) : null
  // 16px 滑块两端各留半径，所有落点均按按下时的轨道计算。
  // 首次移动越过触屏手势识别阈值，再双向跨过 9/10 和 99/100 帧。
  for (const index of [0, 24, 8, 9, 64, 98, 99, 98, 8, 64]) {
    const x = initial.x + 8 + ((initial.width - 16) * index) / 101
    if (touch) {
      await touch.send('Input.dispatchTouchEvent', {
        type: index === 0 ? 'touchStart' : 'touchMove',
        touchPoints: [{ x, y }],
      })
    } else {
      await page.mouse.move(x, y)
      if (index === 0) await page.mouse.down()
    }
    await expect(count).toHaveText(`${index + 1} / 102`)
    expect(await track()).toEqual(initial)
  }
  if (touch) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  else await page.mouse.up()
  await expect(slider).toHaveValue('64')
  await expect(count).toHaveText('65 / 102')
  expect(await track()).toEqual(initial)
})

for (const editor of [true, false]) {
  test(
    (editor ? '804 帧编辑器' : '堆排序工作台') + ' 短屏切换后轨道稳定且按钮可用',
    async ({ page }) => {
      await page.goto(editor ? '/editor' : '/algorithms/sort/heap-sort')
      if (editor) {
        await page
          .getByRole('textbox', { name: '代码编辑器' })
          .fill('let a=[0,1];\nfor(let i=0;i<400;i++){a[i%2]=i}')
        await page.getByRole('button', { name: '运行代码', exact: true }).click()
      }
      const bar = page.locator('.pl--docked')
      const slider = bar.locator('input[type=range]')
      const count = bar.locator('output')
      const total = editor ? 804 : 33
      const boundary = editor ? 100 : 10
      await expect(count).toHaveText('1 / ' + total)
      await page.evaluate(() => globalThis.document.fonts.ready.then(() => true))
      for (const [width, height] of [
        [320, 568],
        [480, 360],
        [560, 350],
        [568, 320],
        [360, 640],
      ]) {
        await page.setViewportSize({ width, height })
        await expect(bar.getByLabel('设置', { exact: true })).toBeInViewport({ ratio: 1 })
        if (!editor)
          await expect(bar.getByRole('button', { name: '重看本步' })).toBeInViewport({ ratio: 1 })
        await slider.evaluate((el, index) => {
          el.value = String(index)
          el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
        }, boundary - 2)
        await expect(count).toHaveText(boundary - 1 + ' / ' + total)
        const initial = await slider.boundingBox()
        expect(initial.width).toBeGreaterThan(72)
        const next = bar.getByRole('button', { name: '下一步', exact: true })
        await expect(next).toBeInViewport({ ratio: 1 })
        await next.click()
        await expect(count).toHaveText(boundary + ' / ' + total)
        expect(await slider.boundingBox()).toEqual(initial)
        expect(await bar.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
      }
    },
  )
}
