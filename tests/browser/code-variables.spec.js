import { expect, test } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })

/** 点一下展开按钮，把过渡停在中途量高度。不靠逐帧采样，机器再忙结果也一样。 */
const toggleAndMeasure = (values) =>
  values.evaluate(async (el) => {
    const height = () => el.getBoundingClientRect().height
    const from = height()
    el.querySelector('button[aria-expanded]').click()
    await new Promise((resolve) => globalThis.setTimeout(resolve))
    const motion = el
      .getAnimations()
      .find((item) => item.effect.getKeyframes().some((frame) => 'height' in frame))
    if (!motion) return { from, middle: null, to: height() }
    motion.pause()
    motion.currentTime = 30
    const middle = height()
    const duration = motion.effect.getTiming().duration
    motion.finish()
    await motion.finished
    return { from, middle, to: height(), duration }
  })
test('变量展开收起与详情过渡时长合规，快速开关 5 次无残留，减少动画直接到位', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/graph/dijkstra?step=5')

  const values = page.locator('.values')
  const toggle = values.getByRole('button', { name: /查看变量|收起变量/ })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')

  // 展开与收起都要量到真实的中间高度，只查样式时长会漏掉「没有动」。
  for (const state of ['true', 'false']) {
    const { from, middle, to, duration } = await toggleAndMeasure(values)
    await expect(toggle).toHaveAttribute('aria-expanded', state)
    // 手机上展开一定会变高；桌面内容可能本来就占一行。
    if (isMobile) expect(Math.abs(to - from)).toBeGreaterThan(1)
    if (Math.abs(to - from) < 1) continue
    expect(middle).toBeGreaterThan(Math.min(from, to))
    expect(middle).toBeLessThan(Math.max(from, to))
    expect(duration).toBeGreaterThanOrEqual(120)
    expect(duration).toBeLessThanOrEqual(160)
  }
  // 快速开关 5 次，最终停在展开态且无残留
  for (let i = 0; i < 5; i++) await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(toggle).toContainText('收起变量')

  // 点击变量项打开详情，检查详情过渡时长在 160–200ms
  const chip = values.locator('button[aria-pressed]').first()
  await chip.click()
  const history = values.locator('.history')
  await expect(history).toHaveCount(1)
  const detailDuration = await history.evaluate((el) =>
    Number.parseFloat(globalThis.getComputedStyle(el).transitionDuration),
  )
  expect(detailDuration).toBeGreaterThanOrEqual(0.16)
  expect(detailDuration).toBeLessThanOrEqual(0.2)

  // 快速开关变量详情 5 次（当前已开 -> 5 次后应关闭），无残留
  for (let i = 0; i < 5; i++) await chip.click()
  await expect(chip).toHaveAttribute('aria-pressed', 'false')
  await expect(history).toHaveCount(0)

  // 减少动画模式下直接到位
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const direct = await toggleAndMeasure(values)
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(direct.middle).toBeNull()
})

test('临时回放（回看前后步骤）与拖动预览不被当成正式回退，不显示反向变化', async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/graph/dijkstra?step=5')

  // 正式回退一步：应当显示反向变化（确认前提有效）
  await button(page, '上一步').click()
  if (isMobile) {
    await page
      .locator('.values')
      .getByRole('button', { name: /查看变量/ })
      .click()
  }
  await expect(page.locator('.values .delta--reverse').first()).toBeVisible()

  // 拖动预览离开并回到当前帧：临时预览不得显示反向变化
  const slider = page.getByRole('group', { name: '播放控制' }).getByRole('slider')
  await slider.evaluate((el) => {
    el.value = '3'
    el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
  })
  await expect(page.locator('.values .delta--reverse')).toHaveCount(0)
  await slider.evaluate((el) => {
    el.value = '4'
    el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
  })
  await expect(page.locator('.values .delta--reverse')).toHaveCount(0)
  await slider.dispatchEvent('keydown', { key: 'Escape' })

  // 再次正式回退，然后触发「回看前后步骤」：临时回放全程不得显示反向变化
  await button(page, '下一步').click()
  await button(page, '上一步').click()
  await expect(page.locator('.values .delta--reverse').first()).toBeVisible()
  await button(page, '回看前后步骤').click()
  await expect(page.locator('.values .delta--reverse')).toHaveCount(0)
  await page.waitForTimeout(300)
  await expect(page.locator('.values .delta--reverse')).toHaveCount(0)
})

