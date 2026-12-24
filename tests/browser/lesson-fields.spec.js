import { test, expect } from '@playwright/test'
const cases = [
  ['search/search-unsorted', ['7，-2，7', '7'], '返回零基下标 0', 'return i', '1,,2'],
  ['search/search-sorted', ['-2 3 7', '1'], '比较 2 次后返回 -1', 'a[i] > key', '2 1'],
  ['search/binary-search', ['-999', '0'], '查找失败', 'return -1', '2 1'],
  ['stack/stack-bracket', ['([)]'], '不匹配', '!Match', '([a]'],
  ['string/string-naive', ['a1', 'A12'], '返回 -1', 'return -1', 'a b'],
  ['string/string-kmp', ['AAAAAB', 'AAAB'], '起点 2', 'return i - m', ''],
]
for (const [path, inputs, desc, code, invalid] of cases) {
  test(path + ' · 自定义演示同步，校验失败保留原帧', async ({ page }) => {
    const button = (name) => page.getByRole('button', { name, exact: true })
    await page.goto('/algorithms/' + path)
    const fields = page.locator('#demo-inputs input')
    const toggle = button('自定义数据')
    await toggle.click()
    await expect(fields).toHaveCount(inputs.length)
    for (const [i, value] of inputs.entries()) await fields.nth(i).fill(value)
    await button('创建').click()
    await button('暂停').click()
    await toggle.click()
    const slider = page.locator('.pl .slider input')
    await slider.evaluate((el) => {
      el.value = el.max
      el.dispatchEvent(new Event('change', { bubbles: true }))
    })
    const explanation = page.locator('.wb__desc')
    await expect(explanation).toContainText(desc)
    await expect(page.locator('.cp__line.is-on')).toContainText(code)
    const index = await slider.inputValue()
    if (path.endsWith('kmp') || path.endsWith('binary-search')) {
      await page.getByRole('button', { name: '预测练习' }).click()
      await page.locator('.guided-quiz').getByText('退出练习').click()
      await expect(slider).toHaveValue(index)
      await expect(explanation).toContainText(desc)
    }
    await toggle.click()
    for (const [i, value] of inputs.entries()) await expect(fields.nth(i)).toHaveValue(value)
    await fields.first().fill(invalid)
    await button('创建').click()
    await expect(page.locator('#demo-inputs [role=alert]')).toBeVisible()
    await expect(fields.first()).toBeFocused()
    await expect(slider).toHaveValue(index)
    await expect(explanation).toContainText(desc)
    await button('填入示例').click()
    await expect(fields.first()).not.toHaveValue(invalid)
    await expect(explanation).toContainText(desc)
  })
}
