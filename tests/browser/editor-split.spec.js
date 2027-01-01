import { expect, test } from '@playwright/test'
import { openData } from './open-data.js'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const splitOf = (page) => page.getByRole('separator', { name: '调整代码和画布宽度' })

async function dragSplitTo(page, targetX) {
  const grip = await splitOf(page).boundingBox()
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await page.mouse.down()
  await page.mouse.move(targetX, grip.y + grip.height / 2, { steps: 6 })
  await page.mouse.up()
}

async function paneRatio(page) {
  const [left, right] = await page
    .locator('.ed__pane')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))
  return left / (left + right)
}

test('编辑器分隔条拖动跟手、无错位、越界夹紧、按键不误触播放器且保留选区与撤销', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '桌面分栏')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/editor')
  await button(page, '运行代码').click()
  await expect(page.locator('.pl output')).toHaveText('1 / 102')

  const split = splitOf(page)
  await expect(split).toBeVisible()
  await expect(split).toHaveAttribute('aria-valuemin', '28')
  await expect(split).toHaveAttribute('aria-valuemax', '72')
  await expect(split).toHaveAttribute('aria-valuenow', '42')
  await expect(split).toHaveAttribute('aria-valuetext', '代码 42%')

  // 命中区约 12px，两侧面板顶边对齐
  const [splitBox, codeBox, vizBox] = await Promise.all([
    split.boundingBox(),
    page.locator('.ed__pane--code').boundingBox(),
    page.locator('.ed__pane--viz').boundingBox(),
  ])
  expect(splitBox.width).toBeGreaterThanOrEqual(10)
  expect(splitBox.width).toBeLessThanOrEqual(14)
  expect(Math.abs(codeBox.y - vizBox.y)).toBeLessThanOrEqual(1)

  // 修改草稿并建立反向选区，拖动分隔条不丢焦点、选区、撤销栈，且不重跑
  const input = page.locator('.ed__ta')
  const original = await input.inputValue()
  await input.focus()
  await input.press('Control+End')
  await page.keyboard.insertText(' // drag-keep')
  await input.evaluate((el) => el.setSelectionRange(6, 15, 'backward'))
  await expect(page.getByText('代码已改，重新运行后更新结果')).toBeVisible()

  // 拖动向右 160px：检查分隔条中心紧跟鼠标（验证内边距补偿），且三档均取消选中
  const targetX = splitBox.x + splitBox.width / 2 + 160
  await dragSplitTo(page, targetX)
  const movedBox = await split.boundingBox()
  expect(Math.abs(movedBox.x + movedBox.width / 2 - targetX)).toBeLessThanOrEqual(8)
  const movedVal = Number(await split.getAttribute('aria-valuenow'))
  expect(movedVal).toBeGreaterThan(48)
  expect(await paneRatio(page)).toBeCloseTo(movedVal / 100, 2)
  for (const name of ['并排', '代码优先', '画布优先']) {
    await expect(button(page, name)).toHaveAttribute('aria-pressed', 'false')
  }

  // 焦点、反向选区、草稿、帧号与原生撤销全部保持
  await expect(input).toBeFocused()
  await expect(input).toHaveValue(original + ' // drag-keep')
  expect(
    await input.evaluate((el) => [el.selectionStart, el.selectionEnd, el.selectionDirection]),
  ).toEqual([6, 15, 'backward'])
  await expect(page.locator('.pl output')).toHaveText('1 / 102')
  await input.press('ControlOrMeta+z')
  await expect(input).toHaveValue(original)

  // 越界拖动夹紧在 28–72
  await dragSplitTo(page, 10)
  await expect(split).toHaveAttribute('aria-valuenow', '28')
  await dragSplitTo(page, 1350)
  await expect(split).toHaveAttribute('aria-valuenow', '72')

  // 双击回到并排 42，按钮恢复选中
  const cur = await split.boundingBox()
  await page.mouse.dblclick(cur.x + cur.width / 2, cur.y + cur.height / 2)
  await expect(split).toHaveAttribute('aria-valuenow', '42')
  await expect(button(page, '并排')).toHaveAttribute('aria-pressed', 'true')

  // 键盘操作分隔条：左右键不触发单步、Home/End 到达边界、Enter 复位且不重跑代码
  await split.focus()
  await split.press('ArrowRight')
  await expect(split).toHaveAttribute('aria-valuenow', '44')
  await expect(page.locator('.pl output')).toHaveText('1 / 102')
  await split.press('ArrowLeft')
  await expect(split).toHaveAttribute('aria-valuenow', '42')
  await expect(page.locator('.pl output')).toHaveText('1 / 102')
  await split.press('Home')
  await expect(split).toHaveAttribute('aria-valuenow', '28')
  await split.press('End')
  await expect(split).toHaveAttribute('aria-valuenow', '72')
  await split.press('Enter')
  await expect(split).toHaveAttribute('aria-valuenow', '42')
  await expect(page.locator('.pl output')).toHaveText('1 / 102')
})

