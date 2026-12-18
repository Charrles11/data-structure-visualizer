import { expect, test } from '@playwright/test'

const controls = (page) => page.getByRole('group', { name: '播放控制' })
const stepOutput = (page) => controls(page).locator('output')
const tapOrClick = (locator, mobile) => (mobile ? locator.tap() : locator.click())

async function getPaneMetrics(page) {
  return page.evaluate(() => {
    const pane = document.querySelector('.wb__pane')
    const paneRect = pane?.getBoundingClientRect()
    const step = document.querySelector('.wb__step')
    const stepRect = step?.getBoundingClientRect()
    const note = document.querySelector('.cv__note')
    const noteRect = note?.getBoundingClientRect()
    const selfLoop = document.querySelector('.cv__link.is-changed, .cv__link.is-hot')
    const selfLoopRect = selfLoop?.getBoundingClientRect()
    const node30 = document.querySelector('[data-node-id="n3"]')
    const node30Rect = node30?.getBoundingClientRect()
    const node40 = document.querySelector('[data-node-id="n2"]')
    const node40Rect = node40?.getBoundingClientRect()
    const docked = document.querySelector('.pl--docked')
    const dockedRect = docked?.getBoundingClientRect()
    const cue = document.querySelector('.wb__scroll-cue')
    const cueRect = cue?.getBoundingClientRect()

    const inPane = (r) =>
      Boolean(r && paneRect && r.top >= paneRect.top - 1 && r.bottom <= paneRect.bottom + 1)

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      scrollWidth: document.documentElement.scrollWidth,
      pane: pane && paneRect
        ? {
            clientHeight: pane.clientHeight,
            scrollHeight: pane.scrollHeight,
            scrollTop: pane.scrollTop,
            overflowPx: Math.max(0, pane.scrollHeight - pane.clientHeight),
            top: paneRect.top,
            bottom: paneRect.bottom,
          }
        : null,
      stepInPane: inPane(stepRect),
      stepClippedBottom: stepRect && paneRect ? Math.max(0, Math.round(stepRect.bottom - paneRect.bottom)) : 0,
      noteInPane: inPane(noteRect),
      selfLoopInPane: inPane(selfLoopRect),
      node30InPane: inPane(node30Rect),
      node40InPane: inPane(node40Rect),
      controlsInViewport: Boolean(
        dockedRect &&
          dockedRect.top >= 0 &&
          dockedRect.bottom <= window.innerHeight + 1 &&
          dockedRect.left >= 0 &&
          dockedRect.right <= window.innerWidth + 1
      ),
      cueVisible: Boolean(cue && cueRect && cueRect.height > 0 && cueRect.width > 0),
    }
  })
}

test('课程 03 错序末帧在窄屏默认不滚动即可读完说明与关键节点，并支持回退和滚动提示', async ({ page, isMobile }) => {
  await page.goto('/algorithms/list/linked-list-insert')
  await page.getByLabel('插入方式').selectOption('wrong-order')

  const next = controls(page).getByRole('button', { name: '下一步', exact: true })
  for (let i = 0; i < 5; i += 1) {
    await tapOrClick(next, isMobile)
  }

  await expect(stepOutput(page)).toHaveText('6 / 6')

  // 默认位置就能读到 30 自环与 40 脱链两个原因
  const desc = page.locator('.wb__desc')
  await expect(desc).toContainText('自环')
  await expect(desc).toContainText('40')

  const m = await getPaneMetrics(page)
  expect(m.pane.scrollTop).toBe(0)
  expect(m.noteInPane, '图例 ∅ 表示 NULL 应在可视区内').toBe(true)
  expect(m.selfLoopInPane, '节点 30 自环弧线应在可视区内').toBe(true)
  expect(m.node30InPane, '节点 30 应在可视区内').toBe(true)
  expect(m.node40InPane, '节点 40 与不可达标签应在可视区内').toBe(true)
  expect(m.stepInPane, `第 6 帧步骤说明不应被裁切（当前底部超出 ${m.stepClippedBottom}px）`).toBe(true)
  expect(m.controlsInViewport, '底部播放控件应在视口内').toBe(true)

  // 若画布下方仍有可滚动内容（如输入区），必须有看得见、能点的提示，且能滑到底
  if (m.pane.overflowPx > 2) {
    const cue = page.locator('.wb__scroll-cue')
    await expect(cue).toBeVisible()
    await tapOrClick(cue, isMobile)
    await expect.poll(async () => (await getPaneMetrics(page)).pane.scrollTop).toBeGreaterThan(0)

    // 滚动到底部后输入区可见且提示自动消失
    await page.locator('.wb__pane').evaluate((el) => {
      el.scrollTop = el.scrollHeight
      el.dispatchEvent(new Event('scroll'))
    })
    await expect(page.getByLabel('插入方式')).toBeInViewport()
    await expect(cue).toBeHidden()
  }

  // 播放控件可操作：重看本步、上一步回退同步更新画面与说明
  const replay = controls(page).getByRole('button', { name: '重看本步', exact: true })
  await expect(replay).toBeEnabled()
  await tapOrClick(replay, isMobile)
  await expect(stepOutput(page)).toHaveText('6 / 6')

  const prev = controls(page).getByRole('button', { name: '上一步', exact: true })
  await tapOrClick(prev, isMobile)
  await expect(stepOutput(page)).toHaveText('5 / 6')
  await expect(desc).toContainText('到不了 40')
  await expect.poll(async () => (await getPaneMetrics(page)).stepInPane).toBe(true)
  expect((await getPaneMetrics(page)).pane.scrollTop).toBe(0)
})

