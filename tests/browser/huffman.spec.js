import { test, expect } from '@playwright/test'
import { openData } from './open-data.js'
test('哈夫曼树 · 选根、挂接、WPL、编码和回退', async ({ page, isMobile }) => {
  await page.goto('/algorithms/tree/tree-huffman')
  const slider = page.locator('.pl .slider input')
  const hf = page.locator('.hf')
  const tab = (name) => hf.getByRole('button', { name, exact: true }).click()
  await expect(hf.locator('strong')).toHaveText('WPL 0')
  for (const line of ['int l=', 't[l].parent', 'wpl +=']) {
    await slider.press('ArrowRight')
    if (!isMobile) await expect(page.locator('.cp__line.is-on')).toContainText(line)
  }
  await expect(hf.locator('strong')).toHaveText('WPL 8')
  await slider.press('End')
  await expect(hf.locator('strong')).toHaveText('WPL 271')
  expect(
    await hf.locator('strong').evaluate((el) => {
      const r = el.getBoundingClientRect()
      return el.contains(el.ownerDocument.elementFromPoint(r.right - 5, r.top + r.height / 2))
    }),
  ).toBe(true)
  await tab('追踪 a')
  await expect(hf.locator('.note')).toContainText('0001 · 贡献 5 × 4 = 20')
  await expect(hf.locator('.hot line')).toHaveCount(4)
  await tab('节点表')
  await expect(hf.locator('tbody tr')).toHaveCount(15)
  await expect(hf.locator('tbody tr').last().locator('td')).toHaveText([
    '15',
    '—',
    '100',
    '0',
    '13',
    '14',
  ])
  await tab('编码表')
  await expect(hf.locator('.note')).toHaveText('贡献合计 271')
  await slider.press('Home')
  await expect(hf.getByText('待编码', { exact: true })).toHaveCount(8)
  await openData(page)
  await page.getByLabel('输入演示数据').fill('0,0')
  await page.getByRole('button', { name: '创建', exact: true }).click()
  await slider.press('End')
  await tab('编码表')
  await expect(hf.locator('tbody tr td:nth-child(3)')).toHaveText(['0', '1'])
  await expect(hf.locator('.note')).toHaveText('贡献合计 0')
})