test('预设过渡、快速连点、过渡中拖动打断与减少动画均按预期收敛', async ({ page, isMobile }) => {
  test.skip(isMobile, '桌面分栏')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/editor')

  // 快速连点三档预设，以最后一次为准
  await button(page, '代码优先').click()
  await button(page, '画布优先').click()
  await button(page, '代码优先').click()
  await expect(page.locator('.ed__main')).not.toHaveClass(/ed__main--animating/)
  await expect(splitOf(page)).toHaveAttribute('aria-valuenow', '70')
  expect(await paneRatio(page)).toBeCloseTo(0.7, 2)

  // 过渡中途开始拖动：立即取消过渡、冻结在当前位置并以拖动位置为准，不被旧定时器拉回 30%
  await button(page, '画布优先').click()
  await expect(page.locator('.ed__main')).toHaveClass(/ed__main--animating/)
  await page.waitForTimeout(45)
  const targetX = await splitOf(page).evaluate((el) => {
    const r = el.getBoundingClientRect()
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    el.dispatchEvent(
      new globalThis.PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        button: 0,
        isPrimary: true,
        pointerId: 1,
        clientX: cx,
        clientY: cy,
      }),
    )
    return Math.min(cx + 140, globalThis.window.innerWidth * 0.68)
  })
  await expect(page.locator('.ed__main')).not.toHaveClass(/ed__main--animating/)
  await page.evaluate((x) => {
    globalThis.window.dispatchEvent(
      new globalThis.PointerEvent('pointermove', {
        bubbles: true,
        button: 0,
        isPrimary: true,
        pointerId: 1,
        clientX: x,
        clientY: 300,
      }),
    )
    globalThis.window.dispatchEvent(
      new globalThis.PointerEvent('pointerup', {
        bubbles: true,
        button: 0,
        isPrimary: true,
        pointerId: 1,
        clientX: x,
        clientY: 300,
      }),
    )
  }, targetX)
  await page.waitForTimeout(260)
  const settled = Number(await splitOf(page).getAttribute('aria-valuenow'))
  const afterBox = await splitOf(page).boundingBox()
  // 抓住分隔条时过渡走到哪里取决于机器快慢，只要求没被拉回 30%，落点由下面两条核对
  expect(settled).toBeGreaterThan(35)
  expect(Math.abs(afterBox.x + afterBox.width / 2 - targetX)).toBeLessThanOrEqual(8)
  expect(await paneRatio(page)).toBeCloseTo(settled / 100, 2)

  // 减少动画下预设直接到位（无过渡）
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button(page, '并排').click()
  await expect(splitOf(page)).toHaveAttribute('aria-valuenow', '42')
  await expect(page.locator('.ed__main')).not.toHaveClass(/ed__main--animating/)
  expect(
    await page
      .locator('.ed__main')
      .evaluate((el) => Number.parseFloat(globalThis.getComputedStyle(el).transitionDuration)),
  ).toBeLessThanOrEqual(0.001)
  expect(await paneRatio(page)).toBeCloseTo(0.42, 2)
})

