import { test, expect } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const tap = (el, mobile) => (mobile ? el.tap() : el.click())
const bfs = '/algorithms/graph/bfs'
const table = (page) => page.locator('.node-state')
const reason = (page, mobile) => page.locator(mobile ? '.graph-reason' : '#step-explanation')
const cells = (page, node) =>
  table(page)
    .locator('tbody tr')
    .filter({ has: page.getByRole('rowheader', { name: node, exact: true }) })
    .locator('td')

test('BFS 首次发现、回退与等长路径跳过时，队列、父节点和说明同步', async ({ page, isMobile }) => {
  await page.goto(bfs + '?step=4')
  await expect(reason(page, isMobile)).toContainText('0 + 1 = 1')
  if (isMobile) await button(page, '状态').tap()
  await expect(table(page).locator('caption')).toContainText('已发现 2 / 4')
  await expect(table(page).locator('[aria-current=step] th')).toHaveText('B')
  await expect(cells(page, 'B')).toHaveText(['已入队', '1', 'A'])
  await expect(cells(page, 'A')).toHaveText(['处理中', '0', '—'])
  await expect(page.locator('.queue-chip')).toHaveText(['B'])
  await tap(button(page, '上一步'), isMobile)
  await expect(cells(page, 'B')).toHaveText(['未发现', '—', '—'])
  await expect(page.locator('.queue-chip')).toHaveCount(0)
  await tap(button(page, '下一步'), isMobile)
  await expect(cells(page, 'B')).toHaveText(['已入队', '1', 'A'])
  if (isMobile) {
    await button(page, '代码').tap()
    await expect(page.locator('#step-explanation')).toContainText('0 + 1 = 1')
    await button(page, '图与队列').tap()
    await expect(page.locator('.graph-surface')).toBeVisible()
  }
  await page.goto(bfs + '?step=18')
  if (isMobile) await button(page, '状态').tap()
  await expect(reason(page, isMobile)).toContainText('经 C 走 2 条边不会更短')
  await expect(cells(page, 'D')).toHaveText(['已入队', '2', 'B'])
  await expect(page.locator('.queue-chip')).toHaveText(['D'])
})

