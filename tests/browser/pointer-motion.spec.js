import { expect, test } from '@playwright/test'
import { openData } from './open-data.js'
import { readMotion, recordMotions, step } from './motion-log.js'

test.beforeEach(({ page }) => recordMotions(page))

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

test('折半查找跨越多格只收缩区间，指针直接落位，回退、拖动和减动不补播', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/search/binary-search?step=1')

  const low = page.locator('[data-pointer="low"]')
  const high = page.locator('[data-pointer="high"]')
  await expect(low).toHaveAttribute('data-pointer-index', '0')
  await expect(high).toHaveAttribute('data-pointer-index', '9')

  // 前进到第 2 帧：low 从 0 移到 5，high 不动
  await step(page)
  await expect(low).toHaveAttribute('data-pointer-index', '5')
  await expect(high).toHaveAttribute('data-pointer-index', '9')

  // 跳过的四格没有逐一检查。只让区间收缩，边界标签从第一帧就指向 5。
  expect(await low.evaluate((el) => globalThis.__motions.some((entry) => entry.el === el))).toBe(
    false,
  )
  expect(await readMotion(page.locator('.search-range'))).not.toBeNull()
  await checkMarkers(page)

  // 未移动的 high 不应启动位移动画
  expect(await high.evaluate((el) => el.getAnimations().length)).toBe(0)

  // 回退立即取消动画并回到槽 0
  await button(page, '上一步').click()
  await expect(low).toHaveAttribute('data-pointer-index', '0')
  expect(await low.evaluate((el) => el.getAnimations().length)).toBe(0)

  // 倍速切换不改变直接落位的语义
  await setSpeed(page, 2)
  await step(page)
  await expect(low).toHaveAttribute('data-pointer-index', '5')
  expect(await low.evaluate((el) => globalThis.__motions.some((entry) => entry.el === el))).toBe(
    false,
  )

  // 连续快速点击下一步：取消旧动画且落点正确
  await button(page, '下一步').evaluate((el) => {
    globalThis.__motions.length = 0
    el.click()
    el.click()
  })
  await expect(high).toHaveAttribute('data-pointer-index', '6')
  expect(await high.evaluate((el) => globalThis.__motions.some((entry) => entry.el === el))).toBe(
    false,
  )
  expect(await high.evaluate((el) => el.getAnimations().length)).toBe(0)

  // 拖动后松手：无动画且落点准确
  await seek(page, 2)
  await expect(low).toHaveAttribute('data-pointer-index', '5')
  expect(await low.evaluate((el) => el.getAnimations().length)).toBe(0)

  // 减少动画生效：不播位移但指针信息完整
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seek(page, 1)
  await step(page)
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
  await step(page)
  const ptrJ = page.locator('[data-pointer="j"]')
  await expect(ptrJ).toHaveAttribute('data-pointer-index', '0')
  expect(await ptrJ.evaluate((el) => el.getAnimations().length)).toBe(0)

  // 帧 4 -> 5：跳步后立即单步前进，j 从 0 平滑移到 1
  await seek(page, 4)
  await step(page)
  await expect(ptrJ).toHaveAttribute('data-pointer-index', '1')
  const jSlide = await readMotion(ptrJ)
  expect(jSlide).not.toBeNull()
  expect(jSlide.start.x).toBeLessThan(-20)
  expect(jSlide.end.x).toBe(0)
  expect(jSlide.duration).toBeGreaterThanOrEqual(140)
  expect(jSlide.duration).toBeLessThanOrEqual(220)

  // 帧 5 -> 6：i 首次出现于下标 0（绝不能从 j 或 pivot 飞来）
  await step(page)
  const ptrI = page.locator('[data-pointer="i"]')
  await expect(ptrI).toHaveAttribute('data-pointer-index', '0')
  expect(await ptrI.evaluate((el) => el.getAnimations().length)).toBe(0)

  // 同槽多指针 + 窄屏 320×568 抽查：帧 15 中 i 与 j 同在下标 0，彼此错开且不与下标数字重叠
  await seek(page, 14)
  await step(page)
  await expect(ptrI).toHaveAttribute('data-pointer-index', '0')
  await expect(ptrJ).toHaveAttribute('data-pointer-index', '0')
  expect(await ptrJ.evaluate((el) => globalThis.__motions.some((entry) => entry.el === el))).toBe(
    false,
  )
  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 568 })
    await expect(page.locator('.pan-hint')).toHaveCount(0)
    await expect
      .poll(() =>
        page
          .locator('svg.cv')
          .evaluate((el) => el.viewBox.baseVal.height === el.parentElement.clientHeight),
      )
      .toBe(true)
  }
  await checkMarkers(page)
  await setSpeed(page, 2)
  await seek(page, 4)
  await step(page)
  const fast = await readMotion(ptrJ)
  expect(fast.duration).toBeGreaterThanOrEqual(140)
  expect(fast.duration).toBeLessThan(jSlide.duration)
})

