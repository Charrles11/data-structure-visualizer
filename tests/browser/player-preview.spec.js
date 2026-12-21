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
