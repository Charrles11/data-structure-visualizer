import { expect, test } from '@playwright/test'

const tapOrClick = (locator, mobile) => (mobile ? locator.tap() : locator.click())

for (const entry of [
  {
    name: '工作台播放器设置面板（课程 03）',
    url: '/algorithms/list/linked-list-insert',
    details: '.pl__settings',
    panel: '.pl__settings-panel',
    resetName: '回到起点',
    stepNext: (page) =>
      page
        .getByRole('group', { name: '播放控制' })
        .getByRole('button', { name: '下一步', exact: true }),
    outside: (page) => page.locator('.wb__title'),
    output: (page) => page.getByRole('group', { name: '播放控制' }).locator('output'),
    initialOutput: '1 / 6',
  },
  {
    name: 'BFS 播放器设置面板',
    url: '/algorithms/graph/bfs',
    details: '.player-settings',
    panel: '.player-settings-content',
    resetName: '回到初始状态',
    stepNext: (page) => page.getByRole('button', { name: '下一步', exact: true }),
    outside: (page) => page.locator('h1'),
    output: (page) => page.locator('output[for="step-cursor"]'),
    initialOutput: '0 / 26',
  },
]) {
  test(`${entry.name}：外部点击、Esc、回到起点收起与焦点管理，改倍速/减少动画不收起`, async ({
    page,
    isMobile,
  }) => {
    await page.goto(entry.url)
    await tapOrClick(entry.stepNext(page), isMobile)

    const details = page.locator(entry.details)
    const summary = details.locator('summary')
    const panel = details.locator(entry.panel)
    const speed = panel.getByLabel('播放速度')
    const reduce = panel.getByRole('checkbox')
    const reset = panel.getByRole('button', { name: entry.resetName })

    // 1. 打开后改倍速、勾选减少动画：不收起且不抢焦点
    await tapOrClick(summary, isMobile)
    await expect(details).toHaveJSProperty('open', true)

    await speed.focus()
    await speed.selectOption('1.5')
    await expect(details).toHaveJSProperty('open', true)
    await expect(speed).toBeFocused()

    // 打开原生下拉框交互时按 Esc 不误关整个面板，再按一次 Esc 才关闭并回到设置按钮
    await speed.dispatchEvent('pointerdown')
    await page.keyboard.press('Escape')
    await expect(details).toHaveJSProperty('open', true)
    await page.keyboard.press('Escape')
    await expect(details).toHaveJSProperty('open', false)
    await expect(summary).toBeFocused()

    // 2. 重新打开，勾选减少动画不收起
    await tapOrClick(summary, isMobile)
    await expect(details).toHaveJSProperty('open', true)
    await reduce.check()
    await expect(details).toHaveJSProperty('open', true)
    await expect(reduce).toBeFocused()

    // 3. 点外部关闭，保留用户点击目标不抢焦点
    const outsideTarget = entry.outside(page)
    await tapOrClick(outsideTarget, isMobile)
    await expect(details).toHaveJSProperty('open', false)
    await expect(summary).not.toBeFocused()

    // 4. 点「回到起点 / 回到初始状态」：收起面板、归零、焦点不落到 body
    await tapOrClick(summary, isMobile)
    await expect(details).toHaveJSProperty('open', true)
    await tapOrClick(reset, isMobile)
    await expect(details).toHaveJSProperty('open', false)
    await expect(entry.output(page)).toHaveText(entry.initialOutput)
    const activeTag = await page.evaluate(() => globalThis.document.activeElement?.tagName)
    expect(activeTag).not.toBe('BODY')
    await expect(summary).toBeFocused()
  })
}