async function checkMarkers(page) {
  const { markers, indices, overflow } = await page.locator('svg.cv').evaluate((svg) => {
    const viewport = svg.parentElement.getBoundingClientRect()
    const box = (node) => node.getBoundingClientRect().toJSON()
    const markers = [...svg.querySelectorAll('[data-pointer]')].map((el) => {
      const label = el.querySelector('text')
      const size = parseFloat(globalThis.getComputedStyle(label).fontSize) * label.getScreenCTM().a
      const rect = box(el)
      return {
        ...rect,
        id: el.dataset.pointer,
        index: Number(el.dataset.pointerIndex),
        size,
        clipped: rect.top < viewport.top - 1 || rect.bottom > viewport.bottom + 1,
      }
    })
    return {
      markers,
      indices: [...svg.querySelectorAll('.cv__idx')].map(box),
      overflow: globalThis.document.documentElement.scrollWidth - globalThis.innerWidth,
    }
  })
  expect(overflow).toBeLessThanOrEqual(0)
  expect(markers.length).toBeGreaterThan(0)
  for (const [i, marker] of markers.entries()) {
    expect(marker.size, marker.id).toBeGreaterThanOrEqual(10)
    expect(marker.clipped, marker.id).toBe(false)
    const cell = indices[marker.index]
    expect(
      Math.abs(marker.left + marker.width / 2 - (cell.left + cell.width / 2)),
      marker.id,
    ).toBeLessThan(1.5)
    for (const other of markers.slice(i + 1))
      assertNoOverlap(marker, other, marker.id + ' / ' + other.id)
    for (const index of indices) assertNoOverlap(marker, index, marker.id + ' / 下标')
  }
}

test('折半查找默认十格在 320 宽屏幕不需要横向滚动，能看到两端和中点', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/algorithms/search/binary-search?step=1')
  await expect(page.locator('[data-pointer="high"]')).toBeInViewport({ ratio: 0.99 })
  await expect(page.locator('[data-pointer="low"]')).toBeInViewport({ ratio: 0.99 })
  await expect(page.locator('svg.cv').getByText('mid', { exact: true })).toBeInViewport({
    ratio: 0.99,
  })
  await expect(page.locator('.pan-hint')).toHaveCount(0)
  await checkMarkers(page)
})

test('快排三个标记同槽，旋转和回退后都在可视区', async ({ page, isMobile }) => {
  await page.goto('/algorithms/sort/quick-sort')
  await seek(page, 12)
  const pointers = page.locator('[data-pointer-index="3"]')
  await expect(pointers).toHaveCount(3)
  await checkMarkers(page)
  if (isMobile) {
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [640, 360],
      [844, 390],
      [360, 640],
    ]) {
      await page.setViewportSize({ width, height })
      await expect(page.locator('.cvw')).toBeVisible()
      await expect(async () => {
        await checkMarkers(page)
        await expect(page.locator('.wb__desc')).toBeInViewport({ ratio: 0.99, timeout: 350 })
        await expect(page.locator('[data-pointer="p"]')).toBeInViewport({
          ratio: 0.99,
          timeout: 350,
        })
        const offset = await page.locator('.cv__note').evaluate((el) => {
          const note = el.getBoundingClientRect()
          const viewport = el.closest('.cvw').getBoundingClientRect()
          return Math.abs(note.left + note.width / 2 - viewport.left - viewport.width / 2)
        })
        expect(offset).toBeLessThan(2)
        const tallest = await page
          .locator('.cv__bar')
          .evaluateAll((bars) => Math.max(...bars.map((bar) => bar.getBoundingClientRect().height)))
        expect(tallest, '横屏也能区分柱高').toBeGreaterThanOrEqual(25)
      }).toPass({ timeout: 1500 })
    }
    await button(page, '放大图形').tap()
    await button(page, '还原图形').tap()
    await expect(slider(page)).toHaveValue('12')
    await checkMarkers(page)
  } else {
    for (const [width, height] of [
      [1440, 900],
      [1093, 614],
    ]) {
      await page.setViewportSize({ width, height })
      await expect(async () => checkMarkers(page)).toPass({ timeout: 1500 })
    }
  }
  await step(page, '上一步')
  await expect(page.locator('[data-pointer="high"]')).toHaveAttribute('data-pointer-index', '4')
  await step(page)
  await expect(pointers).toHaveCount(3)
  await checkMarkers(page)
})

