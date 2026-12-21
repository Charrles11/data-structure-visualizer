import { expect, test } from '@playwright/test'
import { openData } from './open-data.js'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const items = (page) => page.locator('[data-sort-item]')
const ids = (page) => items(page).evaluateAll((nodes) => nodes.map((el) => el.dataset.sortItem))
async function load(page, slug, data = '5,3,5,1') {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/sort/' + slug)
  await openData(page)
  await page.getByLabel('输入演示数据').fill(data)
  await button(page, '创建').click()
  await button(page, '暂停').click()
}

async function seek(page, index) {
  await page.getByRole('slider').evaluate((el, n) => {
    el.value = String(n)
    el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
  }, index)
}

// Sample actual Web Animations, ignoring color transitions on child rects.
async function crossing(page) {
  const boxes = await items(page).evaluateAll((nodes) =>
    nodes.flatMap((node) => {
      const [a] = node.getAnimations()
      if (!a) return []
      for (const animation of node.getAnimations({ subtree: true })) {
        animation.pause()
        animation.currentTime = animation.effect.getTiming().duration / 2
      }
      const { top, bottom, left, width } = node.getBoundingClientRect()
      const matrix = node.ownerSVGElement.getScreenCTM()
      return [
        {
          id: node.dataset.sortItem,
          height: node.querySelector('.cv__bar')?.getBoundingClientRect().height,
          top: (top - matrix.f) / matrix.d,
          bottom: (bottom - matrix.f) / matrix.d,
          x: (left + width / 2 - matrix.e) / matrix.a,
        },
      ]
    }),
  )
  expect(boxes).toHaveLength(2)
  boxes.sort((a, b) => a.top - b.top)
  expect(boxes[0].bottom).toBeLessThan(boxes[1].top)
  expect(Math.abs(boxes[0].x - boxes[1].x)).toBeLessThan(2)
  return boxes
}
for (const [slug, index, last] of [
  ['bubble-sort', 1, 1],
  ['select-sort', 3, 3],
  ['quick-sort-lomuto', 9, 3],
  ['heap-sort', 4, 3],
]) {
  test(slug + ' 仅交换指定身份，逆向经过同一路径，快速回退清除动画', async ({ page }, info) => {
    await load(page, slug)
    await seek(page, index - 1)
    const before = await ids(page)
    expect(before).toHaveLength(4)
    expect(
      await items(page).evaluateAll((nodes) => nodes.flatMap((n) => n.getAnimations()).length),
    ).toBe(0)
    await expect(page.locator('.cv__origin')).toHaveText(['原0', '原2'])
    await button(page, '下一步').click()
    const forward = await crossing(page)
    expect(forward.map((item) => item.id)).toEqual([before[0], before[last]])
    expect(forward[0].height / forward[1].height).toBeCloseTo(last === 1 ? 5 / 3 : 5, 1)
    const after = [...before]
    ;[after[0], after[last]] = [after[last], after[0]]
    expect(await ids(page)).toEqual(after)
    if (process.env.C3_SCREENSHOTS)
      await page.screenshot({
        path: process.env.C3_SCREENSHOTS + '/' + info.project.name + '-' + slug + '.png',
      })
    await items(page).evaluateAll((nodes) =>
      nodes.forEach((n) =>
        n.getAnimations({ subtree: true }).forEach((a) => {
          a.currentTime = 0
          a.play()
        }),
      ),
    )
    await expect(page.locator('[data-travelling]')).toHaveCount(0)
    await button(page, '上一步').click()
    const reverse = await crossing(page)
    expect(reverse.map((item) => item.id)).toEqual(forward.map((item) => item.id))
    for (let i = 0; i < 2; i++) expect(Math.abs(reverse[i].top - forward[i].top)).toBeLessThan(2)
    expect(await ids(page)).toEqual(before)
    await button(page, '下一步').click()
    await button(page, '重看本步').click()
    await expect(page.locator('[data-travelling]')).toHaveCount(2)
    await button(page, '上一步').evaluate((el) => el.click())
    await expect(page.locator('[data-travelling]')).toHaveCount(0)
    expect(await ids(page)).toEqual(before)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await button(page, '下一步').click()
    expect(await ids(page)).toEqual(after)
    await expect(page.locator('[data-travelling]')).toHaveCount(0)
  })
}
test('Lomuto 负数方格保留原下标，比较不提前移动', async ({ page }) => {
  await load(page, 'quick-sort-lomuto', '-5,3,-5,1')
  await seek(page, 2)
  await button(page, '下一步').click()
  await expect(page.locator('.cv__cell.is-hot')).toHaveCount(2)
  await expect(page.locator('.cv__origin')).toHaveText(['原0', '原2'])
  expect(await ids(page)).toEqual(['e0', 'e1', 'e2', 'e3'])
  await expect(page.locator('[data-travelling]')).toHaveCount(0)
})
test('堆排序暂存重复值时标明身份，空位不伪造元素', async ({ page }) => {
  await load(page, 'heap-sort', '1,5,1,3')
  await seek(page, 2)
  await expect(page.locator('.cv__ghostText')).toHaveText('暂存值 1')
  await expect(page.locator('.cv__origin')).toHaveText(['原2', '原0'])
  expect(await ids(page)).toEqual(['1', '2', '3'])
})

test('相同数值的堆顶与末尾互换时仍跟踪各自身份', async ({ page }) => {
  await load(page, 'heap-sort', '5,5')
  await seek(page, 2)
  await button(page, '下一步').click()
  const motion = await crossing(page)
  expect(motion.map((m) => m.id)).toEqual(['0', '1'])
  await expect(page.locator('.wb__diff')).toContainText('5（原0） ↔ 5（原1）')
  await seek(page, 0)
  await expect(page.locator('[data-travelling]')).toHaveCount(0)
  expect(await ids(page)).toEqual(['0', '1'])
})
