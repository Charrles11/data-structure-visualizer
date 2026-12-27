import { test, expect } from '@playwright/test'

const url = '/algorithms/graph/bfs?step='
const button = (page, name) => page.getByRole('button', { name, exact: true })
const chips = (page) => page.locator('[data-queue-node]')
const visit = (page) => page.locator('.bfs-visit')

// 在浏览器绘制前暂停本次单步的真实动画，避免依赖截图机器的刷新率。
async function stepAndFreeze(page, at) {
  await button(page, '下一步').evaluate(async (el, at) => {
    el.click()
    await Promise.resolve()
    for (const animation of globalThis.document
      .querySelector('.lab-grid')
      .getAnimations({ subtree: true })) {
      animation.pause()
      animation.currentTime = at
    }
  }, at)
}
async function stroke(page) {
  return page.locator('.bfs-stroke').evaluate((el) => {
    const animation = el.getAnimations()[0]
    const length = el.getTotalLength()
    return {
      duration: animation?.effect.getTiming().duration,
      filled: 1 - parseFloat(globalThis.getComputedStyle(el).strokeDashoffset) / length,
      direction: Math.sign(el.getScreenCTM().a),
    }
  })
}

test('BFS 逆向检查从 B 走向 A，已建立的树边保留，回退中断探边', async ({ page }) => {
  await page.goto(url + 8)
  await stepAndFreeze(page, 140)
  await expect(visit(page)).toHaveAttribute('data-from', 'B')
  await expect(visit(page)).toHaveAttribute('data-to', 'A')
  await expect(page.locator('.cv__edge.is-tree')).toHaveCount(2)
  const mid = await stroke(page)
  expect(mid.direction).toBe(-1)
  expect(mid.duration).toBeGreaterThanOrEqual(240)
  expect(mid.duration).toBeLessThanOrEqual(380)
  expect(mid.filled).toBeGreaterThan(0.15)
  expect(mid.filled).toBeLessThan(0.9)
  await expect(chips(page)).toHaveText(['C'])
  await expect(page.locator('.queue-flight')).toHaveCount(0)
  await button(page, '上一步').click()
  await expect(visit(page)).toHaveCount(0)
  await expect(page.locator('.cv__edge.is-tree')).toHaveCount(2)
})

test('BFS 发现 D 先延伸父链再入队，快速回退不留飞片或距离', async ({ page }) => {
  await page.goto(url + 11)
  const target = page.locator('[data-graph-node="D"] .node-body')
  const pending = await target.evaluate((el) => globalThis.getComputedStyle(el).fill)
  await stepAndFreeze(page, 120)
  expect(await target.evaluate((el) => globalThis.getComputedStyle(el).fill)).toBe(pending)
  await expect(page.locator('[data-distance-node="D"]')).toHaveCSS('opacity', '0')
  const base = await page
    .locator('.cv__edge.is-plain')
    .first()
    .evaluate((el) => globalThis.getComputedStyle(el).stroke)
  await expect(page.locator('.cv__edge.is-hot')).toHaveCSS('stroke', base)
  await expect(visit(page)).toHaveAttribute('data-kind', 'discover')
  const mid = await stroke(page)
  expect(mid.direction).toBe(1)
  expect(mid.filled).toBeGreaterThan(0.1)
  expect(mid.filled).toBeLessThan(0.9)
  const flight = page.locator('.queue-flight')
  await expect(flight).toHaveText('D')
  const timing = await flight.evaluate((el) => el.getAnimations()[0].effect.getTiming())
  expect(timing.delay).toBeGreaterThanOrEqual(mid.duration)
  await expect(flight).toHaveCSS('opacity', '0')
  await expect(chips(page).last()).toHaveCSS('opacity', '0')
  await page.locator('.lab-grid').evaluate(
    (el, at) => {
      for (const animation of el.getAnimations({ subtree: true })) animation.currentTime = at
    },
    timing.delay + timing.duration / 2,
  )
  await expect(flight).toHaveCSS('opacity', '1')
  await expect(page.locator('[data-distance-node="D"]')).toHaveCSS('opacity', '1')
  await expect(page.locator('.queue-new')).toHaveText(['D'])
  await button(page, '上一步').click()
  await expect(flight).toHaveCount(0)
  await expect(chips(page)).toHaveText(['C'])
  await expect(page.locator('.graph-surface .cv__label')).toHaveText(['d=0', 'd=1', 'd=1'])
  await expect(page.locator('.cv__edge.is-tree')).toHaveCount(2)
})

test('BFS 跳过等长路径不重复入队，减动仍展示首次发现方向和原父链', async ({ page, isMobile }) => {
  await page.goto(url + 17)
  await stepAndFreeze(page, 80)
  await expect(visit(page)).toHaveAttribute('data-kind', 'skip')
  await expect(page.locator('.cv__edge.is-route')).toHaveCount(2)
  await expect(page.locator('.cv__edge.is-hot.is-tree, .queue-flight')).toHaveCount(0)
  await expect(chips(page)).toHaveText(['D'])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(url + 11)
  await button(page, '下一步').click()
  await expect(visit(page)).toHaveAttribute('data-kind', 'discover')
  await expect(chips(page)).toHaveText(['C', 'D'])
  await expect(page.locator('.queue-flight')).toHaveCount(0)
  expect(
    await page
      .locator('.graph-surface')
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0)
  if (isMobile) await button(page, '状态').tap()
  await expect(page.locator('.node-state [aria-current] td')).toHaveText(['已入队', '2', 'B'])
})

