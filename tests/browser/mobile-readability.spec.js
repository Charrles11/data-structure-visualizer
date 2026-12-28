import { test, expect } from '@playwright/test'
import { openData } from './open-data.js'

const groups = {
  array: 'matrix-sparse array-store matrix-symmetric matrix-triangle matrix-tridiagonal',
  list: 'link-no-head link-head-node link-double-no-head link-double-head link-circular link-circular-double',
  stack:
    'stack-link-head stack-link-no-head queue-link-head queue-link-no-head stack-bracket stack-expression queue-level-order',
  string: 'string-naive',
  tree: 'tree-bst tree-threaded',
  graph: 'graph-link dfs dijkstra bellman topological critical-path',
  search: 'red-black-tree b-tree hash-chain hash-open',
}

async function checkFrames(page) {
  const slider = page.locator('.pl input[type=range]')
  const issues = await slider.evaluate(async (el) => {
    const failures = []
    for (let i = 0; i <= Number(el.max); i++) {
      el.value = String(i)
      el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
      await new Promise(globalThis.requestAnimationFrame.bind(globalThis))
      const svg = globalThis.document.querySelector('.cvw svg.cv')
      const texts = [...(svg?.querySelectorAll('text') ?? [])].filter(
        (t) => t.textContent.trim() && t.getBoundingClientRect().width,
      )
      if (!texts.length) {
        failures.push([i, '空画布'])
        continue
      }
      const box = svg.getBoundingClientRect()
      for (const [k, t] of texts.entries()) {
        const a = t.getBoundingClientRect()
        const size = parseFloat(globalThis.getComputedStyle(t).fontSize) * t.getScreenCTM().a
        if (size < 10) failures.push([i, t.textContent, size])
        if (
          a.left < box.left - 1 ||
          a.right > box.right + 1 ||
          a.bottom > box.bottom + 1 ||
          a.top < box.top - 1
        )
          failures.push([i, '裁切', t.textContent])
        for (const u of texts.slice(k + 1)) {
          const z = u.getBoundingClientRect()
          if (
            Math.min(a.right, z.right) - Math.max(a.left, z.left) > 1 &&
            Math.min(a.bottom, z.bottom) - Math.max(a.top, z.top) > 2
          )
            failures.push([i, '重叠', t.textContent, u.textContent])
        }
      }
    }
    return failures
  })
  expect(issues).toEqual([])
}
for (const [group, slugs] of Object.entries(groups)) {
  for (const slug of slugs.split(' ')) {
    test(slug + ' 窄屏与旋转后每帧文字可读', async ({ page, isMobile }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize(
        isMobile ? { width: 360, height: 640 } : { width: 320, height: 568 },
      )
      await page.goto('/algorithms/' + group + '/' + slug)
      await checkFrames(page)
      if (slug === 'stack-link-head') {
        await expect(page.locator('.cvw .cv__val')).toHaveText(['Ø', '20', '10'])
      }
      if (slug === 'link-double-head') {
        expect(
          await page.locator('.cvw').evaluate((el) => el.scrollWidth - el.clientWidth),
        ).toBeLessThanOrEqual(1)
      }
      const slider = page.locator('.pl input[type=range]')
      const last = await slider.inputValue()
      await page.setViewportSize({ width: 640, height: 360 })
      await expect(slider).toHaveValue(last)
      await checkFrames(page)
      if (slug === 'stack-expression' || slug === 'stack-bracket') {
        await page.setViewportSize({ width: 568, height: 320 })
        await checkFrames(page)
      }
      if (slug === 'hash-open') {
        expect(
          await page.locator('.cvw').evaluate((el) => el.scrollHeight - el.clientHeight),
        ).toBeLessThanOrEqual(1)
      }
    })
  }
}
for (const course of ['tree/tree-bst', 'search/red-black-tree', 'search/b-tree']) {
  test(course + ' 长整数保持可读', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('/algorithms/' + course)
    await openData(page)
    await page.getByLabel('输入演示数据').fill('0,-2147483648,2147483647,-42,42')
    await page.getByRole('button', { name: '创建', exact: true }).click()
    await page.getByRole('button', { name: '暂停', exact: true }).click()
    await checkFrames(page)
    await expect(page.locator('.cvw svg.cv')).toContainText('-2147483648')
    const last = await page.locator('.pl input[type=range]').inputValue()
    await page.reload()
    await expect(page.locator('.pl input[type=range]')).toHaveValue(last)
    await expect(page.locator('.cvw svg.cv')).toContainText('-2147483648')
  })
}

test('横屏长整数和小数栈值不压缩字号，结果不溢出操作数栈', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/algorithms/stack/stack-expression')
  for (const expr of ['9*9*9*9*9*9', '1/3+2/3+1/9']) {
    await openData(page)
    await page.getByLabel('表达式', { exact: true }).fill(expr)
    const button = (name) => page.getByRole('button', { name, exact: true })
    await button('创建').click()
    await button('暂停').click()
    const toggle = button('自定义数据')
    if ((await toggle.getAttribute('aria-expanded')) === 'true') await toggle.click()
    await checkFrames(page)
    const entry = page.locator('.stack').first().locator('.top .entry')
    await expect(entry).toContainText(expr.startsWith('9') ? '531441' : '≈1.11')
    expect(
      await entry.evaluate((el) => {
        const rect = el.previousElementSibling.getBoundingClientRect()
        const value = el.getBoundingClientRect()
        return value.left >= rect.left && value.right <= rect.right
      }),
    ).toBe(true)
  }
})
