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
  await page.locator(selector).evaluateAll((nodes) =>
    nodes.forEach((el) => {
      const [animation] = el.getAnimations()
      if (!animation) throw new Error('没有启动过渡 ' + el.classList)
      animation.pause()
      animation.currentTime = animation.effect.getTiming().duration / 2
    }),
  )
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
for (const [slug, index, expected] of [
  ['symmetric', 8, ['1,4:7', '4,1:7']],
  ['triangle', 5, ['2,2:4', '2,3:5', '2,4:6']],
  ['triangle', 3, ['4,1:10']],
  ['triangle', 8, ['2,3:5']],
  ['tridiagonal', 1, ['2,2:4']],
]) {
  test('矩阵映射 ' + slug + ' ' + index, async ({ page }, info) => {
    await open(page, 'array/matrix-' + slug, index)
    const flight = await replay(page, '.matrix-flight')
    expect(
      await page
        .locator('.matrix-flight')
        .evaluateAll((nodes) => nodes.map((el) => el.dataset.source + ':' + el.dataset.index)),
    ).toEqual(expected)
    const dy = await flight.evaluate((el) => {
      const [first, last] = el
        .getAnimations()[0]
        .effect.getKeyframes()
        .filter((f) => f.transform)
      return (
        new globalThis.DOMMatrix(last.transform).m42 - new globalThis.DOMMatrix(first.transform).m42
      )
    })
    expect(dy < 0).toBe(slug === 'triangle' && index === 8)
    await capture(page, info, slug + '-' + index)
    await button(page, '上一步').click()
    expect(
      await page
        .locator('.matrix-flight')
        .evaluateAll((nodes) => nodes.flatMap((el) => el.getAnimations()).length),
    ).toBe(0)
    if (slug === 'tridiagonal') {
      await page.getByRole('slider').first().press('End')
      await expect(page.locator('.matrix-flight')).toHaveCount(0)
      await expect(button(page, '重看本步')).toBeDisabled()
    }
  })
}

test('KMP 失配只右移模式串，回退及跳转立即恢复', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/string/string-kmp?step=5')
  const pattern = page.locator('.pattern-window')
  const current = page.locator('rect[y="170"].is-on')
  const x = await current.getAttribute('x')
  await button(page, '下一步').click()
  await expect(page.locator('rect[y="280"].is-ok')).toHaveCount(2)
  await expect(current).toHaveAttribute('x', x)
  await replay(page, '.pattern-window')
  expect(
    await pattern.evaluate(
      (el) => new globalThis.DOMMatrix(globalThis.getComputedStyle(el).transform).m41,
    ),
  ).toBeCloseTo(-46, 1)
  await capture(page, info, 'kmp')
  await button(page, '上一步').click()
  await expect(page.locator('rect[y="280"].is-ok')).toHaveCount(4)
  expect(await pattern.evaluate((el) => el.getAnimations().length)).toBe(0)
  await page.getByRole('slider').first().press('End')
  await expect(page.locator('rect[y="280"].is-ok')).toHaveCount(5)
  expect(await pattern.evaluate((el) => el.getAnimations().length)).toBe(0)
})

test('正常单步启动过渡，紧接着前进会取消旧动画', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/string/string-kmp?step=5')
  const counts = await button(page, '下一步').evaluate(async (el) => {
    const pattern = el.ownerDocument.querySelector('.pattern-window')
    const advance = async () => {
      el.click()
      await new Promise((resolve) => globalThis.requestAnimationFrame(resolve))
      return pattern.getAnimations().length
    }
    return [await advance(), await advance()]
  })
  expect(counts).toEqual([1, 0])
  await expect(page.locator('rect[y="280"].is-ok')).toHaveCount(3)
})
