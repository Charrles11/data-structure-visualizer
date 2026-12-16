import { expect, test } from '@playwright/test'

function lesson(page, mobile) {
  const controls = page.getByRole('group', { name: '播放控制' })
  const tab = async name => {
    if (mobile) await page.getByRole('button', { name, exact: true }).tap()
  }
  const step = async (name = '下一步') => {
    const button = controls.getByRole('button', { name, exact: true })
    if (mobile) await button.tap()
    else await button.click()
  }
  const code = async statement => {
    const active = page.locator('.cp__line.is-on')
    await expect(active).toContainText(statement)
    await expect.poll(() => active.evaluate(line => {
      const panel = line.closest('.cp__body')
      const top = panel.getBoundingClientRect().top
      const rect = line.getBoundingClientRect()
      return rect.top >= top && rect.bottom <= top + panel.clientHeight
    })).toBe(true)
  }
  return { step, tab, code }
}

test('KMP keeps the matching statement in view and realigns on fallback', async ({ page, isMobile }) => {
  await page.goto('/algorithms/string/string-kmp')
  const { step, tab, code } = lesson(page, isMobile)
  await step()
  await step()
  await tab('代码')
  await code('i++; j++;')
  await page.locator('.cp__body').evaluate(panel => { panel.scrollTop = 0 })
  await step()
  await code('i++; j++;')
  await page.getByLabel('选择代码语言').selectOption('cpp')
  await code('i++; j++;')
  await step()
  await step()
  await tab('画布')
  const matched = page.locator('rect[y="280"].is-ok')
  await expect(matched).toHaveCount(4)
  await step()
  await expect(page.locator('.cv__fail')).toContainText("S[4] = 'A' ≠ T[4] = 'C'")
  await expect(matched).toHaveCount(2)
  await expect(page.locator('rect[y="0"].is-on + text')).toHaveText('2')
  const x = y => page.locator(`rect[y="${y}"].is-on`).getAttribute('x')
  expect(await x(280)).toBe(await x(170))
  await tab('代码')
  await code('else j = next[j];')
  for (let i = 0; i < 3; i++) {
    await step()
    await code('i++; j++;')
  }
  await step()
  await code('return i - m;')
  await tab('画布')
  await expect(matched).toHaveCount(5)
  await expect(page.locator('.wb__desc')).toContainText('起点 2。共比较 8 次')
})

test('binary search excludes the midpoint and preserves success through replay', async ({ page, isMobile }) => {
  await page.goto('/algorithms/search/binary-search')
  const { step, tab, code } = lesson(page, isMobile)
  for (const [size, total, line] of [[5, 5, 'low = mid + 1;'], [3, 8, 'high = mid - 1;']]) {
    await step()
    await step()
    await expect(page.locator('.wb__desc')).toContainText(`排除 ${size} 个元素`)
    await expect(page.locator('.cv .is-excluded')).toHaveCount(total)
    await expect(page.locator('.cv__cell.is-on')).toHaveCount(0)
    await tab('代码')
    await code(line)
    await tab('画布')
  }
  await step()
  await step()
  await tab('代码')
  await code('return mid;')
  await step()
  await code('return mid;')
  await tab('画布')
  await expect(page.locator('.wb__desc')).toContainText('返回下标 5')
  await expect(page.locator('.cv__cell.is-on + .cv__val')).toHaveText('41')
  await step('上一步')
  await expect(page.locator('.wb__desc')).toContainText('命中下标 5')
})
