import { expect, test } from '@playwright/test'

const step = (page, label = '下一步') =>
  page.getByRole('button', { name: label, exact: true }).click()
const chip = (page, key) => page.locator('.values button[aria-pressed]').filter({ hasText: key })

async function open(page, path, mobile) {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/' + path)
  await expect(page.locator('.values')).toBeVisible()
  if (mobile) await page.locator('.values button[aria-expanded]').tap()
}

test('变量 · 负数到零只强调新值，回退到初始帧可反查刚撤销的修改', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await open(page, 'stack/stack-array', isMobile)
  const top = chip(page, 'top')
  await step(page)
  await expect(top).toContainText('-1 → 0')
  await expect(top).toHaveAccessibleName('top 从 -1 变为 0')
  await expect(top.locator('.delta__current')).toHaveText('0')
  await expect(chip(page, '栈顶').locator('.delta')).toHaveCount(0)
  const duration = await top
    .locator('.delta')
    .evaluate((el) => Number.parseFloat(globalThis.getComputedStyle(el).animationDuration) * 1000)
  expect(duration).toBeGreaterThanOrEqual(160)
  expect(duration).toBeLessThanOrEqual(240)

  await step(page, '上一步')
  await expect(top).toContainText('-1 ← 0')
  await expect(top).toHaveAccessibleName('top 从 0 恢复为 -1')
  await expect(top.locator('.delta__current')).toHaveText('-1')
  await top.click()
  const inspect = page.getByRole('button', { name: 'top 在第 2 帧变化 · 看变化后' })
  await expect(inspect).toBeInViewport({ ratio: 0.99, timeout: 1200 })
  await inspect.click()
  await expect(top).toContainText('-1 → 0')
  await page.getByRole('button', { name: 'top 在第 2 帧变化 · 看变化前' }).click()
  await expect(top.locator('.delta')).toHaveCount(0)
})

test('变量 · 拖到相邻前帧是定位，提交、取消和上下文回看都不重播写入', async ({
  page,
  isMobile,
}) => {
  await open(page, 'graph/dijkstra?step=5', isMobile)
  const slider = page.locator('.slider input')
  const values = page.locator('.values')
  const staticFrame = async () => {
    await expect(values.locator('.delta--reverse')).toHaveCount(0)
    await expect(values).toHaveClass(/still/)
    await expect(chip(page, 'dist[E]')).toContainText('∞ → 7')
    await expect(chip(page, 'dist[F]').locator('.delta')).toHaveCount(0)
  }

  await slider.evaluate((el) => {
    el.value = '4'
    el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
  })
  await expect(chip(page, 'dist[E]')).toContainText('∞ → 7')
  await slider.dispatchEvent('change')
  await expect(slider).toHaveValue('4')
  await staticFrame()

  await slider.evaluate((el) => {
    el.value = '5'
    el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
  })
  await expect(chip(page, 'dist[F]')).toContainText('∞ → 5')
  await slider.dispatchEvent('keydown', { key: 'Escape' })
  await staticFrame()

  await step(page, '回看前后步骤')
  await expect(values.locator('.delta--reverse')).toHaveCount(0)
  await step(page, '停止回放')
  await staticFrame()
  await chip(page, 'dist[E]').click()
  await expect(values.locator('.history button')).toBeInViewport({ ratio: 0.99, timeout: 1200 })
  if (isMobile) {
    await step(page, '代码')
    await step(page)
    await step(page, '画布')
    await expect(chip(page, 'dist[F]')).toContainText('∞ → 5')
    await expect(values).toHaveClass(/still/, { timeout: 1200 })
  }
})

test('变量 · 两位数与同时变化保持精确，减动和快速反向不残留动画', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await open(page, 'sort/binary-insert-sort?step=20', isMobile)
  await step(page)
  const values = page.locator('.values')
  await expect(chip(page, '比较')).toContainText('9 → 10')
  await expect(chip(page, 'high')).toContainText('1 → -1')
  await expect(chip(page, 'mid')).toContainText('2 → 0')
  await expect(chip(page, 'low').locator('.delta')).toHaveCount(0)
  expect(await values.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(values).toHaveClass(/still/)
  await step(page, '上一步')
  await expect(chip(page, '比较').locator('.delta__current')).toHaveText('9')
  await expect(chip(page, '比较')).toContainText('9 ← 10')
  expect(await values.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(values).toHaveClass(/still/)
  await page.evaluate(() => {
    for (const name of ['下一步', '上一步', '下一步']) {
      globalThis.document.querySelector('button[aria-label="' + name + '"]').click()
    }
  })
  await expect(chip(page, '比较').locator('.delta__current')).toHaveText('10')
  await expect(values.locator('.delta--reverse')).toHaveCount(0)
})

test('变量 · 计数跨入两位数时，比较次数的点击范围不随数字跳动', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await open(page, 'string/string-naive?step=9', isMobile)
  const count = chip(page, '比较次数')
  await expect(count).toContainText('8 → 9')
  const before = await count.boundingBox()
  for (const pair of ['9 → 10', '10 → 11']) {
    await step(page)
    await expect(count).toContainText(pair)
    const after = await count.boundingBox()
    expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(1)
    expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(1)
  }
})

