import { expect, test } from '@playwright/test'
const button = (page, name) => page.getByRole('button', { name, exact: true })
async function capture(page, info, key) {
  if (process.env.C4_SCREENSHOTS)
    await page.screenshot({
      path: process.env.C4_SCREENSHOTS + '/' + info.project.name + '-' + key + '.png',
    })
}
test('四种遍历的错误提示、撤回和切换重置', async ({ page }, info) => {
  await page.goto('/algorithms/tree/tree-binary-link')
  const choose = (id) => button(page, '选择访问节点 ' + id).click()
  for (const [mode, first, second] of [
    ['pre', 1, 2],
    ['in', 4, 2],
    ['post', 4, 5],
    ['level', 1, 2],
  ]) {
    await page.getByLabel('遍历方式').selectOption(mode)
    await button(page, '自己走一遍').click()
    const feedback = page.locator('.wb__traversal strong')
    await choose(7)
    await expect(feedback).toContainText('还没轮到')
    await choose(7)
    await expect(feedback).toContainText('提示')
    await expect(page.getByRole('slider')).toHaveValue('0')
    await expect(page.locator('.cv__node.is-done')).toHaveCount(0)
    await choose(first)
    await choose(second)
    await expect(page.locator('.cv__note')).toContainText(first + ' → ' + second)
    await expect(page.locator('.cv__node.is-on + .cv__val')).toHaveText(String(second))
    await capture(page, info, mode)
    await button(page, '撤回一步').click()
    await expect(page.locator('.cv__node.is-done')).toHaveCount(1)
    await expect(page.locator('.cv__node.is-on + .cv__val')).toHaveText(String(first))
    await choose(7)
    await expect(feedback).not.toContainText('提示')
    await choose(second)
    await expect(feedback).toContainText('选对了')
  }
})
test('经过与访问独立，后序返回、层序队列同步', async ({ page }, info) => {
  await page.goto('/algorithms/tree/tree-binary-link')
  const next = () => button(page, '下一步').click()
  await next()
  await expect(page.locator('.traversal-pass')).toHaveCount(1)
  await expect(page.locator('.cv__node.is-on')).toHaveCount(0)
  await expect(page.locator('.traversal-info')).toContainText('经过 1')
  await page.getByLabel('遍历方式').selectOption('post')
  for (let i = 0; i < 6; i++) await next()
  await expect(page.locator('.traversal-info')).toContainText('从 4 返回 2')
  await capture(page, info, 'return')
  await page.getByLabel('遍历方式').selectOption('level')
  for (let i = 0; i < 5; i++) await next()
  await expect(page.locator('.traversal-queue')).toContainText('第 2 层 · 队首 2 → 3')
  await capture(page, info, 'queue')
  await button(page, '上一步').click()
  await expect(page.locator('.traversal-queue')).toHaveText('第 2 层 · 队首 2')
})
