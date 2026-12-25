import { test, expect } from '@playwright/test'
const button = (p, name) => p.getByRole('button', { name, exact: true })
const capture = async (page, info, name) => {
  if (process.env.VISUAL_OUT)
    await page.screenshot({
      path: process.env.VISUAL_OUT + '/' + info.project.name + '-' + name + '.png',
    })
}
test('54 比较柱、下标和交换前后值同步，改数后不交换', async ({ page }, info) => {
  await page.goto('/?q=冒泡')
  await button(page, '第一次用？跟我操作').click()
  const d = page.getByRole('dialog', { name: '新手操作引导' })
  const bars = d.locator('.chart .cv__barnum')
  const checkPair = async (value) => {
    await expect(bars).toHaveText(['38', '49', '65', value, '27'])
    await expect(d.locator('.chart .cv__bar.is-hot + text')).toHaveText(['65', value])
    await expect(d.locator('.chart .cv__idx.is-hot')).toHaveText(['2', '3'], { timeout: 1000 })
    const colors = await d
      .locator('.chart .cv__idx')
      .evaluateAll((ns) => ns.map((n) => globalThis.getComputedStyle(n).fill))
    expect(colors[2]).not.toBe(colors[0])
    const labels = await d.locator('.chart .cv__idx.is-hot, .chart .cv__ptr').evaluateAll((nodes) =>
      nodes.map((n) => ({
        size: parseFloat(globalThis.getComputedStyle(n).fontSize) * n.getScreenCTM().a,
        top: n.getBoundingClientRect().top,
        bottom: n.getBoundingClientRect().bottom,
      })),
    )
    expect(labels).toHaveLength(4)
    if (info.project.name === 'mobile')
      expect(Math.min(...labels.map((l) => l.size))).toBeGreaterThanOrEqual(10)
    expect(labels[2].top).toBeGreaterThanOrEqual(labels[0].bottom)
  }
  await checkPair('13')
  await capture(page, info, '54-before')
  await button(d, '大，应该交换').click()
  await button(d, '下一步').click()
  await expect(bars).toHaveText(['38', '49', '13', '65', '27'])
  await expect(d.locator('[data-travelling]')).toHaveCount(0)
  const positions = await bars.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().x))
  expect(positions[2]).toBeLessThan(positions[3])
  await capture(page, info, '54-swap')
  for (const name of ['播放', '暂停', '返回交换，查看代码']) await button(d, name).click()
  await d.locator('.cp__line.is-on').click()
  await expect(d.locator('.caption')).toContainText('65 → 13')
  await button(d, '试试时间轴').click()
  await d.getByRole('slider').press('ArrowLeft')
  await button(d, '回看前后步骤').click()
  await expect(bars).toHaveText(['38', '49', '13', '65', '27'])
  await button(d, '试改数据').waitFor()
  await checkPair('13')
  await button(d, '试改数据').click()
  await d.getByLabel('修改第四个数').fill('73')
  await button(d, '重新比较').click()
  await expect(d).toContainText('65 > 73 为 false')
  await checkPair('73')
  await capture(page, info, '54-no-swap')
  await button(d, '返回目录').click()
})

const slider = (page) => page.getByRole('slider').first()
const replay = (page) => page.locator('button.context-replay')
async function seek(page, index) {
  await slider(page).evaluate((el, i) => {
    el.value = String(i)
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, index)
}
test('03 前后快照的实际连线、节点身份及写入次数一致', async ({ page, isMobile }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/algorithms/list/linked-list-insert')
  await seek(page, 4)
  const expand = page.locator('.values button[aria-expanded=false]')
  if (await expand.count()) await expand.click()
  const links = page.locator('.cv__link[data-source]')
  const check = async (edges, writes) => {
    expect(
      await links.evaluateAll((nodes) =>
        nodes.map((n) => n.dataset.source + '>' + n.dataset.target).sort(),
      ),
    ).toEqual(edges)
    for (const [id, v] of Object.entries({ n0: 10, n1: 20, n2: 40, n3: 30 })) {
      await expect(page.locator('[data-node-id="' + id + '"] .cv__val')).toHaveText(String(v))
    }
    await expect(page.locator('.values button').filter({ hasText: '引用写入次数' })).toHaveText(
      new RegExp(writes + '\\s*$'),
      { timeout: 1200 },
    )
    await expect(slider(page)).toHaveValue('4')
  }
  const original = ['n0>n1', 'n1>n2']
  const retained = [...original, 'n3>n2']
  await replay(page).click()
  await check(original, 0)
  await capture(page, info, '03-before')
  await replay(page).click()
  await check(retained, 1)
  if (!isMobile)
    await expect(page.locator('.cp__line.is-on')).toContainText('node->next = prev->next')
  await capture(page, info, '03-retain')
  await replay(page).click()
  await check(['n0>n1', 'n1>n3', 'n3>n2'], 2)
  await expect(page.locator('.cv__old-link')).toHaveCount(1)
  await capture(page, info, '03-insert')
  await replay(page).click()
  await check(retained, 1)
  await expect(page.locator('.cv__old-link')).toHaveCount(0)
})

test('35 回看入队、出队和跳过时，图、队列、代码和节点快照一致', async ({
  page,
  isMobile,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/algorithms/graph/bfs')
  const phases = [
    [4, 'B', 'A', 'B', ['已入队', '1', 'A'], 'queue.push(v)'],
    [8, 'C', 'B', 'B', ['处理中', '1', 'A'], 'queue.pop_front()'],
    [18, 'D', 'C', 'D', ['已入队', '2', 'B'], '跳过'],
  ]
  for (const [index, queue, active, node, cells, code] of phases) {
    await seek(page, index)
    const panel = async (name) => {
      if (isMobile) await button(page, name).click()
    }
    const snapshot = () =>
      page
        .locator('[data-queue-node]')
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.queueNode).join(''))
    const check = async () => {
      await replay(page).click()
      const prior = await snapshot()
      if (index === 4) expect(prior).toBe('')
      if (index === 8) expect(prior).toBe('BC')
      if (index === 18) expect(prior).toBe('D')
      await replay(page).click()
      expect(await snapshot()).toBe(queue)
      await expect(slider(page)).toHaveValue(String(index))
    }
    await check()
    await expect(page.locator('[data-graph-node="' + active + '"] .node-body')).toHaveClass(/is-on/)
    await expect(page.locator('[data-graph-node="' + queue + '"] .node-body')).toHaveClass(
      /is-queued/,
    )
    await capture(page, info, '35-' + index)
    await replay(page).click()
    await replay(page).click()
    expect(await snapshot()).toBe(queue)
    await panel('状态')
    await check()
    await expect(
      page
        .locator('.node-state tbody tr')
        .filter({ has: page.locator('th', { hasText: node }) })
        .locator('td'),
    ).toHaveText(cells)
    if (isMobile) await capture(page, info, '35-state-' + index)
    await replay(page).click()
    await replay(page).click()
    await panel('代码')
    await check()
    await expect(page.locator('.current-code')).toContainText(code)
    await replay(page).click()
    await replay(page).click()
    await panel('图与队列')
  }
})