test('报错诊断条横跨整行且分隔条留在两栏行，长代码/长数组/播放中拖动状态不丢，901px 与窄屏切换合规', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '桌面分栏')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/editor')

  // 构造 210 行长代码 + 26 项数组 + 超长单行 + console.log + 尾部报错
  const longComment = '// ' + 'x'.repeat(160)
  const filler = Array.from({ length: 195 }, (_, i) => `// line ${i + 1}`).join('\n')
  const source = [
    `let arr = [${Array.from({ length: 26 }, (_, i) => i + 1).join(', ')}]`,
    longComment,
    'for (let i = 0; i < 4; i++) {',
    '  arr[i] = arr[i] + 1',
    '  console.log("step", i, arr[i])',
    '}',
    filler,
    'let boom = missingVar + 1',
  ].join('\n')

  const input = page.locator('.ed__ta')
  await input.fill(source)
  await button(page, '运行代码').click()

  // 诊断条跨满两栏与分隔条，分隔条仍与两栏同处第 2 行
  const diag = page.locator('.ed__diagnostic')
  await expect(diag).toBeVisible()
  const [diagBox, codeBox, splitBox, vizBox] = await Promise.all([
    diag.boundingBox(),
    page.locator('.ed__pane--code').boundingBox(),
    splitOf(page).boundingBox(),
    page.locator('.ed__pane--viz').boundingBox(),
  ])
  expect(diagBox.width).toBeGreaterThan(codeBox.width + vizBox.width)
  expect(Math.abs(splitBox.y - codeBox.y)).toBeLessThanOrEqual(2)
  expect(Math.abs(splitBox.y - vizBox.y)).toBeLessThanOrEqual(2)
  expect(splitBox.y).toBeGreaterThanOrEqual(diagBox.y + diagBox.height - 1)

  // 滚动代码区并播放部分帧，拖动分隔条不丢代码滚动、输出、报错或播放状态
  await input.evaluate((el) => {
    el.scrollTop = 640
    el.dispatchEvent(new globalThis.Event('scroll'))
  })
  await button(page, '播放').click()
  await expect(button(page, '暂停')).toBeVisible()
  await dragSplitTo(page, splitBox.x + 110)
  await expect(button(page, '暂停')).toBeVisible()
  await expect(diag).toBeVisible()
  expect(await input.evaluate((el) => el.scrollTop)).toBe(640)
  await button(page, '暂停').click()

  // 901×720 边界：28% 与 72% 均无横向溢出，30/70 预设有效
  await page.setViewportSize({ width: 901, height: 720 })
  await splitOf(page).focus()
  await splitOf(page).press('Home')
  await expect(splitOf(page)).toHaveAttribute('aria-valuenow', '28')
  expect(
    await page
      .locator('.ed__main,.ed__file')
      .evaluateAll((els) => els.every((el) => el.scrollWidth <= el.clientWidth + 1)),
  ).toBe(true)
  await splitOf(page).press('End')
  await expect(splitOf(page)).toHaveAttribute('aria-valuenow', '72')
  expect(
    await page
      .locator('.ed__main,.ed__file')
      .evaluateAll((els) => els.every((el) => el.scrollWidth <= el.clientWidth + 1)),
  ).toBe(true)

  // 切到窄屏（360×640）不显示分隔条；切回桌面保留 72%
  await page.setViewportSize({ width: 360, height: 640 })
  await expect(splitOf(page)).toHaveCount(0)
  await expect(button(page, '代码')).toBeVisible()
  await page.setViewportSize({ width: 1366, height: 768 })
  await expect(splitOf(page)).toHaveAttribute('aria-valuenow', '72')
})

test('冒泡自定义输入第 14 帧进 JS 拖分栏后，站内返回与浏览器后退均恢复原输入、第 14 帧与暂停态', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '桌面跨页联调')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/algorithms/sort/bubble-sort')
  await openData(page)
  await page.getByLabel('输入演示数据').fill('49,38,65,13,27,12')
  await button(page, '创建').click()
  await page.locator('.pl .slider input').evaluate((el) => {
    el.value = '13'
    el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
  })
  await expect(page.locator('.pl output')).toHaveText(/^14 \/ /)

  // 进入 JS 编辑器
  await button(page, '用当前数据试 JS').click()
  await expect(page).toHaveURL(/\/editor/)
  const confirm = button(page, '切换示例')
  if (await confirm.isVisible().catch(() => false)) await confirm.click()
  await expect(page.locator('.ed__origin')).toContainText('第 14 帧')

  // 拖动分隔条后，点击站内「返回课程」
  const box = await splitOf(page).boundingBox()
  await dragSplitTo(page, box.x + 120)
  await page.locator('.ed__origin a').click()
  await expect(page).toHaveURL(/\/algorithms\/sort\/bubble-sort/)
  await expect(page.locator('.pl output')).toHaveText(/^14 \/ /)
  await expect(button(page, '播放')).toBeVisible()
  await openData(page)
  await expect(page.getByLabel('输入演示数据')).toHaveValue('49,38,65,13,27,12')
  await button(page, '自定义数据').click()

  // 再次进入 JS，拖分栏后用浏览器后退，同样恢复原输入、第 14 帧与暂停态
  await button(page, '用当前数据试 JS').click()
  await expect(page).toHaveURL(/\/editor/)
  const confirm2 = button(page, '切换示例')
  if (await confirm2.isVisible().catch(() => false)) await confirm2.click()
  const box2 = await splitOf(page).boundingBox()
  await dragSplitTo(page, box2.x - 100)
  await page.goBack()
  await expect(page).toHaveURL(/\/algorithms\/sort\/bubble-sort/)
  await expect(page.locator('.pl output')).toHaveText(/^14 \/ /)
  await expect(button(page, '播放')).toBeVisible()
})

