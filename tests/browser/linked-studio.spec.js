import { test, expect } from '@playwright/test'

const next = (page) => page.getByRole('button', { name: '下一步', exact: true })
const reset = (page) => page.getByRole('button', { name: '回到起点' })

async function advance(page, count) {
  for (let i = 0; i < count; i += 1) await next(page).click()
  await page.waitForTimeout(80)
}

async function edgeNames(page) {
  return page
    .locator('.cv__link[data-source]')
    .evaluateAll((nodes) =>
      nodes.map((node) => `${node.dataset.source}>${node.dataset.target}`).sort(),
    )
}

test.describe('链表插入样板', () => {
  test('桌面端把两个引用写入拆成可回看的连续关键帧', async ({ page, isMobile }) => {
    test.skip(isMobile, '桌面端检查代码锚点与三段引用改写')
    await page.goto('/algorithms/list/linked-list-insert')
    await expect(page.locator('.linked-legend')).toContainText('读取初始链表')
    await advance(page, 3)
    await expect(page.locator('.linked-legend')).toContainText('新节点就位')
    await expect(page.locator('[data-node-id="n3"] .cv__val')).toHaveText('30')
    await expect(page.locator('.cp__line.is-on')).toContainText(
      'Node* node = new Node{30, nullptr};',
    )

    await advance(page, 1)
    await expect(page.locator('.linked-legend')).toContainText('写入 next 引用')
    await expect(page.locator('.linked-legend')).toContainText('引用写入 1 次')
    await expect(page.locator('.cv__link.is-changed')).toHaveAttribute('data-source', 'n3')
    await expect(page.locator('.cp__line.is-on')).toContainText('node->next = prev->next;')
    expect(await edgeNames(page)).toEqual(['n0>n1', 'n1>n2', 'n3>n2'])

    await advance(page, 1)
    await expect(page.locator('.linked-legend')).toContainText('引用写入 2 次')
    await expect(page.locator('.cv__old-link')).toHaveCount(1)
    await expect(page.locator('.cp__line.is-on')).toContainText('prev->next = node;')
    expect(await edgeNames(page)).toEqual(['n0>n1', 'n1>n3', 'n3>n2'])
  })

  test('窄屏端关键帧保持节点可读且没有横向溢出', async ({ page, isMobile }) => {
    test.skip(!isMobile, '移动端边界检查')
    await page.goto('/algorithms/list/linked-list-insert?step=1')
    await reset(page).click()
    await expect(reset(page)).toBeDisabled()
    await expect(page.locator('.linked-legend')).toContainText('读取初始链表')
    await advance(page, 3)
    await expect(page.locator('.linked-legend')).toContainText('新节点就位')
    await advance(page, 1)
    await expect(page.locator('.linked-legend')).toContainText('引用写入 1 次')
    await advance(page, 1)
    await expect(page.locator('.cv__old-link')).toHaveCount(1)
    const metrics = await page.evaluate(() => ({
      width: globalThis.innerWidth,
      scrollWidth: globalThis.document.documentElement.scrollWidth,
      valueSize: Number.parseFloat(
        globalThis.getComputedStyle(globalThis.document.querySelector('.cv__val')).fontSize,
      ),
      pointerSize: Number.parseFloat(
        globalThis.getComputedStyle(globalThis.document.querySelector('.cv__ptr')).fontSize,
      ),
    }))
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.width)
    expect(metrics.valueSize).toBeGreaterThanOrEqual(16)
    expect(metrics.pointerSize).toBeGreaterThanOrEqual(12)
  })
})
