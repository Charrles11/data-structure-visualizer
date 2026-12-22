import { test, expect } from '@playwright/test'

test.describe('手机端链表、栈和排序', () => {
  test.beforeEach(async ({ isMobile }) => test.skip(!isMobile, '仅测触屏窄视口'))
  async function readable(page, selector) {
    const labels = page.locator('svg.cv').locator(selector)
    await expect(labels.first()).toBeVisible()
    const sizes = await labels.evaluateAll((items) =>
      items.map((el) => parseFloat(globalThis.getComputedStyle(el).fontSize) * el.getScreenCTM().a),
    )
    const outside = await labels.evaluateAll((items) =>
      items
        .filter((el) => {
          const box = el.getBoundingClientRect()
          const canvas = el.ownerSVGElement.getBoundingClientRect()
          return (
            box.left < canvas.left - 1 ||
            box.right > canvas.right + 1 ||
            box.top < canvas.top - 1 ||
            box.bottom > canvas.bottom + 1
          )
        })
        .map((el) => el.textContent),
    )
    expect(outside).toEqual([])
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(10)
  }
  for (const [path, first] of [
    ['link-no-head', 'L = NULL'],
    ['link-head-node', 'pHead / pTail'],
  ]) {
    test(path + ' 从首帧到封口都能读清指针', async ({ page }) => {
      await page.goto('/algorithms/list/' + path)
      const svg = page.locator('svg.cv')
      await expect(svg).toContainText(first)
      const next = page.getByRole('button', { name: '下一步', exact: true })
      for (let i = 0; i < 15; i++) {
        await readable(page, 'text')
        if (await next.isDisabled()) break
        await next.tap()
      }
      await expect(svg.locator('.cv__note')).toContainText('return')
      await page.setViewportSize({ width: 640, height: 360 })
      await readable(page, 'text')
      await page.setViewportSize({ width: 320, height: 568 })
      await readable(page, 'text')
    })
  }
  for (const matrix of ['symmetric', 'triangle', 'tridiagonal']) {
    test(matrix + ' 压缩矩阵的行列、标题及线性槽可读', async ({ page }) => {
      await page.goto('/algorithms/array/matrix-' + matrix)
      for (const [width, height] of [
        [320, 568],
        [360, 640],
        [640, 360],
      ]) {
        await page.setViewportSize({ width, height })
        await readable(page, 'text:not(.matrix-flight text)')
      }
    })
  }

  test('括号匹配末帧不再高亮最后一项，回退恢复', async ({ page }) => {
    await page.goto('/algorithms/stack/stack-bracket')
    const svg = page.locator('svg.cv')
    for (let i = 1; i < 10; i++) {
      await page.getByRole('button', { name: '下一步', exact: true }).tap()
      if (i === 3) await expect(svg.locator('.entry')).toHaveText(['{', '[', '('])
      await readable(page, 'text')
    }
    await expect(svg.locator('.current')).toHaveCount(0)
    await expect(svg).toContainText('i = 8')
    await page.getByRole('button', { name: '上一步', exact: true }).tap()
    await expect(svg.locator('.current')).toHaveText(')')
  })
  for (const path of ['binary-insert-sort', 'shell-sort', 'quick-sort']) {
    test(path + ' 排序提示', async ({ page }) => {
      await page.goto('/algorithms/sort/' + path)
      await page.setViewportSize({ width: 320, height: 568 })
      await readable(page, '.cv__note')
      if (path === 'quick-sort') {
        await page.getByRole('button', { name: '下一步', exact: true }).tap()
        await readable(page, '.cv__ghostText')
        await page.setViewportSize({ width: 640, height: 360 })
        await readable(page, '.cv__ghostText')
      }
    })
  }
})