test('等效 125% 缩放（1093×614，DPR 1.25 模拟）下拖动分栏与三档预设均不溢出且定位准确', async ({
  browser,
  isMobile,
}) => {
  test.skip(isMobile, '桌面 125% 缩放模拟')
  const context = await browser.newContext({
    viewport: { width: 1093, height: 614 },
    deviceScaleFactor: 1.25,
  })
  const page = await context.newPage()
  try {
    await page.goto('/editor')
    const split = splitOf(page)
    await expect(split).toBeVisible()
    const box = await split.boundingBox()
    const targetX = box.x + box.width / 2 + 120
    await dragSplitTo(page, targetX)
    const after = await split.boundingBox()
    expect(Math.abs(after.x + after.width / 2 - targetX)).toBeLessThanOrEqual(8)
    for (const [name, share] of [
      ['代码优先', 0.7],
      ['画布优先', 0.3],
      ['并排', 0.42],
    ]) {
      await button(page, name).click()
      await expect(page.locator('.ed__main')).not.toHaveClass(/ed__main--animating/)
      expect(await paneRatio(page)).toBeCloseTo(share, 2)
      expect(
        await page
          .locator('.ed__main,.ed__file')
          .evaluateAll((els) => els.every((el) => el.scrollWidth <= el.clientWidth + 1)),
      ).toBe(true)
    }
  } finally {
    await context.close()
  }
})

test('切档过渡中按方向键后，再切档仍以用户新选的画布位置为准', async ({ page, isMobile }) => {
  test.skip(isMobile, '桌面分栏')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/editor')
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await click('运行代码')
  await click('放大图形')
  const view = page.locator('.cvw')
  const pan = (offset) =>
    view.evaluate((el, value) => {
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2 + value
    }, offset)
  const centre = () =>
    view.evaluate((el) => el.scrollLeft + el.clientWidth / 2 - el.scrollWidth / 2)
  const settled = () => expect(page.locator('.ed__main')).not.toHaveClass(/ed__main--animating/)

  await pan(60)
  await click('画布优先')
  // 必须在过渡结束前打断，否则测不到残留的旧位置。
  await expect(page.locator('.ed__main')).toHaveClass(/ed__main--animating/)
  await page.getByRole('separator').press('ArrowRight')
  await settled()

  await pan(-60)
  const chosen = await centre()
  await click('并排')
  await settled()
  expect(Math.abs((await centre()) - chosen)).toBeLessThanOrEqual(2)
})

test('减少动画时三档切换在同一次更新内到位，不留极短过渡', async ({ page, isMobile }) => {
  test.skip(isMobile, '桌面分栏')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/editor')
  await expect(splitOf(page)).toBeVisible()

  for (const [name, share] of [
    ['代码优先', 0.7],
    ['画布优先', 0.3],
    ['并排', 0.42],
  ]) {
    // 点击后立刻读布局，不给浏览器多余的帧去补完过渡
    const ratio = await button(page, name).evaluate(async (el) => {
      el.click()
      await new Promise((resolve) => globalThis.setTimeout(resolve, 0))
      const main = globalThis.document.querySelector('.ed__main')
      const [code, , view] = globalThis
        .getComputedStyle(main)
        .gridTemplateColumns.split(' ')
        .map(Number.parseFloat)
      return code / (code + view)
    })
    expect(ratio, name).toBeCloseTo(share, 2)
  }
})

test('快速切档后忽略旧结束事件，暂停时等待当前分栏动画恢复', async ({ page, isMobile }) => {
  test.skip(isMobile, '桌面分栏')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/editor')
  const main = page.locator('.ed__main')
  await page.addStyleTag({ content: '.ed__main--animating{transition-duration:900ms!important}' })
  await button(page, '画布优先').click()
  await button(page, '代码优先').click()
  await main.evaluate((el) => {
    const animation = el
      .getAnimations()
      .find((a) => a.transitionProperty === 'grid-template-columns')
    if (!animation) throw Error('未启动分栏动画')
    animation.pause()
    animation.currentTime = 55
    el.dispatchEvent(
      new globalThis.TransitionEvent('transitionend', { propertyName: 'grid-template-columns' }),
    )
  })
  await page.waitForTimeout(320)
  await expect(main).toHaveClass(/ed__main--animating/, { timeout: 500 })
  await main.evaluate((el) =>
    el
      .getAnimations()
      .find((a) => a.transitionProperty === 'grid-template-columns')
      .play(),
  )
  await expect(main).not.toHaveClass(/ed__main--animating/)
  expect(await paneRatio(page)).toBeCloseTo(0.7, 2)
})
