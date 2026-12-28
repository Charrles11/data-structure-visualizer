import { expect, test } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
async function openCode(page, slug, mobile) {
  await page.goto('/algorithms/' + slug)
  if (mobile) await button(page, '代码').click()
  await expect(page.locator('.cp__body, .code-list')).toBeVisible()
}

// 暂停真实行标，分别量起点、中途和终点，慢机器上也不依赖定时截图。
async function sample(page, name = '下一步') {
  return button(page, name).evaluate(async (el) => {
    const doc = el.ownerDocument
    const active = () => doc.querySelector('.cp__line.is-on,.code-list .is-current')
    const from = active()
    el.click()
    await Promise.resolve()
    const line = active()
    const mark = line.querySelector('.cp__indicator,.code-indicator')
    const animation = mark?.getAnimations()[0]
    if (!animation) return null
    animation.pause()
    const duration = animation.effect.getTiming().duration
    const y = (e) => e.getBoundingClientRect().top
    const points = [0, 0.4, 1].map((t) => {
      animation.currentTime = t * duration
      return y(mark)
    })
    animation.currentTime = duration * 0.4
    return { duration, points, from: y(from), to: y(line) }
  })
}

function checkMove(result) {
  expect(result).not.toBeNull()
  const {
    duration,
    points: [start, mid, end],
    from,
    to,
  } = result
  expect(duration).toBeGreaterThanOrEqual(100)
  expect(duration).toBeLessThanOrEqual(160)
  expect(Math.abs(start - from)).toBeLessThan(1.5)
  expect(Math.abs(end - to)).toBeLessThan(1.5)
  expect(mid).toBeGreaterThan(Math.min(start, end))
  expect(mid).toBeLessThan(Math.max(start, end))
}

test('B 树短移以折行后的实际高度为准，跨段跳转立即停止旧标记', async ({ page, isMobile }) => {
  await openCode(page, 'search/b-tree?step=5', isMobile)
  const line = page.locator('.cp__line.is-on')
  await expect(line).toContainText('mid =')
  const result = await sample(page)
  await expect(line).toContainText('NewRoot')
  checkMove(result)
  if (isMobile) expect(result.to - result.from).toBeGreaterThan(3 * 21)
  expect(await sample(page)).toBeNull()
  await expect(line).not.toContainText('NewRoot')
  await expect(line).toBeInViewport({ ratio: 0.98 })
  await expect(page.locator('.cp__indicator')).toHaveCount(1)
})

test('折行后每个行号仍对齐首行，切语言、缩放和末帧均完整可读', async ({ page, isMobile }) => {
  await page.setViewportSize(isMobile ? { width: 320, height: 568 } : { width: 1093, height: 614 })
  await openCode(page, 'string/string-kmp?step=6', isMobile)
  for (const mode of ['c', 'cpp']) {
    await page.getByLabel('选择代码语言').selectOption(mode)
    const panel = page.locator('.cp__body')
    await expect(panel.locator('[aria-current]')).toContainText('else j = next[j];')
    const { offset, overflow, overlap } = await panel.evaluate((el) => {
      const lines = el.querySelectorAll('.cp__line')
      const nums = [...el.querySelectorAll('.cp__num')]
      return {
        offset: Math.max(
          ...nums.map((n, i) =>
            Math.abs(n.getBoundingClientRect().top - lines[i].getBoundingClientRect().top),
          ),
        ),
        overflow: el.scrollWidth - el.clientWidth,
        overlap: Math.max(...[...lines].map((line) => line.scrollHeight - line.clientHeight)),
      }
    })
    expect(overflow).toBeLessThanOrEqual(1)
    expect(offset).toBeLessThan(1.5)
    expect(overlap).toBeLessThanOrEqual(1)
    await expect(panel.locator('[aria-current]')).toBeInViewport({ ratio: 0.98 })
  }
  if (isMobile) await page.setViewportSize({ width: 640, height: 360 })
  const slider = page.locator('.slider input')
  await slider.evaluate((el) => {
    el.value = el.max
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await expect(page.locator('.cp__line.is-on')).toBeInViewport({ ratio: 0.98 })
})

test('冒泡切到代码后单步、回退对齐，拖动和减动中断高亮', async ({ page, isMobile }) => {
  await openCode(page, 'sort/bubble-sort?step=5', isMobile)
  const slider = page.locator('.slider input')
  // 精讲时由比较进入交换，两个动作落在相邻行。
  if (isMobile) await button(page, '画布').click()
  await page.getByLabel('演示模式').selectOption('detail')
  if (isMobile) await button(page, '代码').click()
  await slider.evaluate((el) => {
    el.value = '1'
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await expect(page.locator('.cp__line.is-on')).toContainText('if (A[j]')
  checkMove(await sample(page))
  const mark = page.locator('.cp__indicator')
  await expect(page.locator('.cp__line.is-on')).toContainText('swap(')
  await mark.evaluate((el) => el.getAnimations().forEach((a) => a.finish()))
  checkMove(await sample(page, '上一步'))
  await slider.evaluate((el) => {
    el.value = '2'
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await expect(page.locator('.cp__line.is-on')).toContainText('swap(')
  expect(await mark.evaluate((el) => el.getAnimations().length)).toBe(0)
  await slider.dispatchEvent('keydown', { key: 'Escape' })
  await expect(page.locator('.cp__line.is-on')).toContainText('if (A[j]')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await sample(page)).toBeNull()
})

test('BFS 检查行短移，C++ 三位行号、整组发现和间隔跳过都可读', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await openCode(page, 'graph/bfs?step=11', isMobile)
  checkMove(await sample(page))
  await button(page, 'C++17 可编译示例').click()
  const list = page.locator('.code-list')
  const selected = list.locator('.is-current')
  await expect(selected).toHaveCount(3)
  const checkGroup = async (expected) => {
    await expect
      .poll(() =>
        list.evaluate((el) => {
          const rows = [...el.querySelectorAll('li')]
          return rows.flatMap((r, i) => (r.classList.contains('is-current') ? [i + 1] : []))
        }),
      )
      .toEqual(expected)
    expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    for (const row of await selected.all()) await expect(row).toBeInViewport({ ratio: 0.98 })
    expect(await list.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
  }
  await checkGroup([102, 103, 104])
  await page.locator('.slider input').evaluate((el) => {
    el.value = '18'
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await checkGroup([96, 98])
})

test('代码和变量联动前，设置展开的同一轮交互即可选择倍速并退出', async ({ page }) => {
  await page.goto('/algorithms/list/linked-list-insert?step=1')
  const focused = await page.locator('.pl__settings').evaluate((panel) => {
    panel.querySelector('summary').click()
    const speed = panel.querySelector('[aria-label="播放速度"]')
    speed.focus()
    return speed === panel.ownerDocument.activeElement
  })
  expect(focused).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.locator('.pl__settings summary')).toBeFocused()
})
