import { test, expect } from '@playwright/test'
for (const [slug, action, choice, anchor, description] of [
  ['array', '插入', '间隙1', 'L.length++', '变成 3'],
  ['link-no-head', '头插', null, 'L = s;', '新首元'],
  ['link-head-node', '尾插', null, 'tail->next = s', '尾插完成'],
  ['link-double-no-head', '插入', '前驱2', 'p->next = s', '第 3 位'],
  ['link-double-head', '插入', '前驱0', 'p->next = s', '第 1 位'],
  ['link-circular', '删除', '删除位置1', 'visit(p)', '遍历 8'],
  ['link-circular-double', '删除', '删除位置2', 'visit(p)', '遍历 7'],
  ['link-static', '插入', '间隙2', 'L[p].next = s', '第 2 位'],
]) {
  test(slug + ' · 位置选择、撤销、应用与操作回看', async ({ page }) => {
    await page.goto('/algorithms/list/' + slug)
    const btn = (name) => page.getByRole('button', { name, exact: true })
    const toggle = btn('自定义数据')
    await toggle.click()
    await btn('操作序列').click()
    const editor = page.locator('.list-ops')
    const field = (name) => editor.getByLabel(name, { exact: true })
    if (choice) await field('初始表').fill('7,8')
    await editor.getByRole('button', { name: action, exact: true }).click()
    if (choice) await btn(choice).click()
    async function add() {
      if (action !== '删除') await field('新值').fill('-7')
      await btn('添加操作').click()
    }
    await add()
    await btn('撤销上一步').click()
    await expect(btn('应用输入')).toBeDisabled()
    if (action !== '删除') await expect(field('新值')).toHaveValue('-7')
    await btn('添加操作').click()
    await btn('应用输入').click()
    await expect(editor).toBeHidden()
    const slider = page.locator('.pl .slider input')
    await slider.evaluate((el) => {
      el.value = el.max
      el.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await expect(page.locator('.cp__line.is-on')).toContainText(anchor)
    await expect(page.locator('.wb__desc')).toContainText(description)
    await toggle.click()
    const jump = field('回看操作')
    await expect(jump.locator('option')).toHaveCount(2)
    const first = await jump.locator('option').last().getAttribute('value')
    await jump.selectOption({ index: 1 })
    await expect(slider).toHaveValue(first)
    await expect(editor).toBeHidden()
  })
}

test('带头单链表 · 连续尾插逐个查找尾结点，返回目录后保留序列与断点', async ({ page }) => {
  await page.goto('/algorithms/list/link-head-node')
  const btn = (name) => page.getByRole('button', { name, exact: true })
  await btn('自定义数据').click()
  await btn('操作序列').click()
  await btn('尾插').click()
  for (const value of ['4', '4', '-2']) {
    await page.getByLabel('新值', { exact: true }).fill(value)
    await btn('添加操作').click()
  }
  await btn('应用输入').click()
  await btn('自定义数据').click()
  const jump = page.getByLabel('回看操作')
  await jump.selectOption({ index: 3 })
  const slider = page.locator('.pl .slider input')
  const index = Number(await slider.inputValue()) + 2
  await slider.evaluate((el, i) => {
    el.value = String(i)
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, index)
  await expect(page.locator('.cp__line.is-on')).toContainText('while (tail->next)')
  await expect(page.locator('.wb__desc')).toContainText('前进到 #1')
  await page.locator('.wb__back').click()
  await page.locator('.catalog__course[data-lesson="link-head-node"]').click()
  await expect(slider).toHaveValue(String(index))
  await btn('自定义数据').click()
  await expect(jump.locator('option')).toHaveCount(4)
  await btn('撤销上一步').click()
  await btn('取消').click()
  await expect(slider).toHaveValue(String(index))
})
