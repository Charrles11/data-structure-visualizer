import { expect, test } from '@playwright/test'
import { openData } from './open-data.js'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const tree = (page, i) => page.locator('[data-heap-index="' + i + '"]')
const item = (page, i) => page.locator('[data-array-index="' + i + '"]')
async function seek(page, index) {
  await page.getByRole('slider').evaluate((el, i) => {
    el.value = String(i)
    el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
  }, index)
}
async function capture(page, info, label) {
  if (process.env.C6_SCREENSHOTS)
    await page.screenshot({
      path: process.env.C6_SCREENSHOTS + '/' + info.project.name + '-' + label + '.png',
    })
}
test.beforeEach(async ({ page }) => {
  await page.goto('/algorithms/sort/heap-sort')
  await expect(page.locator('.heap-size')).toHaveText('有效堆 8 / 8')
})
test('树与数组双向选择，交换后按元素身份跟随', async ({ page }, info) => {
  await seek(page, 9)
  await item(page, 2).click()
  await expect(tree(page, 2)).toHaveAttribute('aria-pressed', 'true')
  await capture(page, info, 'linked')
  await tree(page, 0).press('Enter')
  await expect(item(page, 0)).toHaveAttribute('aria-pressed', 'true')
  await button(page, '下一步').click()
  await expect(tree(page, 7)).toHaveAttribute('aria-pressed', 'true')
  await expect(item(page, 7)).toHaveAttribute('aria-pressed', 'true')
  await expect(tree(page, 7)).toHaveClass(/is-fixed/)
  await expect(page.locator('.heap-edge')).toHaveCount(6)
  await expect(page.locator('.cv__bar.is-done + .cv__barnum')).toHaveText('97')
  await button(page, '上一步').click()
  await expect(tree(page, 0)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.heap-edge')).toHaveCount(7)
})
test('交换、上移、暂停和减少动态效果保持两视图一致', async ({ page }, info) => {
  await seek(page, 9)
  await capture(page, info, 'heap')
  await button(page, '下一步').click()
  const moving = () =>
    page.locator('[data-heap-id], [data-sort-item]').evaluateAll((nodes) =>
      nodes
        .filter((n) => n.getAnimations().length)
        .map((n) => n.dataset.heapId ?? n.dataset.sortItem)
        .sort(),
    )
  const ids = await moving()
  expect(ids).toHaveLength(4)
  expect(ids[0]).toBe(ids[1])
  expect(ids[2]).toBe(ids[3])
  await button(page, '下一步').click()
  await expect(page.locator('.cv__ghostText')).toHaveText('暂存值 38')
  await expect(page.locator('.heap-edge.is-compared')).toHaveCount(1)
  await expect(page.locator('.heap-caption')).toContainText('76 > 38')
  await expect(tree(page, 1)).toHaveClass(/is-empty/)
  await expect(item(page, 1)).toHaveAttribute('aria-disabled', 'true')
  await expect(page.locator('.cv__bar-slot')).toHaveCount(1)
  await expect.poll(moving).toHaveLength(0)
  await expect(page.locator('.wb__desc')).toBeInViewport({ ratio: 1 })
  await capture(page, info, 'sift')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button(page, '上一步').click()
  expect(await moving()).toHaveLength(0)
  await expect(page.locator('.heap-node.is-empty')).toHaveCount(0)
  await expect(page.locator('.cv__ghostText')).toHaveCount(0)
  await page.getByRole('slider').press('End')
  await expect(page.locator('.heap-edge')).toHaveCount(0)
  await expect(page.locator('.heap-node.is-fixed')).toHaveCount(8)
  await expect(page.locator('.heap-value')).toHaveText([
    '13',
    '27',
    '38',
    '49',
    '49',
    '65',
    '76',
    '97',
  ])
  await capture(page, info, 'sorted')
})
test('单个元素与重复负数，拖动预览不改变原游标', async ({ page }) => {
  await openData(page)
  const input = page.getByLabel('输入演示数据')
  await input.fill('7')
  await button(page, '创建').click()
  await expect(page.locator('.heap-size')).toHaveText('有效堆 0 / 1')
  await expect(page.locator('.heap-value')).toHaveText('7')
  await input.fill('-5,2,-5,1')
  await button(page, '创建').click()
  await button(page, '暂停').click()
  const slider = page.getByRole('slider')
  await slider.focus()
  await slider.dispatchEvent('pointerdown')
  await slider.evaluate((el) => {
    el.value = el.max
    el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
  })
  await expect(page.locator('.heap-value')).toHaveText(['-5', '-5', '1', '2'])
  await page.keyboard.press('Escape')
  await expect(page.locator('.heap-value')).toHaveText(['-5', '2', '-5', '1'])
  await expect(page.locator('.heap-edge')).toHaveCount(3)
})

test('空位和暂存跟随选中元素，放回后可定位原节点', async ({ page }) => {
  await seek(page, 10)
  await tree(page, 0).click()
  await button(page, '下一步').click()
  await expect(page.locator('.held-selected')).toContainText('暂存值 38')
  await expect(page.locator('.heap-node[aria-pressed=true]')).toHaveCount(0)
  await seek(page, 13)
  await expect(tree(page, 3)).toHaveAttribute('aria-pressed', 'true')
  await expect(item(page, 3)).toHaveAttribute('aria-pressed', 'true')
  await button(page, '返回第 11 帧').click()
  await expect(tree(page, 0)).toBeFocused()
})

test('放大后取消预览恢复原视口，确认跳转仍跟随新帧', async ({ page }, info) => {
  if (info.project.name !== 'mobile') await page.setViewportSize({ width: 800, height: 640 })
  await seek(page, 11)
  await button(page, '放大图形').click()
  const canvas = page.locator('.cvw')
  const position = () => canvas.evaluate((el) => [el.scrollLeft, el.scrollTop])
  await expect.poll(() => canvas.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
  await canvas.evaluate((el) => el.scrollTo(120, 0))
  const initial = await position()
  const slider = page.getByRole('slider')
  const preview = async () => {
    await slider.focus()
    await slider.dispatchEvent('pointerdown')
    await slider.evaluate((el) => {
      el.value = el.max
      el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
    })
    await expect(page.locator('.heap-node.is-fixed')).toHaveCount(8)
    await expect.poll(position).not.toEqual(initial)
  }
  await preview()
  await page.keyboard.press('Escape')
  await expect(slider).toHaveValue('11')
  await expect.poll(position).toEqual(initial)
  await preview()
  const destination = await position()
  await slider.dispatchEvent('change')
  await expect(page.locator('.cvw--preview')).toHaveCount(0)
  await expect.poll(position).toEqual(destination)
})