test('Lomuto 左区为空时单列边界，不标记相邻子区间，长数组保持指针可读', async ({ page }) => {
  await page.goto('/algorithms/sort/quick-sort-lomuto')
  const sentinel = page.locator('.cv__boundary')
  for (const [frame, value] of [
    [4, -1],
    [19, 2],
  ]) {
    await seek(page, frame)
    await expect(sentinel).toContainText('i = ' + value)
    await expect(sentinel).toContainText('左区为空')
    await expect(page.locator('[data-pointer="i"]')).toHaveCount(0)
    await checkMarkers(page)
  }
  await seek(page, 6)
  await expect(sentinel).toHaveCount(0)
  await expect(page.locator('[data-pointer="i"]')).toHaveAttribute('data-pointer-index', '0')
  await openData(page)
  await page.getByLabel('输入演示数据').fill('-99,3,-99,15,9,21,-23,1,-17,55,19,24,79,50,97,99')
  await button(page, '创建').click()
  await button(page, '暂停').click()
  await seek(page, 4)
  const repeated = page.locator('[data-slot-index="0"]')
  await expect(repeated.locator('.cv__origin')).toBeVisible()
  await expect(repeated.locator('.cv__val')).toHaveText('-99')
  await repeated.evaluate((el) =>
    el.getAnimations({ subtree: true }).forEach((animation) => animation.finish()),
  )
  await expect
    .poll(() =>
      repeated.evaluate((el) => {
        const fill = (selector) => globalThis.getComputedStyle(el.querySelector(selector)).fill
        return fill('.cv__cell') !== fill('.cv__val')
      }),
    )
    .toBe(true)
  await seek(page, 32)
  await expect(page.locator('[data-pointer-index="14"]')).toHaveCount(2)
  await expect(page.locator('[data-pointer="j"]')).toBeInViewport({ ratio: 0.99 })
  await checkMarkers(page)
})

async function customize(page, course, values) {
  await page.goto('/algorithms/sort/' + course)
  await openData(page)
  await page.getByLabel('输入演示数据').fill(values)
  await button(page, '创建').click()
  await button(page, '暂停').click()
  await button(page, '自定义数据').click()
  await expect(page.locator('#demo-inputs')).toBeHidden()
}

test('长数组横移时左区提示始终完整，画布方向键只滚动不换帧', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 568, height: 320 })
  await customize(page, 'quick-sort-lomuto', '9,3,9,15,9,21,23,2,17,55,19,24,79,50,97,1')
  const viewport = page.locator('.cvw')
  const note = page.locator('.cv__boundary')
  for (const frame of [4, 32]) {
    await seek(page, frame)
    await expect(note).toBeInViewport({ ratio: 0.99 })
    await expect(page.locator('[data-pointer="j"]')).toBeInViewport({ ratio: 0.99 })
  }
  await viewport.focus()
  const before = await viewport.evaluate((el) => el.scrollLeft)
  await page.keyboard.press('ArrowLeft')
  await expect.poll(() => viewport.evaluate((el) => el.scrollLeft)).toBeLessThan(before)
  await page.keyboard.press('Home')
  await expect.poll(() => viewport.evaluate((el) => el.scrollLeft)).toBe(0)
  await expect(slider(page)).toHaveValue('32')
  await expect(note).toBeInViewport({ ratio: 0.99 })
})

test('折半插入同槽分离时 high 立即补位，low 不从 high 上穿过', async ({ page }) => {
  await customize(page, 'binary-insert-sort', '1,2')
  await seek(page, 1)
  await expect(page.locator('[data-pointer-index="0"]')).toHaveCount(2)
  await step(page)
  await expect(page.locator('[data-pointer="low"]')).toHaveAttribute('data-pointer-index', '1')
  expect(
    await page.evaluate(
      () => globalThis.__motions.filter((entry) => entry.el.hasAttribute('data-pointer')).length,
    ),
  ).toBe(0)
  await checkMarkers(page)
})

