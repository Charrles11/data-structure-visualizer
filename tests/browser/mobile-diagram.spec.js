import { expect, test } from '@playwright/test'

import { openData } from './open-data.js'

for (const [course, step, label, count, minimum, input] of [
  ['graph/prim', 6, '.cv__w', 10, 12],
  ['graph/kruskal', 6, '.cv__w', 10, 12],
  ['tree/tree-avl', 7, '.cv__hint', 3, 9],
  ['tree/tree-avl', 15, '.cv__hint', 7, 9, '4,2,6,1,3,5,7,8'],
  ['sort/heap-sort', 11, '.heap-index', 8, 10],
]) {
  test(
    course + ' 第' + (step + 1) + '帧 窄屏标注可读，旋转后不裁切或改变进度',
    async ({ page, isMobile }) => {
      await page.setViewportSize({ width: 320, height: 568 })
      await page.goto('/algorithms/' + course)
      if (input) {
        await openData(page)
        await page.getByLabel('输入演示数据').fill(input)
        await page.getByRole('button', { name: '创建', exact: true }).click()
        await page.getByRole('button', { name: '暂停', exact: true }).click()
      }
      const slider = page.locator('.pl input[type=range]')
      await slider.evaluate((el, i) => {
        el.value = String(i)
        el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
      }, step)
      const canvas = page.locator('.cvw')
      await expect(canvas.locator(label)).toHaveCount(count)
      for (const [width, height] of [
        [320, 568],
        [640, 360],
        [360, 640],
      ]) {
        await page.setViewportSize({ width, height })
        await expect(slider).toHaveValue(String(step))
        const boxes = await canvas.evaluate((root, label) => {
          const bounds = root.getBoundingClientRect()
          const all = [...root.querySelectorAll('text')].filter((el) => el.textContent.trim())
          const overlaps = []
          for (const [i, el] of all.entries()) {
            const a = el.getBoundingClientRect()
            for (const next of all.slice(i + 1)) {
              const b = next.getBoundingClientRect()
              if (
                Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
              )
                overlaps.push([el.textContent, next.textContent])
            }
          }
          const clipped = [...all, ...root.querySelectorAll('.node-body')]
            .filter((el) => {
              const r = el.getBoundingClientRect()
              return (
                r.left < bounds.left - 1 ||
                r.right > bounds.right + 1 ||
                r.top < bounds.top - 1 ||
                r.bottom > bounds.bottom + 1
              )
            })
            .map((el) => el.outerHTML)
          const font = Math.min(
            ...[...root.querySelectorAll(label)].map(
              (el) => parseFloat(globalThis.getComputedStyle(el).fontSize) * el.getScreenCTM().a,
            ),
          )
          return { clipped, overlaps, font }
        }, label)
        expect(boxes.clipped).toEqual([])
        expect(boxes.overlaps).toEqual([])
        expect(boxes.font).toBeGreaterThanOrEqual(minimum)
      }
      if (course.startsWith('graph/')) {
        const d = canvas.locator('[data-graph-node="D"]')
        if (isMobile) await d.tap()
        else await d.click()
        await expect(d).toHaveAttribute('aria-pressed', 'true')
      }
    },
  )
}
