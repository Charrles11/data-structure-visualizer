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

async function readMotion(locator) {
  return locator.evaluate((el) => {
    const [anim] = el.getAnimations()
    if (!anim) return null
    const frames = anim.effect.getKeyframes().filter((f) => f.transform)
    const points = frames.map((f) => {
      const m = new globalThis.DOMMatrix(f.transform)
      return { x: m.m41, y: m.m42 }
    })
    return {
      start: points[0],
      end: points.at(-1),
      points,
      duration: anim.effect.getTiming().duration,
    }
  })
}

test('顺序栈入栈从上方进入、出栈离场且保留旧值，回退/连点/切后台/减动画/倍速无残影', async ({
  page,
}) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/stack/stack-array?step=1')

  // 帧 1 -> 2：Push 20 到下标 1，从上方入槽，top 指针右移 0 -> 1
  await button(page, '下一步').click()
  const enterCell = page.locator('[data-slot-index="1"]')
  const topBadge = page.locator('[data-queue-pointer="top"]')
  await expect(topBadge).toHaveAttribute('data-pointer-index', '1')

  const enterMotion = await readMotion(enterCell)
  expect(enterMotion).not.toBeNull()
  expect(enterMotion.start.y).toBeLessThan(-20)
  expect(enterMotion.end.y).toBe(0)
  expect(enterMotion.duration).toBeLessThanOrEqual(1100)

  const topMotion = await readMotion(topBadge)
  expect(topMotion).not.toBeNull()
  expect(topMotion.start.x).toBeLessThan(-20)
  expect(topMotion.end.x).toBe(0)

  // 帧 5 -> 6：Pop 40（下标 3），离场副本向上淡出，底层槽仍保留旧值并带 is-excluded
  await seek(page, 5)
  await page.waitForTimeout(220)
  await button(page, '下一步').click()
  await expect(topBadge).toHaveAttribute('data-pointer-index', '2')

  const ghost = page.locator('.sq-ghost[data-sq-leave="top"]')
  await expect(ghost).toHaveCount(1)
  const ghostMotion = await readMotion(ghost)
  expect(ghostMotion).not.toBeNull()
  expect(ghostMotion.start.y).toBe(0)
  expect(ghostMotion.end.y).toBeLessThan(-20)

  const staleSlot = page.locator('[data-slot-index="3"]')
  await expect(staleSlot).toHaveClass(/is-excluded/)
  await expect(staleSlot).toContainText('40')

  // 回退立即取消动画并清掉离场副本，不留残影
  await button(page, '上一步').click()
  await expect(topBadge).toHaveAttribute('data-pointer-index', '3')
  await expect(page.locator('.sq-ghost')).toHaveCount(0)

  // 2x 倍速下动效不超过单步间隔 550ms
  await setSpeed(page, 2)
  await page.waitForTimeout(220)
  await button(page, '下一步').click()
  const fastGhost = await readMotion(page.locator('.sq-ghost[data-sq-leave="top"]'))
  expect(fastGhost).not.toBeNull()
  expect(fastGhost.duration).toBeLessThanOrEqual(550)

  // 切后台（visibilitychange）立即取消并清理残影
  await page.evaluate(() => {
    Object.defineProperty(globalThis.document, 'hidden', { configurable: true, value: true })
    globalThis.document.dispatchEvent(new globalThis.Event('visibilitychange'))
  })
  await expect(page.locator('.sq-ghost')).toHaveCount(0)
  await page.evaluate(() => {
    Object.defineProperty(globalThis.document, 'hidden', { configurable: true, value: false })
  })

  // 减动画模式：不播位移动画、不产生残影，但数据与 top 指针位置信息完整
  await setSpeed(page, 1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seek(page, 5)
  await page.waitForTimeout(220)
  await button(page, '下一步').click()
  await expect(topBadge).toHaveAttribute('data-pointer-index', '2')
  await expect(page.locator('.sq-ghost')).toHaveCount(0)
  expect(await topBadge.evaluate((el) => el.getAnimations().length)).toBe(0)

  expect(errors).toEqual([])
})