test('变量 · 2× 时只淡出变化项的底色，切换减动立即停止并保留读数', async ({ page, isMobile }) => {
  await page.addInitScript(() => globalThis.localStorage.setItem('tuzhan.playbackSpeed', '2'))
  await open(page, 'stack/stack-array', false)
  const changes = await page
    .getByRole('button', { name: '下一步', exact: true })
    .evaluate(async (button) => {
      button.click()
      await Promise.resolve()
      const panel = globalThis.document.querySelector('.values')
      return [...panel.querySelectorAll('.delta__current')].map((value) => {
        const el = value.closest('.delta') ?? value
        const [animation] = el.getAnimations()
        if (!animation) return null
        animation.pause()
        const duration = animation.effect.getTiming().duration
        animation.currentTime = 0
        const from = globalThis.getComputedStyle(el).backgroundColor
        animation.currentTime = duration / 2
        return { from, middle: globalThis.getComputedStyle(el).backgroundColor, duration }
      })
    })
  expect(changes).toHaveLength(2)
  for (const item of changes) {
    expect(item).not.toBeNull()
    expect(item.duration).toBeGreaterThanOrEqual(160)
    expect(item.duration).toBeLessThanOrEqual(220)
    expect(item.middle).not.toBe(item.from)
    expect(item.middle).not.toBe('rgba(0, 0, 0, 0)')
  }
  const panel = page.locator('.values')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(panel).toHaveClass(/still/)
  expect(await panel.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 568 })
    await expect(panel.locator('.preview')).toContainText('top=0')
    await panel.locator('button[aria-expanded]').tap()
  }
  await expect(chip(page, 'top')).toContainText('-1 → 0')
})

test('链表错序在 320 宽展开变量后仍可同时看清改线、说明和新旧值', async ({ page, isMobile }) => {
  test.skip(!isMobile, '最窄竖屏')
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/algorithms/list/linked-list-insert')
  const data = page.getByRole('button', { name: '自定义数据', exact: true })
  if ((await data.getAttribute('aria-expanded')) === 'false') await data.tap()
  await page.getByLabel('插入方式').selectOption('wrong-order')
  for (let i = 0; i < 4; i++) await step(page)
  await expect(page.locator('.wb__diff')).toBeInViewport({ ratio: 0.99 })
  await page.locator('.values button[aria-expanded]').tap()
  for (const selector of [
    '.values .delta__current',
    '.wb__desc',
    '.wb__diff',
    '.cv__note',
    '[data-node-id="n2"]',
  ]) {
    await expect(page.locator(selector).first()).toBeInViewport({ ratio: 0.99 })
  }
  await expect(page.locator('.wb__pane')).toHaveJSProperty('scrollTop', 0)
})

test('数据抽屉展开途中应用链表并切步，过渡结束不把画布滚走', async ({ page, isMobile }) => {
  test.skip(!isMobile, '窄屏滚动区')
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/algorithms/list/linked-list-insert')
  // 拉长过渡以稳定覆盖「操作先完成，抽屉后到位」的顺序。
  await page.addStyleTag({
    content: '#demo-inputs.wb-drawer-enter-active { transition-duration: 5s !important }',
  })
  const drawer = page.locator('#demo-inputs')
  await step(page, '自定义数据')
  await expect.poll(() => drawer.evaluate((el) => el.getAnimations().length)).toBeGreaterThan(0)
  await page.getByLabel('插入方式').selectOption('wrong-order')
  await step(page)
  const pane = page.locator('.wb__pane')
  await expect(pane).toHaveJSProperty('scrollTop', 0)
  await drawer.evaluate((el) => el.getAnimations().forEach((item) => item.finish()))
  await expect(drawer).not.toHaveClass(/wb-drawer-enter-active/)
  expect(await pane.evaluate((el) => el.scrollTop)).toBe(0)
  await expect(page.locator('.cv__note')).toBeInViewport({ ratio: 0.99 })
})
