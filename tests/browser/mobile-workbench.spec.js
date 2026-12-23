import { openData } from './open-data.js'
import { expect, test } from '@playwright/test'

const controls = (page) => page.getByRole('group', { name: '播放控制' })
const stepOutput = (page) => controls(page).locator('output')
const tapOrClick = (locator, mobile) => (mobile ? locator.tap() : locator.click())

async function getPaneMetrics(page) {
  return page.evaluate(() => {
    const pane = globalThis.document.querySelector('.wb__pane')
    const paneRect = pane?.getBoundingClientRect()
    const step = globalThis.document.querySelector('.wb__step')
    const stepRect = step?.getBoundingClientRect()
    // 桌面说明横跨两栏，窄屏仍随画布滚动。按实际裁剪区核验。
    const detailRect = step?.closest('.wb__pane, #workbench-detail')?.getBoundingClientRect()
    const note = globalThis.document.querySelector('.cv__note')
    const noteRect = note?.getBoundingClientRect()
    const selfLoop = globalThis.document.querySelector('.cv__link.is-changed, .cv__link.is-hot')
    const selfLoopRect = selfLoop?.getBoundingClientRect()
    const node30 = globalThis.document.querySelector('[data-node-id="n3"]')
    const node30Rect = node30?.getBoundingClientRect()
    const node40 = globalThis.document.querySelector('[data-node-id="n2"]')
    const node40Rect = node40?.getBoundingClientRect()
    const docked = globalThis.document.querySelector('.pl--docked')
    const dockedRect = docked?.getBoundingClientRect()
    const cue = globalThis.document.querySelector('.wb__scroll-cue')
    const cueRect = cue?.getBoundingClientRect()

    const inPane = (r) =>
      Boolean(r && paneRect && r.top >= paneRect.top - 1 && r.bottom <= paneRect.bottom + 1)

    return {
      viewport: { width: globalThis.innerWidth, height: globalThis.innerHeight },
      scrollWidth: globalThis.document.documentElement.scrollWidth,
      pane:
        pane && paneRect
          ? {
              clientHeight: pane.clientHeight,
              scrollHeight: pane.scrollHeight,
              scrollTop: pane.scrollTop,
              overflowPx: Math.max(0, pane.scrollHeight - pane.clientHeight),
              top: paneRect.top,
              bottom: paneRect.bottom,
            }
          : null,
      stepInPane: Boolean(
        stepRect &&
        detailRect &&
        stepRect.top >= detailRect.top - 1 &&
        stepRect.bottom <= Math.min(detailRect.bottom, globalThis.innerHeight, dockedRect.top) + 1,
      ),
      stepClippedBottom:
        stepRect && detailRect ? Math.max(0, Math.round(stepRect.bottom - detailRect.bottom)) : 0,
      noteInPane: inPane(noteRect),
      selfLoopInPane: inPane(selfLoopRect),
      node30InPane: inPane(node30Rect),
      node40InPane: inPane(node40Rect),
      controlsInViewport: Boolean(
        dockedRect &&
        dockedRect.top >= 0 &&
        dockedRect.bottom <= globalThis.innerHeight + 1 &&
        dockedRect.left >= 0 &&
        dockedRect.right <= globalThis.innerWidth + 1,
      ),
      cueVisible: Boolean(cue && cueRect && cueRect.height > 0 && cueRect.width > 0),
    }
  })
}

