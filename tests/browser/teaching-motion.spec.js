import { expect, test } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
async function open(page, lesson, step) {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/' + lesson + '?step=' + step)
  await expect(button(page, '重看本步')).toBeEnabled()
}

// 定格真实动画时间轴，避免在慢机器上依赖固定的截图延时。
async function replay(page, selector) {
  await button(page, '重看本步').evaluate((el) => {
    el.click()
  })
  const item = page.locator(selector).first()
  await item.evaluate((el) => {
    const [animation] = el.getAnimations()
    if (!animation) throw new Error('没有启动过渡 ' + el.classList)
    animation.pause()
    animation.currentTime = animation.effect.getTiming().duration / 2
  })
  return item
}
async function capture(page, info, label) {
  if (process.env.P2_EVIDENCE)
    await page.screenshot({
      path: process.env.P2_EVIDENCE + '/' + info.project.name + '-' + label + '.png',
    })
}
test('折半区间按排除数量收缩，回退、连点和减少动画保持正确边界', async ({ page }, info) => {
  await open(page, 'search/binary-search', 2)
  const interval = await replay(page, '.search-range')
  const width = await interval.evaluate((el) => el.getBoundingClientRect().width)
  await capture(page, info, 'range')
  await button(page, '上一步').click()
  const full = await interval.evaluate((el) => el.getBoundingClientRect().width)
  expect(width / full).toBeCloseTo(0.75, 1)
  await expect(page.locator('.is-excluded')).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button(page, '下一步').click()
  await expect(page.locator('.is-excluded')).toHaveCount(5)
  expect(await interval.evaluate((el) => el.getAnimations().length)).toBe(0)
  expect((await interval.evaluate((el) => el.getBoundingClientRect().width)) / full).toBeCloseTo(
    0.5,
    2,
  )
  await button(page, '下一步').click()
  await button(page, '下一步').click()
  await expect(page.locator('.is-excluded')).toHaveCount(8)
  expect((await interval.evaluate((el) => el.getBoundingClientRect().width)) / full).toBeCloseTo(
    0.2,
    2,
  )
})

for (const [slug, index, from, to, updated] of [
  ['prim', 6, 'F', 'D', false],
  ['dijkstra', 2, 'C', 'B', false],
  ['dijkstra', 4, 'C', 'E', true],
  ['bellman', 3, 'B', 'C', true],
]) {
  test(slug + ' 沿 ' + from + '→' + to + ' 检查，只有改善才标距离', async ({ page }, info) => {
    await open(page, 'graph/' + slug, index)
    const dot = await replay(page, '.edge-visit')
    await expect(dot).toHaveAttribute('data-from', from)
    await expect(dot).toHaveAttribute('data-to', to)
    await expect(page.locator('.distance-update')).toHaveCount(updated ? 1 : 0)
    await expect(page.locator('.cv__edge[marker-end]')).toHaveCount(slug === 'bellman' ? 6 : 0)
    await capture(page, info, slug + '-' + index)
    await button(page, '上一步').click()
    expect(
      await page
        .locator('.edge-visit')
        .evaluateAll((nodes) => nodes.flatMap((el) => el.getAnimations()).length),
    ).toBe(0)
    await page.getByRole('slider').first().press('End')
    await expect(dot).toHaveCount(0)
    if (slug === 'prim') await expect(page.locator('.cv__edge.is-tree')).toHaveCount(5)
  })
}