test('选择排序出现交换说明时，画布与指针的基线保持不动', async ({ page }) => {
  await customize(page, 'select-sort', '5,3,5,1')
  await seek(page, 2)
  const index = page.locator('.cv__idx').first()
  await expect(page.locator('[data-pointer="min"]')).toHaveAttribute('data-pointer-index', '3')
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        globalThis.requestAnimationFrame(() => globalThis.requestAnimationFrame(resolve)),
      ),
  )
  const top = (await index.boundingBox()).y
  await step(page)
  await expect(page.locator('.wb__diff')).toContainText('交换')
  await expect(page.locator('[data-travelling]')).toHaveCount(0)
  expect(Math.abs((await index.boundingBox()).y - top)).toBeLessThan(1)
  await step(page, '上一步')
  await expect(page.locator('[data-travelling]')).toHaveCount(0)
  expect(Math.abs((await index.boundingBox()).y - top)).toBeLessThan(1)
})

test('快排宽枢轴暂存后不缩列，提示停留在视口内', async ({ page }) => {
  await customize(page, 'quick-sort', '2147483647,1,2,3,4,5,6,7')
  await seek(page, 1)
  const svg = page.locator('svg.cv')
  const width = await svg.evaluate((el) => el.viewBox.baseVal.width)
  await step(page)
  await expect(page.locator('.cv__ghostText')).toContainText('2147483647')
  expect(await svg.evaluate((el) => el.viewBox.baseVal.width)).toBe(width)
  await expect(page.locator('.cv__ghostText')).toBeInViewport({ ratio: 0.99 })
})

test('折半插入 high 为负时隐藏标记，单元素查找失败后清除全部指针', async ({ page }) => {
  await page.goto('/algorithms/sort/binary-insert-sort')
  await seek(page, 1)
  await expect(page.locator('[data-pointer-index="0"]')).toHaveCount(2)
  await checkMarkers(page)
  await seek(page, 2)
  await expect(page.locator('[data-pointer="high"]')).toHaveCount(0)
  await page.goto('/algorithms/search/binary-search')
  await openData(page)
  const fields = page.locator('#demo-inputs input')
  await fields.first().fill('7')
  await fields.last().fill('9')
  await button(page, '创建').click()
  await button(page, '暂停').click()
  await button(page, '自定义数据').click()
  await seek(page, 1)
  await expect(page.locator('[data-pointer-index="0"]')).toHaveCount(2)
  await checkMarkers(page)
  await seek(page, 3)
  await expect(page.locator('[data-pointer], .search-range')).toHaveCount(0)
  await expect(page.locator('.wb__desc')).toContainText('查找失败')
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
  await step(page)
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
  const forwardAnimName = await forwardDelta.evaluate(
    (el) => globalThis.getComputedStyle(el).animationName,
  )
  expect(forwardAnimName).not.toBe('none')

  // 回退一步：dist[F] 应显示反向恢复（∞ ← 5），且带有反向标记与不同动画
  await button(page, '上一步').click()
  const reverseDelta = distF.locator('.delta.delta--reverse')
  await expect(reverseDelta).toContainText('∞ ← 5')
  await expect(reverseDelta).toHaveAttribute('data-direction', 'backward')
  const reverseAnimName = await reverseDelta.evaluate(
    (el) => globalThis.getComputedStyle(el).animationName,
  )
  expect(reverseAnimName).not.toBe('none')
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

test('Lomuto 首帧连续创建时回到画布，数据抽屉不会盖住重复值原下标', async ({ page, isMobile }) => {
  test.skip(!isMobile, '仅窄屏共享滚动区域')
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/algorithms/sort/quick-sort-lomuto')
  await openData(page)
  const panel = page.locator('.wb__pane--pointers')
  for (const input of ['2,2,2', '7,7,7']) {
    await page.getByLabel('输入演示数据').fill(input)
    await button(page, '创建').tap()
    await button(page, '暂停').tap()
    await expect(slider(page)).toHaveValue('0')
    await expect(page.locator('.cv__origin')).toHaveText(['原0', '原1', '原2'])
    await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBe(0)
    for (const label of await page.locator('.cv__origin').all())
      await expect(label).toBeInViewport({ ratio: 1 })
    await expect(button(page, '自定义数据')).toHaveAttribute('aria-expanded', 'true')
  }
})