test('课程 18 第 7、8、10、14 帧展开变量可读，空间不足时显示可点「还有变量 ↓」且不遮挡说明', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/stack/stack-expression')
  if (isMobile) {
    await page.getByRole('button', { name: /查看变量/ }).tap()
  }
  const slider = page.locator('.slider input')

  for (const frameNum of [7, 8, 10, 14]) {
    await slider.evaluate((el, idx) => {
      el.value = String(idx)
      el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
      el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
    }, frameNum - 1)

    await expect(page.getByRole('group', { name: '播放控制' }).locator('output')).toHaveText(
      `${frameNum} / 15`,
    )

    const metrics = await page.evaluate(() => {
      const pane = globalThis.document.querySelector('.wb__pane')
      const paneR = pane?.getBoundingClientRect()
      const values = globalThis.document.querySelector('.values')
      const valR = values?.getBoundingClientRect()
      const step = globalThis.document.querySelector('.wb__step')
      const stepR = step?.getBoundingClientRect()
      const items = values ? [...values.querySelectorAll('button:not(.values__more)')] : []
      const lastItemR = items.at(-1)?.getBoundingClientRect()
      const cue = globalThis.document.querySelector('.values__more')
      const cueR = cue?.getBoundingClientRect()
      const overlaps = (a, b) =>
        Boolean(
          a &&
          b &&
          a.width > 0 &&
          a.height > 0 &&
          b.width > 0 &&
          b.height > 0 &&
          a.left < b.right - 0.5 &&
          a.right > b.left + 0.5 &&
          a.top < b.bottom - 0.5 &&
          a.bottom > b.top + 0.5,
        )
      return {
        overflowPx: values ? Math.max(0, Math.round(values.scrollHeight - values.clientHeight)) : 0,
        lastClippedPx:
          lastItemR && valR ? Math.max(0, Math.round(lastItemR.bottom - valR.bottom)) : 0,
        stepInPane: Boolean(
          stepR && paneR && stepR.top >= paneR.top - 1 && stepR.bottom <= paneR.bottom + 1,
        ),
        cueVisible: Boolean(cue && cueR && cueR.height > 0 && cueR.width > 0),
        cueOverlapsStep: overlaps(cueR, stepR),
        cueOverlapsAnyItem: items.some((el) => overlaps(cueR, el.getBoundingClientRect())),
      }
    })

    expect(metrics.stepInPane, `第 ${frameNum} 帧步骤说明应完整在可视区内`).toBe(true)
    expect(metrics.cueOverlapsStep).toBe(false)
    expect(metrics.cueOverlapsAnyItem).toBe(false)

    if (isMobile) {
      if (metrics.overflowPx > 2) {
        expect(metrics.cueVisible, `第 ${frameNum} 帧变量溢出时应显示「还有变量 ↓」`).toBe(true)
      } else {
        expect(metrics.lastClippedPx, `第 ${frameNum} 帧末项不应被裁切`).toBeLessThanOrEqual(1)
      }
    } else {
      expect(metrics.overflowPx).toBe(0)
      expect(metrics.cueVisible).toBe(false)
    }
  }

  // 在窄屏受限高度下强制触发变量区内部滚动，验证「还有变量 ↓」可点且滚到底后隐藏
  if (isMobile) {
    await page.setViewportSize({ width: 360, height: 500 })
    const moreBtn = page.getByRole('button', { name: '还有变量 ↓' })
    await expect(moreBtn).toBeVisible()
    await moreBtn.tap()
    await expect
      .poll(() => page.locator('.values').evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0)
    await page.locator('.values').evaluate((el) => {
      el.scrollTop = el.scrollHeight
      el.dispatchEvent(new globalThis.Event('scroll'))
    })
    await expect(moreBtn).toBeHidden()
  }
})

test('回归课程 03 错序第 5、6 帧：变量收起和展开时，滚动提示都不盖住变化行', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/list/linked-list-insert')
  await page.getByLabel('插入方式').selectOption('wrong-order')
  const next = page
    .getByRole('group', { name: '播放控制' })
    .getByRole('button', { name: '下一步', exact: true })

  for (let i = 0; i < 4; i += 1) await tapOrClick(next, isMobile)

  for (const frameNum of [5, 6]) {
    if (frameNum === 6) await tapOrClick(next, isMobile)
    await expect(page.getByRole('group', { name: '播放控制' }).locator('output')).toHaveText(
      `${frameNum} / 6`,
    )

    for (const expand of isMobile ? [false, true] : [false]) {
      if (isMobile) {
        const toggle = page.getByRole('button', { name: expand ? /查看变量/ : /收起变量/ })
        if (await toggle.count()) await toggle.tap()
      }
      const check = await page.evaluate(() => {
        const diff = globalThis.document.querySelector('.wb__diff')
        const diffR = diff?.getBoundingClientRect()
        const cue = globalThis.document.querySelector('.wb__scroll-cue')
        const cueR = cue?.getBoundingClientRect()
        const overlaps = Boolean(
          diffR &&
          cueR &&
          cueR.width > 0 &&
          cueR.height > 0 &&
          diffR.left < cueR.right &&
          diffR.right > cueR.left &&
          diffR.top < cueR.bottom &&
          diffR.bottom > cueR.top,
        )
        return { hasDiff: Boolean(diffR && diffR.height > 0), overlaps }
      })
      expect(check.hasDiff).toBe(true)
      expect(check.overlaps, `第 ${frameNum} 帧（展开=${expand}）滚动提示不能盖住变化行`).toBe(
        false,
      )
    }
  }
})