test('课程 03 错序末帧在窄屏默认不滚动即可读完说明与关键节点，并支持回退和滚动提示', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/list/linked-list-insert')
  await openData(page)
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
  expect(m.stepInPane, `第 6 帧步骤说明不应被裁切（当前底部超出 ${m.stepClippedBottom}px）`).toBe(
    true,
  )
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

for (const [label, route, frame, text, statement] of [
  ['18 表达式计算', '/algorithms/stack/stack-expression', 15, '3+5*2-4 = 9', 'return GetTop(OPND)'],
  [
    '22 对称矩阵压缩',
    '/algorithms/array/matrix-symmetric',
    9,
    'k = 4*3/2 + 1 = 7',
    'return B[j * (j - 1)',
  ],
  ['23 三角矩阵压缩', '/algorithms/array/matrix-triangle', 6, '从 4 连续排到 6', 'return B['],
  ['39 Dijkstra', '/algorithms/graph/dijkstra', 6, 'dist[F]', 'dist[v] = candidate'],
]) {
  test(
    '课程 ' + label + ' 新版关键帧缩放后说明、控件和代码保持可读',
    async ({ page, isMobile }) => {
      await page.goto(route)
      const next = controls(page).getByRole('button', { name: '下一步', exact: true })
      const prev = controls(page).getByRole('button', { name: '上一步', exact: true })
      for (let i = 1; i < frame; i += 1) await tapOrClick(next, isMobile)
      const output = stepOutput(page)
      await expect(output).toHaveText(new RegExp('^' + frame + ' / '))
      const frameLabel = await output.textContent()
      const description = page.locator('.wb__desc')
      const read = async () => {
        await expect(description).toContainText(text)
        const metrics = await getPaneMetrics(page)
        expect(metrics.controlsInViewport, '播放控件应能在当前视口内操作').toBe(true)
        if (!metrics.stepInPane) {
          const cue = page.getByRole('button', { name: '还有内容，向下滑' })
          await expect(cue).toBeVisible()
          await tapOrClick(cue, isMobile)
          await expect.poll(async () => (await getPaneMetrics(page)).stepInPane).toBe(true)
        }
        await expect.poll(() => obscuredCharacters(description)).toEqual([])
      }
      const checkCode = async () => {
        if (isMobile) await page.getByRole('button', { name: '代码', exact: true }).tap()
        const line = page.locator('.cp__line.is-on')
        const lang = page.getByLabel('选择代码语言')
        for (const option of ['c', 'cpp', 'c']) {
          await lang.selectOption(option)
          await expect(lang).toHaveValue(option)
          await expect(line).toContainText(statement)
          await expect
            .poll(() =>
              line.evaluate((el) => {
                const body = el.closest('.cp__body').getBoundingClientRect()
                const rect = el.getBoundingClientRect()
                return rect.top >= body.top - 1 && rect.bottom <= body.bottom + 1
              }),
            )
            .toBe(true)
          await expect(output).toHaveText(frameLabel)
        }
        if (isMobile) await page.getByRole('button', { name: '画布', exact: true }).tap()
      }
      if (isMobile) await page.getByRole('button', { name: /查看变量/ }).tap()
      await read()
      if (isMobile) {
        await page.setViewportSize({ width: 640, height: 360 })
        await expect(output).toHaveText(frameLabel)
        await expect(page.getByRole('button', { name: /收起变量/ })).toBeVisible()
        expect((await getPaneMetrics(page)).scrollWidth).toBeLessThanOrEqual(640)
        await read()
        await checkCode()
        await prev.tap()
        await expect(output).not.toHaveText(frameLabel)
        await next.tap()
        await expect(output).toHaveText(frameLabel)
        await page.setViewportSize({ width: 360, height: 640 })
        expect((await getPaneMetrics(page)).scrollWidth).toBeLessThanOrEqual(360)
        await read()
      }
      await checkCode()
      await expect(output).toHaveText(frameLabel)
    },
  )
}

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

async function obscuredCharacters(change) {
  return change.evaluate((element) => {
    const pane = element.closest('.wb__pane, #workbench-detail').getBoundingClientRect()
    const textNodes = globalThis.document.createTreeWalker(element, globalThis.NodeFilter.SHOW_TEXT)
    const obscured = []
    for (let node = textNodes.nextNode(); node; node = textNodes.nextNode()) {
      for (let i = 0; i < node.length; i += 1) {
        const char = node.data[i]
        if (!char.trim()) continue
        const range = globalThis.document.createRange()
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        const rect = range.getBoundingClientRect()
        const x = rect.left + rect.width / 2
        const y = rect.top + rect.height / 2
        const hit = globalThis.document.elementFromPoint(x, y)
        if (y < pane.top || y >= pane.bottom || !element.contains(hit)) {
          obscured.push({ char, hit: hit?.closest('button')?.textContent.trim() ?? hit?.tagName })
        }
      }
    }
    return obscured
  })
}

test('课程 03 展开变量后，第 5、6 帧的完整变化行可读且不被滚动提示覆盖', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, '触屏窄屏验收')
  await page.goto('/algorithms/list/linked-list-insert')
  await openData(page)
  await page.getByLabel('插入方式').selectOption('wrong-order')
  const next = controls(page).getByRole('button', { name: '下一步', exact: true })
  for (let i = 0; i < 4; i += 1) await next.tap()
  await page.getByRole('button', { name: /查看变量/ }).tap()

  const pane = page.locator('.wb__pane')
  await pane.evaluate((element) => {
    element.scrollTop = 0
  })
  const cue = page.getByRole('button', { name: '还有内容，向下滑' })
  const change = page.locator('.wb__diff')

  for (const [frame, explanation] of [
    [5, '到不了 40'],
    [6, '自环'],
  ]) {
    if (frame === 6) await next.tap()
    await expect(stepOutput(page)).toHaveText(frame + ' / 6')
    await expect(page.locator('.wb__desc')).toContainText(explanation)
    await expect(change).toContainText(frame === 5 ? /20\.next.*→ 30/ : /30\.next.*→ 30/)
    await expect(page.getByRole('button', { name: /收起变量/ })).toBeVisible()
    await expect(cue).toBeVisible()
    await expect.poll(() => pane.evaluate((el) => el.scrollTop)).toBe(0)
    await expect.poll(() => obscuredCharacters(change)).toEqual([])
  }
})