test('顺序队列入队从右进入，出队从左离开且前端空位保留、后续元素不整体左移', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/stack/queue-array?step=0')

  // 帧 0 -> 1：EnQueue 10 到下标 0，从右侧进入，rear 从 0 滑到 1
  await button(page, '下一步').click()
  const slot0 = page.locator('[data-slot-index="0"]')
  const rearBadge = page.locator('[data-queue-pointer="rear"]')
  await expect(rearBadge).toHaveAttribute('data-pointer-index', '1')

  const enterMotion = await readMotion(slot0)
  expect(enterMotion).not.toBeNull()
  expect(enterMotion.start.x).toBeGreaterThan(20)
  expect(enterMotion.end.x).toBe(0)

  const rearMotion = await readMotion(rearBadge)
  expect(rearMotion).not.toBeNull()
  expect(rearMotion.start.x).toBeLessThan(-20)
  expect(rearMotion.end.x).toBe(0)

  // 帧 3 -> 4：DeQueue 10，记录出队前下标 1(20) 与下标 2(30) 的横坐标
  await seek(page, 3)
  await page.waitForTimeout(220)
  const beforeX1 = await page.locator('[data-slot-index="1"] rect').getAttribute('x')
  const beforeX2 = await page.locator('[data-slot-index="2"] rect').getAttribute('x')

  await button(page, '下一步').click()
  const frontBadge = page.locator('[data-queue-pointer="front"]')
  await expect(frontBadge).toHaveAttribute('data-pointer-index', '1')

  // 出队元素向左离场
  const ghost = page.locator('.sq-ghost[data-sq-leave="left"]')
  await expect(ghost).toHaveCount(1)
  const leaveMotion = await readMotion(ghost)
  expect(leaveMotion).not.toBeNull()
  expect(leaveMotion.end.x).toBeLessThan(-20)

  // front 指针平滑右移 0 -> 1
  const frontMotion = await readMotion(frontBadge)
  expect(frontMotion).not.toBeNull()
  expect(frontMotion.start.x).toBeLessThan(-20)
  expect(frontMotion.end.x).toBe(0)

  // 前端空位保留且后续元素不左移、不触发位移动画
  await expect(page.locator('[data-slot-index="0"] rect')).toHaveClass(/is-blank/)
  expect(await page.locator('[data-slot-index="1"] rect').getAttribute('x')).toBe(beforeX1)
  expect(await page.locator('[data-slot-index="2"] rect').getAttribute('x')).toBe(beforeX2)
  expect(
    await page.locator('[data-slot-index="1"]').evaluate((el) => el.getAnimations().length),
  ).toBe(0)
  expect(
    await page.locator('[data-slot-index="2"]').evaluate((el) => el.getAnimations().length),
  ).toBe(0)
})

test('循环队列尾到头回绕走外侧弧线而非横向横穿，减动画仍保留回绕路径提示', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/stack/queue-circular?step=8')

  const rearBadge = page.locator('[data-queue-pointer="rear"]')
  await expect(rearBadge).toHaveAttribute('data-pointer-index', '7')

  // 帧 8 -> 9：EnQueue 80 到下标 7，rear 从 7 回绕到 0
  await button(page, '下一步').click()
  await expect(rearBadge).toHaveAttribute('data-pointer-index', '0')

  const wrapArc = page.locator('.queue-wrap-arc[data-wrap="rear"]')
  await expect(wrapArc).toHaveCount(1)

  const rearMotion = await readMotion(rearBadge)
  expect(rearMotion).not.toBeNull()
  expect(rearMotion.start.x).toBeGreaterThan(200)
  expect(rearMotion.end.x).toBe(0)
  // 中途必须走外侧下绕（y 偏移显著为正），而不是沿 y=0 横向扫回
  const maxMidY = Math.max(...rearMotion.points.map((p) => p.y))
  expect(maxMidY).toBeGreaterThan(15)

  // 减动画模式下无位移 Web Animation，但回绕弧线提示仍在（信息不丢失）
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seek(page, 8)
  await page.waitForTimeout(220)
  await button(page, '下一步').click()
  await expect(rearBadge).toHaveAttribute('data-pointer-index', '0')
  expect(await rearBadge.evaluate((el) => el.getAnimations().length)).toBe(0)
  await expect(wrapArc).toHaveCount(1)
})

