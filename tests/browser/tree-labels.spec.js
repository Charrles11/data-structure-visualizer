import { test, expect } from '@playwright/test'
import { openData } from './open-data.js'
for (const mode of ['pre', 'in', 'post', 'level', 'heap', 'heap-duplicates', 'avl']) {
  test('辅助标签逐帧 ' + mode, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 360, height: 640 })
    const path = mode.startsWith('heap')
      ? 'sort/heap-sort'
      : mode === 'avl'
        ? 'tree/tree-avl'
        : 'tree/tree-binary-link'
    await page.goto('/algorithms/' + path)
    if (path.endsWith('binary-link')) await page.getByLabel('遍历方式').selectOption(mode)
    if (mode === 'heap-duplicates') {
      await openData(page)
      await page.getByLabel('输入演示数据').fill('5,1,5,3,5,2,5,1')
      await page.getByRole('button', { name: '创建', exact: true }).click()
      await page.getByRole('button', { name: '暂停', exact: true }).click()
    }
    const slider = page.locator('.pl input[type=range]')
    await expect(slider).toBeVisible()
    await expect(
      page.locator(
        mode.startsWith('heap') ? '.heap-tree' : mode === 'avl' ? '.cv--avl' : '.traversal-info',
      ),
    ).toBeVisible()
    expect(Number(await slider.getAttribute('max'))).toBeGreaterThan(0)
    const faults = []
    for (const [width, height] of [
      [360, 640],
      [320, 568],
      [640, 360],
      ...(mode === 'pre' || mode === 'in' || mode === 'post' ? [[568, 320]] : []),
    ]) {
      await page.setViewportSize({ width, height })
      const result = await slider.evaluate(async (el) => {
        const min = {},
          issues = {}
        for (let i = 0; i <= Number(el.max); i++) {
          el.value = String(i)
          el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
          await new Promise((resolve) => globalThis.requestAnimationFrame(resolve))
          const svg = globalThis.document.querySelector('.cvw svg.cv')
          const root = svg.getBoundingClientRect()
          if (Number(el.value) !== i) issues.cursor = i
          const labels = [...svg.querySelectorAll('text')].filter((e) => e.textContent.trim())
          const boxes = labels.map((e) => e.getBoundingClientRect())
          labels.forEach((t, j) => {
            const a = boxes[j]
            const cls = t.classList[0] || 'feedback'
            const size = parseFloat(globalThis.getComputedStyle(t).fontSize) * t.getScreenCTM().a
            min[cls] = Math.min(min[cls] ?? 100, Number(size.toFixed(2)))
            if (
              a.left < root.left - 1 ||
              a.right > root.right + 1 ||
              a.top < root.top - 1 ||
              a.bottom > root.bottom + 1
            )
              issues['clip ' + cls] ??= [i, t.textContent]
            for (let k = 0; k < j; k++) {
              const b = boxes[k]
              if (
                Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
              )
                issues['overlap ' + cls] ??= [i, t.textContent, labels[k].textContent]
            }
          })
        }
        return { min, issues }
      })
      expect(Object.keys(result.min).length).toBeGreaterThan(1)
      if (process.env.LABEL_OUT) console.log(mode, width, JSON.stringify(result))
      if (Object.keys(result.issues).length || Math.min(...Object.values(result.min)) < 10)
        faults.push({ width, ...result })
    }
    expect(faults).toEqual([])
  })
}