test('BFS 反向录入的长名称边按实际方向访问，放大跟随目标，2× 切面板取消动画', async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(url + 0)
  await button(page, '自定义输入').click()
  const names = ['Start1', 'Branch', 'Check3', 'Delta4', 'Exact5', 'Found6', 'Group7', 'House8']
  await page.getByPlaceholder('A B C D').fill(names.join(' '))
  await page.getByPlaceholder('A-B, A-C').fill(
    names
      .slice(1)
      .map((n) => n + '-Start1')
      .join(', '),
  )
  await page.getByPlaceholder('A', { exact: true }).fill('Start1')
  await button(page, '应用输入').click()
  await page
    .getByRole('slider')
    .first()
    .evaluate((el) => {
      el.value = '15'
      el.dispatchEvent(new Event('change', { bubbles: true }))
    })
  if (isMobile) {
    await button(page, '放大图形').tap()
    await expect(
      page.locator('.graph-surface [data-graph-node="House8"] .node-body'),
    ).toBeInViewport({
      ratio: 0.98,
    })
  }
  const speed = page.getByRole('button', { name: /切换倍速/ })
  for (let i = 0; i < 3; i++) await speed.click()
  await expect(speed).toHaveText('2×')
  await stepAndFreeze(page, 65)
  const mid = await stroke(page)
  expect(mid.direction).toBe(-1)
  expect(mid.duration).toBe(140)
  await expect(visit(page)).toHaveAttribute('data-from', 'Start1')
  await expect(visit(page)).toHaveAttribute('data-to', 'House8')
  if (isMobile) {
    await button(page, '状态').tap()
    await expect(page.locator('.node-state [aria-current] td')).toHaveText([
      '已入队',
      '1',
      'Start1',
    ])
    await button(page, '图与队列').tap()
  } else await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.queue-flight')).toHaveCount(0)
  await expect(chips(page)).toHaveText(names.slice(1))
  expect(
    await page
      .locator('.graph-surface')
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0)
})

test('BFS 小屏电脑与手机横屏能同时看见访问边和新队尾', async ({ page, isMobile }) => {
  await page.setViewportSize(isMobile ? { width: 640, height: 360 } : { width: 1093, height: 614 })
  await page.goto(url + 12)
  await expect(visit(page)).toBeInViewport({ ratio: 0.99 })
  await expect(page.locator('.queue-new')).toHaveText('D')
  await expect(page.locator('.queue-new')).toBeInViewport({ ratio: 0.99 })
  const bottom = await page
    .locator('.queue-line')
    .evaluate((el) => el.getBoundingClientRect().bottom)
  const limit = await page
    .locator('.lab-scroll')
    .evaluate((el) => el.getBoundingClientRect().bottom)
  expect(bottom).toBeLessThanOrEqual(limit + 1)
})

test('BFS 入队中途缩放或旋转，取消旧坐标上的飞片并保留队尾', async ({ page, isMobile }) => {
  for (const change of isMobile ? ['zoom', 'resize'] : ['resize']) {
    await page.goto(url + 11)
    await stepAndFreeze(page, 120)
    const flight = page.locator('.queue-flight')
    await expect(flight).toHaveCount(1)
    if (change === 'zoom') await button(page, '放大图形').tap()
    else
      await page.setViewportSize(
        isMobile ? { width: 640, height: 360 } : { width: 1093, height: 614 },
      )
    await expect(flight).toHaveCount(0, { timeout: 1500 })
    await expect(chips(page)).toHaveText(['C', 'D'])
    await expect(chips(page).last()).toHaveCSS('opacity', '1')
    await expect(page.getByRole('slider').first()).toHaveValue('12')
    await expect(visit(page)).toHaveAttribute('data-to', 'D')
  }
})

test('BFS 播放器设置刚展开即可聚焦倍速并用两次 Escape 返回', async ({ page }) => {
  await page.goto(url + 11)
  const result = await page.locator('.player-settings').evaluate((el) => {
    const summary = el.querySelector('summary')
    const speed = el.querySelector('[aria-label="播放速度"]')
    // 同一轮交互中，原生 toggle 事件尚未到达。
    summary.click()
    speed.focus()
    const focused = speed === el.ownerDocument.activeElement
    speed.dispatchEvent(new globalThis.PointerEvent('pointerdown', { bubbles: true }))
    const escape = () =>
      speed.dispatchEvent(
        new globalThis.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      )
    escape()
    const afterSelect = el.open
    escape()
    return {
      focused,
      afterSelect,
      open: el.open,
      returned: summary === el.ownerDocument.activeElement,
    }
  })
  expect(result).toEqual({ focused: true, afterSelect: true, open: false, returned: true })
  await expect(page.getByRole('slider').first()).toHaveValue('11')
})