test('双端队列左右两端入队方向一致，括号匹配入出栈与指针清晰无残影', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/stack/queue-deque?step=0')

  // 帧 0 -> 1：队尾写入 10（从右侧进入）
  await button(page, '下一步').click()
  const rearEnter = await readMotion(page.locator('[data-slot-index="3"]'))
  expect(rearEnter).not.toBeNull()
  expect(rearEnter.start.x).toBeGreaterThan(20)

  // 帧 1 -> 2：rear 右移 3 -> 4
  await page.waitForTimeout(540)
  await button(page, '下一步').click()
  const rearMove = await readMotion(page.locator('[data-queue-pointer="rear"]'))
  expect(rearMove).not.toBeNull()
  expect(rearMove.start.x).toBeLessThan(-20)

  // 帧 4 -> 5：队头入队前移 front（3 -> 2，向左滑动）
  await seek(page, 4)
  await page.waitForTimeout(220)
  await button(page, '下一步').click()
  const frontMove = await readMotion(page.locator('[data-queue-pointer="front"]'))
  expect(frontMove).not.toBeNull()
  expect(frontMove.start.x).toBeGreaterThan(20)

  // 帧 5 -> 6：队头写入 5（从左侧进入）
  await page.waitForTimeout(540)
  await button(page, '下一步').click()
  const frontEnter = await readMotion(page.locator('[data-slot-index="2"]'))
  expect(frontEnter).not.toBeNull()
  expect(frontEnter.start.x).toBeLessThan(-20)

  // 320×568 窄屏抽查：front 与 rear 徽标不互相重叠
  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 568 })
    const boxes = await page.locator('.cv').evaluate((svg) => {
      const f = svg.querySelector('[data-queue-pointer="front"]')?.getBoundingClientRect()
      const r = svg.querySelector('[data-queue-pointer="rear"]')?.getBoundingClientRect()
      return { f, r }
    })
    expect(boxes.f).toBeTruthy()
    expect(boxes.r).toBeTruthy()
    const overlapX = Math.min(boxes.f.right, boxes.r.right) - Math.max(boxes.f.left, boxes.r.left)
    const overlapY = Math.min(boxes.f.bottom, boxes.r.bottom) - Math.max(boxes.f.top, boxes.r.top)
    expect(overlapX > 1 && overlapY > 1).toBe(false)
  }

  // 切课到括号匹配：入栈从上进入，出栈向上离场，切课与完成后无残影
  await page.goto('/algorithms/stack/stack-bracket?step=1')
  await button(page, '下一步').click()
  const bracketEnter = await readMotion(page.locator('[data-slot-index="1"]'))
  expect(bracketEnter).not.toBeNull()
  expect(bracketEnter.start.y).toBeLessThan(-20)

  await seek(page, 3)
  await page.waitForTimeout(220)
  await button(page, '下一步').click()
  const bracketGhost = page.locator('.sq-ghost[data-sq-leave="top"]')
  await expect(bracketGhost).toHaveCount(1)
  const bracketLeave = await readMotion(bracketGhost)
  expect(bracketLeave).not.toBeNull()
  expect(bracketLeave.end.y).toBeLessThan(-20)

  // 动画结束后离场副本自动清除
  await page.waitForTimeout(600)
  await expect(page.locator('.sq-ghost')).toHaveCount(0)
})
