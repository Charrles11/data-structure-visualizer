import { expect, test } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const slider = (page) => page.getByRole('group', { name: '播放控制' }).getByRole('slider')

async function seek(page, index) {
  await slider(page).evaluate((el, n) => {
    el.value = String(n)
    el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
  }, index)
}

async function setSpeed(page, speed) {
  const summary = page.locator('.pl__settings summary')
  await summary.click()
  await page.getByLabel('播放速度').selectOption(String(speed))
  await summary.click()
}

function assertNoOverlap(a, b, label) {
  const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left)
  const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
  expect(overlapX > 1 && overlapY > 1, `${label} 不应重叠`).toBe(false)
}

test('折半查找指针按名称身份平移，起点终点准确，回退/连点/拖动/减动画/倍速均合规', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/search/binary-search?step=1')

  const low = page.locator('[data-pointer="low"]')
  const high = page.locator('[data-pointer="high"]')
  await expect(low).toHaveAttribute('data-pointer-index', '0')
  await expect(high).toHaveAttribute('data-pointer-index', '9')

  // 前进到第 2 帧：low 从 0 移到 5，high 不动
  await button(page, '下一步').click()
  await expect(low).toHaveAttribute('data-pointer-index', '5')
  await expect(high).toHaveAttribute('data-pointer-index', '9')

  const lowMotion = await low.evaluate((el) => {
    const [anim] = el.getAnimations()
    if (!anim) return null
    const frames = anim.effect.getKeyframes().filter((f) => f.transform)
    const startDx = new globalThis.DOMMatrix(frames[0].transform).m41
    const endDx = new globalThis.DOMMatrix(frames.at(-1).transform).m41
    return { startDx, endDx, duration: anim.effect.getTiming().duration }
  })
  expect(lowMotion).not.toBeNull()
  // 从 0 移到 5，起点偏移必须为负（从左向右滑入目标槽 5），终点归零
  expect(lowMotion.startDx).toBeLessThan(-100)
  expect(lowMotion.endDx).toBeCloseTo(0, 1)
  expect(lowMotion.duration).toBeLessThanOrEqual(550)

  // 未移动的 high 不应启动位移动画
  expect(await high.evaluate((el) => el.getAnimations().length)).toBe(0)

  // 回退立即取消动画并回到槽 0
  await button(page, '上一步').click()
  await expect(low).toHaveAttribute('data-pointer-index', '0')
  expect(await low.evaluate((el) => el.getAnimations().length)).toBe(0)

  // 倍速 2x 下动画时长不超过一步间隔（550ms）
  await setSpeed(page, 2)
  await button(page, '下一步').click()
  const fastDuration = await low.evaluate((el) => {
    const [anim] = el.getAnimations()
    return anim ? anim.effect.getTiming().duration : 0
  })
  expect(fastDuration).toBeGreaterThan(0)
  expect(fastDuration).toBeLessThanOrEqual(550)

  // 连续快速点击下一步：取消旧动画且落点正确
  await button(page, '下一步').evaluate((el) => {
    el.click()
    el.click()
  })
  await expect(high).toHaveAttribute('data-pointer-index', '6')
  expect(await high.evaluate((el) => el.getAnimations().length)).toBe(0)

  // 拖动后松手：无动画且落点准确
  await seek(page, 2)
  await expect(low).toHaveAttribute('data-pointer-index', '5')
  expect(await low.evaluate((el) => el.getAnimations().length)).toBe(0)

  // 减少动画生效：不播位移但指针信息完整
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seek(page, 1)
  await button(page, '下一步').click()
  await expect(low).toHaveAttribute('data-pointer-index', '5')
  expect(await low.evaluate((el) => el.getAnimations().length)).toBe(0)
})

