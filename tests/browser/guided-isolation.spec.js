import { test, expect } from '@playwright/test'

for (const [path, cell] of [
  ['list/linked-list-insert', /查看节点 10 的连接/],
  ['sort/quick-sort-lomuto', /查看数组下标 0/],
]) {
  test(path + ' · 对象历史中退出预测再刷新，保留正式帧和存档时间', async ({ page }) => {
    await page.goto('/algorithms/' + path)
    const slider = page.locator('.pl .slider input')
    const key = 'tuzhan.progress.v1.' + path.split('/')[1]
    const saved = () => page.evaluate((key) => localStorage.getItem(key), key)
    await slider.press('End')
    const end = await slider.inputValue()
    const original = await saved()
    expect(JSON.parse(original).cursor).toBe(Number(end))
    await page.getByRole('button', { name: cell }).first().click()
    const history = page.getByLabel('跳转到对象变化')
    await history.selectOption('0')
    await expect(slider).toHaveValue('0')
    await page.locator('.wb__predict').click()
    await expect(page.locator('.guided-quiz')).toBeVisible()
    expect(await saved()).toBe(original)
    await page.locator('.guided-quiz').getByText('退出练习').click()
    await expect(history).toBeVisible()
    await expect(slider).toHaveValue('0')
    expect(await saved()).toBe(original)
    await page.reload()
    await expect(slider).toHaveValue(end)
  })
}

test('Lomuto 实际交换与基准归位分别高亮完成写入的语句', async ({ page, isMobile }) => {
  await page.goto('/algorithms/sort/quick-sort-lomuto')
  const data = page.getByRole('button', { name: '自定义数据', exact: true })
  await data.click()
  await page.getByLabel('输入演示数据').fill('3,1,2')
  await page.getByRole('button', { name: '创建', exact: true }).click()
  await data.click()
  if (isMobile) await page.getByRole('button', { name: '代码', exact: true }).tap()
  const slider = page.locator('.pl .slider input')
  await slider.press('End')
  await slider.press('ArrowLeft')
  await slider.press('ArrowLeft')
  for (const [index, statement] of [
    [6, 'arr[j] = value;'],
    [7, 'arr[k] = pivot;'],
  ]) {
    await expect(slider).toHaveValue(String(index))
    for (const lang of ['c', 'cpp']) {
      await page.getByLabel('选择代码语言').selectOption(lang)
      await expect(page.locator('.cp__line.is-on')).toHaveText(statement)
    }
    await slider.press('ArrowRight')
  }
})
