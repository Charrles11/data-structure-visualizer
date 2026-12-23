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

  const screens = [
    [360, 640],
    [320, 568],
    [568, 320],
    [640, 360],
  ]
  test('折半查找练习退回首帧，缩放和横向滚动不遮挡区间提示', async ({ page }) => {
    await page.goto('/practice')
    await page.locator('.pv__exercise').filter({ hasText: '缩减查找区间' }).click()
    const back = page.getByRole('button', { name: '上一步', exact: true })
    await back.click()
    await back.click()
    const note = page.locator('.wb__search-note')
    await expect(note).toHaveText('查找 41 区间 [0, 9]')
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height })
      await page.locator('.wb__canvas .cvw').evaluate((el) => {
        el.scrollLeft = el.scrollWidth
      })
      await expect(note).toBeInViewport({ ratio: 0.99 })
      expect(
        await note.evaluate((el) => parseFloat(globalThis.getComputedStyle(el).fontSize)),
      ).toBeGreaterThanOrEqual(12)
      await expect(page.locator('svg.cv .cv__note')).toBeHidden()
    }
    await page.getByRole('button', { name: '下一步', exact: true }).click()
    await expect(note).toContainText('mid')
  })

  for (const [width, height] of screens) {
    test('堆排序第 12 帧至多一次下滑可见完整变化 ' + width, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/algorithms/sort/heap-sort')
      await expect(page.locator('.heap-size')).toHaveText('有效堆 8 / 8')
      await page.getByRole('slider').evaluate((el) => {
        el.value = '11'
        el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
      })
      const diff = page.locator('.wb__diff')
      await expect(diff).toContainText('76：A[1] → A[0]')
      const cue = page.getByRole('button', { name: '还有内容，向下滑' })
      if (width !== 360 && (await cue.isVisible())) await cue.tap()
      await expect(diff).toBeInViewport({ ratio: 0.99 })
      if (width === 360) {
        const gap = await diff.evaluate((el) => {
          const pane = el.closest('.wb__pane')
          return pane.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom
        })
        expect(gap, '变化行与播放器之间需保留跨平台字体余量').toBeGreaterThanOrEqual(4)
      }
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