test('BFS 未发现与不可达分开显示，倒退后清除不可达标记', async ({ page, isMobile }) => {
  await page.goto(bfs)
  await page.getByLabel('示例图').selectOption('disconnected')
  if (isMobile) await button(page, '状态').tap()
  await expect(cells(page, 'D')).toHaveText(['未发现', '—', '—'])
  await page.getByRole('slider').first().press('End')
  await expect(cells(page, 'D')).toHaveText(['不可达', '∞', '—'])
  await expect(reason(page, isMobile)).toContainText('不可达节点：D、E')
  await tap(button(page, '上一步'), isMobile)
  await expect(cells(page, 'D')).toHaveText(['未发现', '—', '—'])
  const widths = isMobile
    ? [
        [320, 568],
        [360, 640],
        [393, 852],
        [640, 360],
      ]
    : [
        [1024, 768],
        [1366, 768],
      ]
  for (const [width, height] of widths) {
    await page.setViewportSize({ width, height })
    await expect(table(page)).toBeVisible()
    expect(
      await page.locator('.lab-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true)
    await expect(button(page, '下一步')).toBeInViewport()
  }
})

test('链表先接原后继再改前驱，快排用左区边界说明基准位置', async ({ page, isMobile }) => {
  await page.goto('/algorithms/list/linked-list-insert?step=4')
  const desc = page.locator('.wb__desc')
  await expect(desc).toContainText('20 的原后继 40')
  await tap(desc.getByRole('button', { name: '为什么？' }), isMobile)
  await expect(desc).toContainText('丢掉后半段')
  await tap(button(page, '下一步'), isMobile)
  await expect(desc).toContainText('后继已接好')
  await page.goto('/algorithms/sort/quick-sort-lomuto?step=11')
  await tap(desc.getByRole('button', { name: '为什么？' }), isMobile)
  await expect(desc).toContainText('左区有 2 个元素')
  await expect(desc).toContainText('i + 1 = 2')
  await expect(desc).toContainText('左边都 ≤ 5，右边都 > 5')
  await expect(desc).toBeInViewport()
  await tap(button(page, '上一步'), isMobile)
  await expect(desc).not.toContainText('归位到下标')
})

test('八个长节点名时父节点仍可读，状态表不撑宽页面', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(bfs)
  await tap(button(page, '自定义输入'), isMobile)
  const nodes = ['Start1', 'Branch', 'Check3', 'Delta4', 'Exact5', 'Found6', 'Group7', 'House8']
  await page.getByPlaceholder('A B C D').fill(nodes.join(' '))
  await page.getByPlaceholder('A-B, A-C').fill(
    nodes
      .slice(1)
      .map((node) => 'Start1-' + node)
      .join(', '),
  )
  await page.getByPlaceholder('A', { exact: true }).fill('Start1')
  await tap(button(page, '应用输入'), isMobile)
  const next = button(page, '下一步')
  for (let i = 0; i < 16; i++) await tap(next, isMobile)
  const lane = page.locator('.queue-items')
  const tail = lane.locator('[data-queue-node="House8"]')
  await fullyVisible(tail)
  if (isMobile) {
    await expect(page.locator('.queue-event')).toHaveText('House8 入队')
    await button(page, '状态').tap()
    await fullyVisible(page.locator('.queue-event'))
    await fullyVisible(table(page).locator('tr[aria-current]'))
    await expect(table(page).locator('tr[aria-current] th')).toHaveText('House8')
    await page.setViewportSize({ width: 640, height: 360 })
    await fullyVisible(table(page).locator('tr[aria-current]'))
    await fullyVisible(tail)
  }
  await tap(next, isMobile)
  await tap(next, isMobile)
  await expect(lane.locator('[data-queue-node]').first()).toHaveText('Check3')
  await fullyVisible(lane.locator('[data-queue-node]').first())
  await expect.poll(() => lane.evaluate((el) => el.scrollLeft)).toBe(0)
  if (isMobile) {
    await fullyVisible(table(page).locator('tr[aria-current]'))
    await expect(table(page).locator('tr[aria-current] th')).toHaveText('Branch')
    await tap(button(page, '上一步'), isMobile)
    await fullyVisible(table(page).locator('tr[aria-current]'))
    await tap(button(page, '上一步'), isMobile)
    await fullyVisible(tail)
    await fullyVisible(table(page).locator('tr[aria-current]'))
  }
  await page.getByRole('slider').first().press('End')
  if (isMobile) await button(page, '状态').tap()
  await expect(table(page).locator('tbody tr')).toHaveCount(8)
  await expect(cells(page, 'House8')).toHaveText(['已处理', '1', 'Start1'])
  await expect(page.locator('.node-state caption')).toContainText('已发现 8 / 8')
  await cells(page, 'House8').last().scrollIntoViewIfNeeded()
  await expect(cells(page, 'House8').last()).toBeInViewport()
  expect(await page.locator('.lab-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  )
})

// 不滚动目标，直接检查它与每个裁剪容器及固定栏的交集。
async function fullyVisible(locator) {
  await expect(locator).toBeVisible()
  await expect
    .poll(
      () =>
        locator.evaluate((el) => {
          const r = el.getBoundingClientRect()
          const doc = el.ownerDocument
          const view = doc.defaultView
          let top = 0,
            bottom = view.innerHeight,
            left = 0,
            right = view.innerWidth
          for (let a = el.parentElement; a; a = a.parentElement) {
            const css = view.getComputedStyle(a)
            const b = a.getBoundingClientRect()
            if (css.overflowY !== 'visible') {
              top = Math.max(top, b.top)
              bottom = Math.min(bottom, b.bottom)
            }
            if (css.overflowX !== 'visible') {
              left = Math.max(left, b.left)
              right = Math.min(right, b.right)
            }
          }
          if (el.matches('tr'))
            top = Math.max(
              top,
              el.closest('table').querySelector('thead').getBoundingClientRect().bottom,
            )
          const player = doc.querySelector('.player,.pl')
          if (player) bottom = Math.min(bottom, player.getBoundingClientRect().top)
          return Math.max(top - r.top, r.bottom - bottom, left - r.left, r.right - right)
        }),
      { message: '内容应完整位于画布或表格内，不能被播放栏盖住' },
    )
    .toBeLessThanOrEqual(1)
}

test('快排比较帧只作判断，下一帧才交换，最后一次保留后直接放置基准', async ({ page, isMobile }) => {
  await page.goto('/algorithms/sort/quick-sort-lomuto?step=5')
  const desc = page.locator('.wb__desc')
  await expect(desc).toContainText('2 ≤ 5，下一步扩大左区')
  await expect(page.locator('.wb__diff')).toHaveCount(0)
  await tap(button(page, '下一步'), isMobile)
  await expect(desc).toContainText('左区扩大到 i = 0')
  await expect(page.locator('.wb__diff')).toContainText('交换 A[0] 与 A[1]')
  await page.goto('/algorithms/sort/quick-sort-lomuto?step=20')
  await tap(desc.getByRole('button', { name: '为什么？' }), isMobile)
  await expect(desc).toContainText('j 仍为 3。扫描结束，下一步放置基准')
  await tap(button(page, '下一步'), isMobile)
  await expect(desc).toContainText('归位到下标 3')
})

test('三课关键帧在窄屏与横屏初次打开时可读，无需滚动', async ({ page, isMobile }) => {
  test.setTimeout(60000)
  const sizes = isMobile
    ? [
        [320, 568],
        [360, 640],
        [568, 320],
        [640, 360],
        [844, 390],
      ]
    : [[1366, 768]]
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    for (const path of ['list/linked-list-insert?step=4', 'sort/quick-sort-lomuto?step=11']) {
      await page.goto('/algorithms/' + path)
      await fullyVisible(page.locator('.wb__canvas'))
      await fullyVisible(page.locator('.wb__desc'))
      await fullyVisible(page.locator('.wb__diff'))
      if (path.startsWith('sort')) {
        const compare = page.getByRole('button', { name: '对比排序' })
        await fullyVisible(compare)
        expect((await compare.boundingBox()).height).toBeLessThanOrEqual(46)
      }
    }
    await page.goto(bfs + '?step=4')
    await fullyVisible(page.locator('.graph-surface'))
    await fullyVisible(page.locator('.queue-line'))
    await fullyVisible(reason(page, isMobile))
    if (isMobile) {
      await fullyVisible(page.locator('.queue-event'))
      await button(page, '状态').tap()
      await fullyVisible(page.locator('.queue-event'))
    }
    await fullyVisible(table(page).locator('tr[aria-current]'))
  }
})
