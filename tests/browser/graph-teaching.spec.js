import { expect, test } from '@playwright/test'

const examples = [
  ['prim', 6, 'MinCost(lowcost)', 'F—D'],
  ['dijkstra', 3, 'candidate >= dist[v]', 'C→B'],
  ['bellman', 7, 'if (!changed) break;', '第 2 轮'],
]

for (const [slug, frame, statement, operation] of examples) {
  test('graph teaching ' + slug, async ({ page, isMobile }, info) => {
    const act = (button) => (isMobile ? button.tap() : button.click())
    const step = (name = '下一步') =>
      act(page.getByRole('group', { name: '播放控制' }).getByRole('button', { name, exact: true }))
    const tab = async (name) => {
      if (isMobile) await act(page.getByRole('button', { name, exact: true }))
    }
    const capture = async (label) => {
      if (process.env.GRAPH_EVIDENCE) {
        await page.screenshot({
          path: [
            process.env.GRAPH_EVIDENCE,
            info.project.name + '-' + slug + '-' + label + '.png',
          ].join('/'),
        })
      }
    }
    const edges = page.locator('.cv__edge')
    const arrows = page.locator('.cv__edge[marker-end]')
    const line = page.locator('.cp__line.is-on')
    const desc = page.locator('.wb__desc')
    await page.goto('/algorithms/graph/' + slug)
    for (let i = 1; i < frame; i++) await step()
    await expect(edges.first()).toBeVisible()
    await capture('canvas')
    const current = await desc.innerText()
    await step('上一步')
    await expect(desc).not.toHaveText(current)
    await step()
    await expect(desc).toHaveText(current)
    await tab('代码')
    await capture('code')
    await expect.soft(line).toContainText(statement, { timeout: 1000 })
    await page.getByLabel('选择代码语言').selectOption('cpp')
    await expect(page.locator('.cp__body')).toContainText('using namespace std;')
    await expect.soft(line).toContainText(statement, { timeout: 1000 })
    await capture('cpp')
    await tab('画布')
    await expect.soft(arrows).toHaveCount(slug === 'bellman' ? 6 : 0, { timeout: 1000 })
    await expect(desc).toContainText(operation)
    if (slug === 'prim') {
      await step()
      await expect(page.locator('.cv__edge.is-tree')).toHaveCount(3)
      for (let i = 0; i < 5; i++) await step()
      await expect(page.locator('.cv__edge.is-tree')).toHaveCount(5)
      await expect(desc).toContainText('总权值 15')
      await tab('代码')
      const language = page.getByLabel('选择代码语言')
      const checkAlignment = async () => {
        const number = page.locator('.cp__num.is-on')
        await expect(number).toBeInViewport()
        const [gutter, code] = await Promise.all([number.boundingBox(), line.boundingBox()])
        const offset = code.y + code.height / 2 - (gutter.y + gutter.height / 2)
        expect.soft(Math.abs(offset), '高亮语句与高亮行号应在同一行').toBeLessThan(3)
      }
      await expect(language).toHaveValue('cpp')
      await expect.soft(line).toContainText('return;')
      await expect(line).toBeInViewport()
      await checkAlignment()
      // 手动重放时不重新选择语言，避免切换语言触发的定位掩盖高亮错误。
      await step('上一步')
      await expect(line).toContainText('lowcost[k] = 0')
      await expect(line).toBeInViewport()
      await checkAlignment()
      await capture('manual-back')
      await step()
      await expect(language).toHaveValue('cpp')
      await capture('manual-end')
      await expect(line).toContainText('return;')
      await expect(line).toBeInViewport()
      await checkAlignment()
      for (const option of ['c', 'cpp']) {
        await language.selectOption(option)
        await expect(language).toHaveValue(option)
        await expect(line).toContainText('return;')
        await expect(line).toBeInViewport()
        await checkAlignment()
      }
      await step('上一步')
      await expect(line).toContainText('lowcost[k] = 0')
      await step('播放')
      await expect(line).toContainText('return;')
      await expect(line).toBeInViewport()
      await checkAlignment()
      await capture('final-code')
      await tab('画布')
      await expect(desc).toContainText('总权值 15')
      await expect(page.locator('.cv__edge.is-tree')).toHaveCount(5)
    } else if (slug === 'dijkstra') {
      await expect(page.locator('.cv__w.is-hot')).toHaveText('5')
      for (let i = 0; i < 7; i++) await step()
      await expect(desc).toContainText('F→E')
      await expect(page.locator('.cv__w.is-hot')).toHaveText('6')
      await capture('reverse')
      for (let i = 0; i < 4; i++) await step()
      await expect(desc).toContainText('最短距离为')
      await expect(page.locator('.cv__label')).toHaveText(['0', '6', '1', '5', '7', '5'])
    } else {
      await step()
      await expect(desc).toContainText('无可达负环')
    }
    await capture('result')
  })
}

for (const slug of ['topological', 'critical-path']) {
  test('keep arrows for ' + slug, async ({ page }) => {
    await page.goto('/algorithms/graph/' + slug)
    const edges = page.locator('.cv__edge')
    await expect(edges.first()).toBeVisible()
    await expect(page.locator('.cv__edge[marker-end]')).toHaveCount(await edges.count())
  })
}
