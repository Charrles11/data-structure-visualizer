import { test, expect } from '@playwright/test'
const button = (p, name) => p.getByRole('button', { name, exact: true })
const capture = async (page, info, name) => {
  if (process.env.VISUAL_OUT)
    await page.screenshot({
      path: process.env.VISUAL_OUT + '/' + info.project.name + '-' + name + '.png',
    })
}
test('54 比较柱、下标和交换前后值同步，改数后不交换', async ({ page }, info) => {
  await page.goto('/?q=冒泡')
  await button(page, '第一次用？跟我操作').click()
  const d = page.getByRole('dialog', { name: '新手操作引导' })
  const bars = d.locator('.chart .cv__barnum')
  const checkPair = async (value) => {
    await expect(bars).toHaveText(['38', '49', '65', value, '27'])
    await expect(d.locator('.chart .cv__bar.is-hot + text')).toHaveText(['65', value])
    await expect(d.locator('.chart .cv__idx.is-hot')).toHaveText(['2', '3'], { timeout: 1000 })
    const colors = await d
      .locator('.chart .cv__idx')
      .evaluateAll((ns) => ns.map((n) => globalThis.getComputedStyle(n).fill))
    expect(colors[2]).not.toBe(colors[0])
  }
  await checkPair('13')
  await capture(page, info, '54-before')
  await button(d, '大，应该交换').click()
  await button(d, '下一步').click()
  await expect(bars).toHaveText(['38', '49', '13', '65', '27'])
  for (const name of ['播放', '暂停', '返回交换，查看代码']) await button(d, name).click()
  await d.locator('.cp__line.is-on').click()
  await expect(d.locator('.caption')).toContainText('65 → 13')
  await button(d, '试试时间轴').click()
  await d.getByRole('slider').press('ArrowLeft')
  await button(d, '回看前后步骤').click()
  await expect(bars).toHaveText(['38', '49', '13', '65', '27'])
  await button(d, '试改数据').waitFor()
  await checkPair('13')
  await button(d, '试改数据').click()
  await d.getByLabel('修改第四个数').fill('73')
  await button(d, '重新比较').click()
  await expect(d).toContainText('65 > 73 为 false')
  await checkPair('73')
  await capture(page, info, '54-no-swap')
  await button(d, '返回目录').click()
})