test('Lomuto 指针新出现不从他处飞来，同槽错开且在 320×568 窄屏不与下标重叠', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/sort/quick-sort-lomuto')

  // 帧 2 -> 3：j 首次出现于下标 0（绝不能从 pivot 飞来）
  await seek(page, 2)
  await expect(page.locator('[data-pointer="j"]')).toHaveCount(0)
  await button(page, '下一步').click()
  const ptrJ = page.locator('[data-pointer="j"]')
  await expect(ptrJ).toHaveAttribute('data-pointer-index', '0')
  expect(await ptrJ.evaluate((el) => el.getAnimations().length)).toBe(0)

  // 帧 4 -> 5：等过连点防抖窗口后再单步前进，j 从 0 平滑移到 1
  await seek(page, 4)
  await page.waitForTimeout(220)
  await button(page, '下一步').click()
  await expect(ptrJ).toHaveAttribute('data-pointer-index', '1')
  const jSlide = await ptrJ.evaluate((el) => {
    const [anim] = el.getAnimations()
    if (!anim) return null
    const frames = anim.effect.getKeyframes().filter((f) => f.transform)
    return {
      startDx: new globalThis.DOMMatrix(frames[0].transform).m41,
      endDx: new globalThis.DOMMatrix(frames.at(-1).transform).m41,
    }
  })
  expect(jSlide).not.toBeNull()
  expect(jSlide.startDx).toBeLessThan(-20)
  expect(jSlide.endDx).toBe(0)

  // 帧 5 -> 6：i 首次出现于下标 0（绝不能从 j 或 pivot 飞来）
  await button(page, '下一步').click()
  const ptrI = page.locator('[data-pointer="i"]')
  await expect(ptrI).toHaveAttribute('data-pointer-index', '0')
  expect(await ptrI.evaluate((el) => el.getAnimations().length)).toBe(0)

  // 同槽多指针 + 窄屏 320×568 抽查：帧 15 中 i 与 j 同在下标 0，彼此错开且不与下标数字重叠
  await seek(page, 15)
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  const rects = await page.locator('.cv').evaluate((svg) => {
    const pointers = [...svg.querySelectorAll('[data-pointer]')].map((el) => {
      const r = el.getBoundingClientRect()
      return {
        id: el.dataset.pointer,
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
      }
    })
    const indices = [...svg.querySelectorAll('.cv__idx')].map((el) => {
      const r = el.getBoundingClientRect()
      return {
        text: el.textContent?.trim(),
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
      }
    })
    return { pointers, indices }
  })
  expect(rects.pointers.length).toBeGreaterThanOrEqual(2)
  for (let a = 0; a < rects.pointers.length; a++) {
    for (let b = a + 1; b < rects.pointers.length; b++) {
      assertNoOverlap(
        rects.pointers[a],
        rects.pointers[b],
        `指针 ${rects.pointers[a].id} 与 ${rects.pointers[b].id}`,
      )
    }
    for (const idx of rects.indices) {
      assertNoOverlap(rects.pointers[a], idx, `指针 ${rects.pointers[a].id} 与下标 ${idx.text}`)
    }
  }
})

test('变量变化只标真变化项，回退显示反向变化，拖动预览与减动画不播动画', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/graph/dijkstra?step=4')
  const values = page.locator('.values')
  if (isMobile) await values.getByRole('button', { name: /查看变量/ }).click()

  // 前进到第 5 帧（0-based index 5，展示 dist[F] ∞ → 5）
  await button(page, '下一步').click()
  const distF = values.locator('button[aria-pressed]').filter({ hasText: 'dist[F]' })
  const forwardDelta = distF.locator('.delta')
  await expect(forwardDelta).toContainText('∞ → 5')
  await expect(forwardDelta).toHaveAttribute('data-direction', 'forward')

  // 未变化的变量不应带 .delta 且无动画
  const unchanged = values.locator('button[aria-pressed] span:not(.delta)')
  expect(await unchanged.count()).toBeGreaterThan(0)
  expect(await unchanged.evaluateAll((els) => els.flatMap((el) => el.getAnimations()).length)).toBe(
    0,
  )

  // 正向动画确实在变化项上播放
  const forwardAnimName = await forwardDelta.evaluate((el) => {
    const [anim] = el.getAnimations()
    return anim?.animationName ?? ''
  })
  expect(forwardAnimName).toBeTruthy()

  // 回退一步：dist[F] 应显示反向恢复（∞ ← 5），且带有反向标记与不同动画
  await button(page, '上一步').click()
  const reverseDelta = distF.locator('.delta.delta--reverse')
  await expect(reverseDelta).toContainText('∞ ← 5')
  await expect(reverseDelta).toHaveAttribute('data-direction', 'backward')
  const reverseAnimName = await reverseDelta.evaluate((el) => {
    const [anim] = el.getAnimations()
    return anim?.animationName ?? ''
  })
  expect(reverseAnimName).toBeTruthy()
  expect(reverseAnimName).not.toBe(forwardAnimName)

  // 拖动预览时不播动画，松手落定也不闪
  const s = slider(page)
  const box = await s.boundingBox()
  await s.dispatchEvent('pointerdown', {
    pointerId: 1,
    clientX: box.x + box.width * 0.5,
    clientY: box.y + box.height / 2,
  })
  await s.evaluate((el) => {
    el.value = '5'
    el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
  })
  await expect(values).toHaveClass(/still/)
  expect(
    await values
      .locator('.delta')
      .evaluateAll((els) => els.flatMap((el) => el.getAnimations()).length),
  ).toBe(0)
  await s.dispatchEvent('change')
  await page.evaluate(() =>
    globalThis.dispatchEvent(new globalThis.PointerEvent('pointerup', { pointerId: 1 })),
  )
  expect(
    await values
      .locator('.delta')
      .evaluateAll((els) => els.flatMap((el) => el.getAnimations()).length),
  ).toBe(0)

  // 减少动画生效：不播动画但变化箭头与数值仍保留
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button(page, '上一步').click()
  await expect(distF.locator('.delta')).toContainText('∞ ← 5')
  expect(
    await values
      .locator('.delta')
      .evaluateAll((els) => els.flatMap((el) => el.getAnimations()).length),
  ).toBe(0)
})