test('代码与画布切换、展开收起变量保持当前行可见、代码滚动与播放态，并保留区域标记与事件', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/graph/dijkstra?step=5')

  if (!isMobile) {
    // 保留五步引导依赖的三个 data-workbench-region 标记
    for (const region of ['workspace', 'canvas', 'code']) {
      await expect(page.locator(`[data-workbench-region="${region}"]`)).toBeVisible()
    }

    // 播放中展开/收起变量：不中断播放，当前执行行保持可见
    await button(page, '播放').click()
    await expect(button(page, '暂停')).toBeVisible()
    const toggle = page.locator('.values').getByRole('button', { name: /查看变量|收起变量/ })
    await toggle.click()
    await expect(button(page, '暂停')).toBeVisible()
    await expect(page.locator('.cp__line.is-on')).toBeInViewport()
    await toggle.click()
    await expect(button(page, '暂停')).toBeVisible()

    // CodePanel inspect 事件（切语言触发暂停）与 visit 事件（点击可执行行跳帧）
    await page.getByLabel('选择代码语言').selectOption('cpp')
    await expect(button(page, '播放')).toBeVisible()
    const beforeOut = await page.locator('.pl output').textContent()
    await page.locator('.cp__line[role="button"]').first().click()
    expect(await page.locator('.pl output').textContent()).not.toBe(beforeOut)
  } else {
    // 手机端：代码与画布页签来回切换后，当前行可见且保留代码滚动位置
    await button(page, '代码').click()
    await expect(page.locator('.cp__line.is-on')).toBeInViewport()
    const body = page.locator('.cp__body')
    const canScroll = await body.evaluate((el) => el.scrollHeight > el.clientHeight + 20)
    if (canScroll) {
      const targetTop = await body.evaluate((el) => {
        const line = el.querySelector('.cp__line.is-on')
        const lineTop = line.offsetTop
        const desired = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, lineTop - 40))
        el.scrollTop = desired
        el.dispatchEvent(new globalThis.Event('scroll'))
        return el.scrollTop
      })
      await button(page, '画布').click()
      await button(page, '代码').click()
      await expect(page.locator('.cp__line.is-on')).toBeInViewport()
      expect(Math.abs((await body.evaluate((el) => el.scrollTop)) - targetTop)).toBeLessThanOrEqual(
        4,
      )
    }
  }
})

test('展开过渡中换帧，溢出提示立即按新内容更新', async ({ page, isMobile }) => {
  test.skip(!isMobile, '「还有变量」只在窄屏出现')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/algorithms/stack/stack-expression')
  const values = page.locator('.values')
  await expect(values).toBeVisible()
  const heightMotions = () =>
    values.evaluate(
      (el) =>
        el
          .getAnimations()
          .filter((item) => item.effect.getKeyframes().some((frame) => 'height' in frame)).length,
    )
  // 把过渡停在中途再换帧，保证每次都测到「过渡没结束」的情形。
  await values.evaluate(async (el) => {
    el.querySelector('button[aria-expanded]').click()
    await new Promise((resolve) => globalThis.setTimeout(resolve))
    el.getAnimations().forEach((item) => item.pause())
  })
  expect(await heightMotions()).toBe(1)
  await page.locator('.slider input').evaluate((el) => {
    el.value = '6'
    el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
  })
  await expect(page.locator('.pl output')).toHaveText('7 / 15')
  expect(await heightMotions()).toBe(0)
  // 提示必须和真实溢出一致：装得下就不提示，装不下就提示。
  const overflow = await values.evaluate((el) => el.scrollHeight - el.clientHeight)
  await expect(page.getByRole('button', { name: '还有变量 ↓' })).toHaveCount(overflow > 2 ? 1 : 0)
})