for (const [label, route, steps] of [
  ['18 表达式计算', '/algorithms/stack/stack-expression', 5],
  ['23 三角矩阵压缩', '/algorithms/array/matrix-triangle', 4],
  ['39 Dijkstra', '/algorithms/graph/dijkstra', 5],
]) {
  test(`课程 ${label} 展开变量后说明可读、滚动有提示且播放控件不被挡住`, async ({ page, isMobile }) => {
    await page.goto(route)
    const next = controls(page).getByRole('button', { name: '下一步', exact: true })
    for (let i = 0; i < steps; i += 1) {
      await tapOrClick(next, isMobile)
    }

    if (isMobile) {
      const expandBtn = page.getByRole('button', { name: /查看变量/ })
      await tapOrClick(expandBtn, true)
      await expect(page.getByRole('button', { name: /收起变量/ })).toBeVisible()
    }

    const m = await getPaneMetrics(page)
    expect(m.controlsInViewport, '播放控件应在视口内').toBe(true)

    if (!m.stepInPane) {
      // 若展开变量后需要滚动，必须给出明确可点提示，点后能看到完整说明
      const cue = page.locator('.wb__scroll-cue')
      await expect(cue).toBeVisible()
      await tapOrClick(cue, isMobile)
      await expect.poll(async () => (await getPaneMetrics(page)).stepInPane).toBe(true)
    } else {
      expect(m.stepClippedBottom).toBe(0)
    }

    const currentText = await stepOutput(page).textContent()
    await tapOrClick(controls(page).getByRole('button', { name: '上一步', exact: true }), isMobile)
    await expect(stepOutput(page)).not.toHaveText(currentText)
  })
}

test('横屏切换与画布/代码/语言切换不丢步骤，工作台不错位且执行行可见', async ({ page, isMobile }) => {
  test.skip(!isMobile, '仅在移动端视口验证横竖屏切换')
  await page.goto('/algorithms/stack/stack-expression')
  const next = controls(page).getByRole('button', { name: '下一步', exact: true })
  for (let i = 0; i < 4; i += 1) {
    await next.tap()
  }
  await expect(stepOutput(page)).toHaveText(/^5 \/ /)

  // 切到横屏 640x360
  await page.setViewportSize({ width: 640, height: 360 })
  await expect(stepOutput(page)).toHaveText(/^5 \/ /)
  const landscape = await getPaneMetrics(page)
  expect(landscape.scrollWidth).toBeLessThanOrEqual(640)
  expect(landscape.controlsInViewport, '横屏下播放控件不能跑出屏幕').toBe(true)
  expect(landscape.pane.clientHeight, '横屏下画布工作区应保有足够可视高度').toBeGreaterThanOrEqual(130)

  // 横屏下点击下一步有效
  await next.tap()
  await expect(stepOutput(page)).toHaveText(/^6 \/ /)

  // 切回竖屏 360x640，切换画布/代码与代码语言，步号不丢且执行行可见
  await page.setViewportSize({ width: 360, height: 640 })
  await expect(stepOutput(page)).toHaveText(/^6 \/ /)
  await page.getByRole('button', { name: '代码', exact: true }).tap()
  const activeLine = page.locator('.cp__line.is-on')
  await expect(activeLine).toBeVisible()
  await expect.poll(() =>
    activeLine.evaluate((el) => {
      const body = el.closest('.cp__body')
      if (!body) return false
      const b = body.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      return r.top >= b.top - 1 && r.bottom <= b.top + body.clientHeight + 1
    })
  ).toBe(true)

  const lang = page.getByLabel('选择代码语言')
  await lang.selectOption('cpp')
  await expect(stepOutput(page)).toHaveText(/^6 \/ /)
  await expect(activeLine).toBeVisible()
  await page.getByRole('button', { name: '画布', exact: true }).tap()
  await expect(stepOutput(page)).toHaveText(/^6 \/ /)
})

test('复查 #17：手机工作台侧栏跨页自动关闭，不遮挡练习播放操作', async ({ page, isMobile }) => {
  test.skip(!isMobile, '仅在移动端视口复查抽屉遮挡问题')
  await page.goto('/algorithms/search/binary-search')
  const toggle = page.locator('#workbench-sidebar-toggle')
  await toggle.tap()
  await expect(page.locator('#workbench-course-sidebar')).toHaveClass(/side--open/)

  // 通过底部导航进入练习页再打开单链表错序练习
  await page.locator('.hd__mobile').getByRole('link', { name: '练习' }).tap()
  await expect(page).toHaveURL(/\/practice$/)
  await page.getByRole('link', { name: /无头单链表 · 错序改线/ }).tap()
  await expect(page.locator('#workbench-course-sidebar')).not.toHaveClass(/side--open/)

  // 点击上一步应命中播放控件而不是误触侧栏课程
  const prev = controls(page).getByRole('button', { name: '上一步', exact: true })
  await prev.tap()
  await expect(page).toHaveURL(/\/algorithms\/list\/linked-list-insert/)
  await expect(stepOutput(page)).toHaveText('4 / 5')
})
