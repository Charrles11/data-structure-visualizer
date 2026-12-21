import { expect, test } from '@playwright/test'

test('编辑器分段拖动跨过两位数再拖回，轨道不移位，预览与松手落点一致', async ({
  page,
  isMobile,
}) => {
  await page.goto('/editor')
  await page.getByRole('button', { name: '运行代码', exact: true }).click()
  const slider = page.locator('.pl__timeline input')
  const count = page.locator('.pl__timeline output')
  await expect(count).toHaveText('1 / 81')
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
  for (const index of [0, 8, 9, 64, 8, 64]) {
    const x = initial.x + 8 + ((initial.width - 16) * index) / 80
    if (touch) {
      await touch.send('Input.dispatchTouchEvent', {
        type: index === 0 ? 'touchStart' : 'touchMove',
        touchPoints: [{ x, y }],
      })
    } else {
      await page.mouse.move(x, y)
      if (index === 0) await page.mouse.down()
    }
    await expect(count).toHaveText(`${index + 1} / 81`)
    expect(await track()).toEqual(initial)
  }
  if (touch) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  else await page.mouse.up()
  await expect(slider).toHaveValue('64')
  await expect(count).toHaveText('65 / 81')
  expect(await track()).toEqual(initial)
})
