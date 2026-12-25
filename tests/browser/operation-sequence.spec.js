import { test, expect } from '@playwright/test'

const scenarios = [
  ['stack-array', '栈已空', 'return true'],
  ['stack-link-head', 'S->next 移到 NULL', 'S->next = p->next'],
  ['stack-link-no-head', 'S 移到 NULL', 'S = p->next'],
  ['queue-array', 'front 移到 2', 'Q.front++'],
  ['queue-circular', 'front 移到 2', 'Q.front + 1'],
  ['queue-link-head', 'rear 退回头结点', 'Q.rear = Q.front'],
  ['queue-link-no-head', 'front 和 rear 都为空', 'Q.rear = nullptr'],
  ['queue-deque', '队尾出队：先让 rear 回退到 3', 'D.rear - 1'],
]
for (const [slug, desc, line] of scenarios) {
  test(slug + ' · 操作草稿、空取、交错进出及代码落点', async ({ page }) => {
    await page.goto('/algorithms/stack/' + slug)
    const btn = (name) => page.getByRole('button', { name, exact: true })
    const toggle = btn('自定义数据')
    await toggle.click()
    const numeric = page.getByLabel('输入演示数据', { exact: true })
    const old = await numeric.inputValue()
    await btn('操作序列').click()
    const ops = page.locator('#demo-inputs .ops')
    const field = ops.getByLabel('操作数值')
    const stack = slug.startsWith('stack'),
      deque = slug === 'queue-deque'
    const add = stack ? '入栈' : deque ? '队头入队' : '入队'
    const take = stack ? '出栈' : deque ? '队头出队' : '出队'
    await field.fill('2.5')
    await btn(add).click()
    await expect(ops.getByRole('alert')).toContainText('整数')
    await field.fill('-7')
    await btn(take).click()
    await btn(add).click()
    await btn(take).click()
    await field.fill('0')
    await btn(deque ? '队尾入队' : add).click()
    await btn(deque ? '队尾出队' : take).click()
    await btn(take).click()
    await ops.locator('.strip button').last().click()
    await expect(ops.locator('.strip button')).toHaveCount(5)
    await btn('数字输入').click()
    await expect(numeric).toHaveValue(old)
    await btn('操作序列').click()
    await btn('创建').click()
    await btn('暂停').click()
    await toggle.click()
    const slider = page.locator('.pl .slider input')
    const seek = (step) =>
      slider.evaluate((el, s) => {
        el.value = s || el.max
        el.dispatchEvent(new Event('change', { bubbles: true }))
      }, step)
    const code = page.locator('.cp__line.is-on')
    await seek('1')
    await expect(code).toContainText('return false')
    await expect(page.locator('.wb__desc')).toContainText('返回 false')
    await seek('')
    await expect(code).toContainText(line)
    await expect(page.locator('.wb__desc')).toContainText(desc)
    if (slug === 'stack-array') {
      await page.getByRole('button', { name: '预测练习' }).click()
      await page.locator('.guided-quiz').getByText('退出练习').click()
      await expect(page.locator('.wb__desc')).toContainText(desc)
    }
    await toggle.click()
    await expect(ops.locator('.strip button')).toHaveCount(5)
    const jump = ops.getByLabel('回看操作')
    await expect(jump.locator('option')).toHaveCount(6)
    await jump.selectOption({ index: 1 })
    await expect(slider).toHaveValue('1')
    await expect(code).toContainText('return false')
    await seek('')
    await toggle.click()
    await btn('清空').click()
    await expect(btn('创建')).toBeDisabled()
    await expect(page.locator('.wb__desc')).toContainText(desc)
  })
}
