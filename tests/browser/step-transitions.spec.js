import { expect, test } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const seek = (page, frame) =>
  page
    .locator('.slider input[type=range]')
    .first()
    .evaluate((el, n) => {
      el.value = n - 1
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }, frame)
async function shot(page, info, label) {
  if (process.env.STEP_EVIDENCE)
    await page.screenshot({
      path: process.env.STEP_EVIDENCE + '/' + info.project.name + '-' + label + '.png',
    })
}

// Freeze the actual browser timeline at its midpoint, including on slow CI workers.
async function sample(page, selector) {
  return page.evaluate(async (selector) => {
    globalThis.document.querySelector('button[aria-label="下一步"]').click()
    await new Promise(globalThis.requestAnimationFrame)
    const el = globalThis.document.querySelector(selector)
    const animation = el?.getAnimations()[0]
    if (!animation) return null
    animation.pause()
    const duration = animation.effect.getTiming().duration
    return [0, 0.5, 1, 0.5].map((t) => {
      animation.currentTime = t * duration
      const { x, y } = el.getBoundingClientRect()
      return { x, y }
    })
  }, selector)
}

for (const [name, slug, frame, selector, axis] of [
  ['pointer', 'sort/quick-sort-lomuto', 5, '[data-pointer="j"]', 'x'],
  ['highlight', 'search/b-tree', 6, '.cp__line.is-on .cp__indicator', 'y'],
]) {
  test(name + ' 单步过渡、打断、回退与减少动态效果', async ({ page, isMobile }, info) => {
    await page.goto('/algorithms/' + slug)
    await seek(page, frame)
    if (isMobile && name === 'highlight') await button(page, '代码').click()
    const points = await sample(page, selector)
    expect(points).not.toBeNull()
    const [start, mid, end] = points.map((p) => p[axis])
    expect(mid).toBeGreaterThan(Math.min(start, end))
    expect(mid).toBeLessThan(Math.max(start, end))
    await shot(page, info, name + '-mid')
    await seek(page, 1)
    const count = () =>
      page
        .locator('[data-pointer],.cp__indicator,.call-frame')
        .evaluateAll((els) => els.flatMap((el) => el.getAnimations()).length)
    expect(await count()).toBe(0)
    await seek(page, frame + 1)
    await button(page, '上一步').click()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    // 不等下一帧派发媒体查询事件，直接触发本步，检查是否误启动动画。
    await button(page, '下一步').evaluate((el) => el.click())
    await expect(page.locator('.wb__canvas')).toHaveClass(/is-reduced/)
    expect(await count()).toBe(0)
    expect(Math.abs((await page.locator(selector).boundingBox())[axis] - end)).toBeLessThan(2)
    await shot(page, info, name + '-reduced')
    if (name === 'highlight') {
      await page.getByLabel('选择代码语言').selectOption('cpp')
      await expect(page.locator('.cp__line[aria-current]')).toContainText('NewRoot')
      expect(await count()).toBe(0)
    }
  })
}

test('递归栈区分同参空调用，返回调用行，回退重建，层序无栈', async ({ page }, info) => {
  await page.goto('/algorithms/tree/tree-binary-link')
  const stack = page.locator('.call-frame')
  await seek(page, 3)
  await expect(stack).toHaveCount(2, { timeout: 1500 })
  const points = await sample(page, '.call-frame:last-child')
  expect(points).not.toBeNull()
  expect(points[0].y).not.toEqual(points[2].y)
  await expect(stack).toHaveCount(3)
  const event = page.locator('.call-event')
  await expect(event).toContainText('空')
  const left = await event.getAttribute('data-call')
  expect(left).toBeTruthy()
  await shot(page, info, 'stack-enter')
  await seek(page, 6)
  const right = await event.getAttribute('data-call')
  expect(right).toBeTruthy()
  expect(right).not.toBe(left)
  await expect(event).toContainText('空')
  // 跳帧后立即单步也要有返回动画，不靠等待旧动画结束。
  expect(await sample(page, '.call-event')).not.toBeNull()
  await expect(stack).toHaveCount(2)
  await expect(event).toContainText('返回')
  await expect(event).toContainText('第 8 行')
  await shot(page, info, 'stack-return')
  await button(page, '上一步').click()
  await expect(stack).toHaveCount(3)
  await expect(event).toHaveAttribute('data-call', right)
  await shot(page, info, 'stack-back')
  await seek(page, 29)
  await expect(stack).toHaveCount(0)
  await page.getByLabel('遍历方式').selectOption('level')
  await expect(event).toHaveCount(0)
})

test('切换到 C++ 后调用点包含头文件偏移，减少动态效果时不播放入栈', async ({
  page,
  isMobile,
}, info) => {
  await page.goto('/algorithms/tree/tree-binary-link')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seek(page, 3)
  await button(page, '下一步').click()
  expect(
    await page
      .locator('.call-frame')
      .evaluateAll((nodes) => nodes.flatMap((n) => n.getAnimations()).length),
  ).toBe(0)
  if (isMobile) await button(page, '代码').click()
  await page.getByLabel('选择代码语言').selectOption('cpp')
  const line = await page
    .locator('.cp__line')
    .evaluateAll(
      (nodes) => nodes.findIndex((n) => n.textContent.includes('InOrder(T->lchild)')) + 1,
    )
  expect(line).toBeGreaterThan(8)
  if (isMobile) await button(page, '画布').click()
  await seek(page, 7)
  await expect(page.locator('.call-event')).toContainText('第 ' + line + ' 行', { timeout: 1200 })
  await shot(page, info, 'stack-cpp')
})

test('B 树减动选择 C++ 后标记贴齐根分裂行且不生成隐式过渡', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/algorithms/search/b-tree')
  await seek(page, 6)
  if (isMobile) await button(page, '代码').click()
  for (let i = 0; i < 3; i++) {
    if (i) await button(page, '上一步').click()
    await button(page, '下一步').click()
    await page.getByLabel('选择代码语言').selectOption('cpp')
    const line = page.locator('.cp__line[aria-current]')
    await expect(line).toContainText('NewRoot')
    const metrics = await line.evaluate((el) => {
      const mark = el.querySelector('.cp__indicator')
      return [
        globalThis.getComputedStyle(mark).transitionProperty,
        mark.getAnimations().length,
        Math.abs(mark.getBoundingClientRect().top - el.getBoundingClientRect().top),
      ]
    })
    expect(metrics[0]).toBe('none')
    expect(metrics[1]).toBe(0)
    expect(metrics[2]).toBeLessThan(2)
  }
})
