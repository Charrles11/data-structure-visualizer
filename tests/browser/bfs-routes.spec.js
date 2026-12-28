import { test, expect } from '@playwright/test'
import { bfsPresets } from '../../src/algorithms/bfs-presets.ts'

// 用界面帧号定位，时间轴的值从 0 开始。直接跳帧也应能读出访问方向和父链。
async function seek(page, frame) {
  const slider = page.getByRole('slider').first()
  await slider.evaluate((el, index) => {
    el.value = String(index)
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, frame - 1)
  await expect(slider).toHaveValue(String(frame - 1))
}

async function visit(page, frame, kind, from, to, queue) {
  await seek(page, frame)
  const edge = page.locator('.graph-surface .bfs-visit')
  await expect(edge).toHaveAttribute('data-kind', kind)
  await expect(edge).toHaveAttribute('data-from', from)
  await expect(edge).toHaveAttribute('data-to', to)
  await expect(page.locator('[data-queue-node]')).toHaveText(queue)
}

async function paths(page, tree, route) {
  const id = await page.getByLabel('示例图').inputValue()
  const order = bfsPresets.find((preset) => preset.id === id).edges.map((edge) => edge.join(''))
  const edges = page.locator('.graph-surface .cv__edge')
  await expect(edges).toHaveCount(order.length)
  const marked = (name) =>
    edges.evaluateAll(
      (lines, { order, name }) => order.filter((_, i) => lines[i].classList.contains(name)),
      { order, name },
    )
  expect(await marked('is-tree')).toEqual(tree)
  if (route !== undefined) expect(await marked('is-route')).toEqual(route)
}

const cells = (page, name) =>
  page
    .locator('.node-state tbody tr')
    .filter({ has: page.getByRole('rowheader', { name, exact: true }) })
    .locator('td')

test.beforeEach(async ({ page }) => {
  await page.goto('/algorithms/graph/bfs')
})

test('降序菱形先从 C 发现 D，反向检查和等长跳过均保留原树', async ({ page, isMobile }) => {
  await page.getByLabel('邻居顺序').selectOption('desc')
  const tree = ['AB', 'AC', 'CD']
  await visit(page, 11, 'discover', 'C', 'D', ['B', 'D'])
  await paths(page, tree, ['AC', 'CD'])
  await visit(page, 12, 'check', 'C', 'A', ['B', 'D'])
  await paths(page, tree)
  await visit(page, 17, 'skip', 'B', 'D', ['D'])
  await paths(page, tree, ['AC', 'CD'])
  if (isMobile) await page.getByRole('button', { name: '状态', exact: true }).tap()
  await expect(cells(page, 'D')).toHaveText(['已入队', '2', 'C'])
})

test('队列推演图跳过 X 到 T 的等长边，保留 S → L → P → T 三段父链', async ({ page, isMobile }) => {
  await page.getByLabel('示例图').selectOption('transfer')
  const tree = ['SL', 'SR', 'LP', 'LX', 'PT']
  const route = ['SL', 'LP', 'PT']
  await visit(page, 27, 'discover', 'P', 'T', ['X', 'T'])
  await paths(page, tree, route)
  await visit(page, 34, 'check', 'X', 'T', ['T'])
  await visit(page, 35, 'skip', 'X', 'T', ['T'])
  await paths(page, tree, route)
  if (isMobile) await page.getByRole('button', { name: '状态', exact: true }).tap()
  await expect(cells(page, 'T')).toHaveText(['已入队', '3', 'P'])
})

test('遍历结束时不可达分量 D–E 不入树，退回后清除不可达标记', async ({ page, isMobile }) => {
  await page.getByLabel('示例图').selectOption('disconnected')
  await visit(page, 18, 'check', 'C', 'B', [])
  await seek(page, 21)
  await paths(page, ['AB', 'AC'], [])
  await expect(page.locator('.graph-surface .bfs-visit')).toHaveCount(0)
  await expect(page.locator('[data-queue-node]')).toHaveCount(0)
  if (isMobile) await page.getByRole('button', { name: '状态', exact: true }).tap()
  for (const node of ['D', 'E']) await expect(cells(page, node)).toHaveText(['不可达', '∞', '—'])
  await seek(page, 20)
  for (const node of ['D', 'E']) await expect(cells(page, node)).toHaveText(['未发现', '—', '—'])
})
