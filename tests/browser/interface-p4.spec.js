import { test, expect } from '@playwright/test'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const capture = async (page, info, name) => {
  if (process.env.P4_EVIDENCE)
    await page.screenshot({
      animations: 'disabled',
      path: process.env.P4_EVIDENCE + '/' + info.project.name + '-' + name + '.png',
    })
}
test('目录缩略图、分类与学习状态组合筛选，返回后可清空', async ({ page, isMobile }, info) => {
  await page.goto('/')
  const cards = page.locator('.catalog__course')
  await expect(cards).toHaveCount(60)
  await expect(page.locator('.course-art[aria-hidden=true]')).toHaveCount(3)
  const descriptions = page.locator('.catalog__description')
  await expect(descriptions).toHaveCount(60)
  expect(
    await descriptions.evaluateAll((nodes) =>
      nodes.every(
        (el) =>
          el.textContent.trim() &&
          el.scrollWidth <= el.clientWidth + 1 &&
          el.scrollHeight <= el.clientHeight + 1,
      ),
    ),
  ).toBe(true)
  await capture(page, info, 'home')
  if (isMobile) {
    await expect(page.locator('#category-options')).toBeHidden()
    await button(page, '展开分类，当前全部').tap()
  }
  await button(page, '线性表').click()
  await page.getByLabel('学习状态').click()
  await page.getByRole('option', { name: '未开始' }).click()
  await page.getByLabel('搜索算法', { exact: true }).fill('单链表')
  await expect(page).toHaveURL(/cat=list.*status=new/)
  await expect(cards.first()).toContainText('无头单链表')
  await capture(page, info, 'filter')
  await cards.first().click()
  await expect(page.getByRole('slider').first()).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/cat=list.*status=new/)
  await expect(cards.first()).toBeFocused()
  await button(page, '清空筛选').click()
  await expect(cards).toHaveCount(60)
  await expect(page.getByLabel('搜索算法', { exact: true })).toBeFocused()
})
for (const [name, path] of [
  ['bfs', 'graph/bfs'],
  ['list', 'list/linked-list-insert'],
  ['sort', 'sort/quick-sort-lomuto'],
]) {
  test(name + ' 共用按钮、触控范围和总结回看不重复记账', async ({ page, isMobile }, info) => {
    await page.goto('/algorithms/' + path)
    const slider = page.getByRole('slider').first()
    await expect(slider).toBeVisible()
    for (const [width, height] of isMobile
      ? [
          [320, 568],
          [640, 360],
          [360, 640],
        ]
      : [[1366, 768]]) {
      await page.setViewportSize({ width, height })
      for (const label of ['上一步', '播放', '下一步', '重看本步']) {
        const control = button(page, label)
        await expect(control.locator('svg[aria-hidden=true]')).toBeVisible()
        const box = await control.boundingBox()
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5)
        if (isMobile) {
          expect(box.height).toBeGreaterThanOrEqual(44)
          expect(box.width).toBeGreaterThanOrEqual(44)
        }
      }
    }
    await button(page, '下一步').press('Enter')
    await capture(page, info, name)
    await slider.press('End')
    await button(page, '上一步').click()
    await button(page, '下一步').click()
    await page.locator('.summary-title').click()
    const records = () =>
      page.evaluate(() =>
        Object.entries(localStorage).filter(([key]) => key.startsWith('tuzhan.practice.lesson.')),
      )
    const old = await records()
    expect(old.length).toBe(1)
    await capture(page, info, name + '-summary')
    await button(page, '回看关键步').click()
    await expect(page.locator('.lesson-summary')).toHaveCount(0)
    const step = Number(await slider.inputValue())
    expect(step).toBeGreaterThan(0)
    expect(step).toBeLessThan(Number(await slider.getAttribute('max')))
    await slider.press('End')
    await button(page, '上一步').click()
    await button(page, '下一步').click()
    expect(await records()).toEqual(old)
  })
}
test('图数据入口、教学片段、编辑器支持范围及练习提示', async ({ page, isMobile }, info) => {
  await page.goto('/algorithms/graph/prim')
  await expect(page.locator('.wb__context')).not.toContainText('固定示例')
  await expect(button(page, '自定义数据')).toBeVisible()
  await expect(page.locator('.di__fixed')).toHaveCount(0)
  await capture(page, info, 'fixed')
  if (isMobile) await button(page, '代码').click()
  await expect(page.locator('.cp__tip')).toHaveText('教学片段')
  await page.goto('/editor')
  if (isMobile) await button(page, '代码').click()
  await button(page, '支持范围').click()
  await expect(page.getByRole('dialog')).toContainText('不会上传')
  await button(page, '知道了').click()
  await button(page, '运行代码').click()
  await expect(button(page, '下一步').locator('svg')).toBeVisible()
  await capture(page, info, 'editor')
  await page.goto('/practice')
  await expect(page.locator('#retry-status')).toHaveText('暂无待回练的错题')
  await capture(page, info, 'practice')
})
