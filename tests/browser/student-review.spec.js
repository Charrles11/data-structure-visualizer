import { expect, test } from '@playwright/test'
import { openData } from './open-data.js'
const button = (p, name) => p.getByRole('button', { name, exact: true })
const binary = '/algorithms/search/binary-search'
const slider = (p) => p.locator('.pl .slider input')
async function seek(p, n) {
  await slider(p).evaluate((el, index) => {
    el.value = String(index - 1)
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, n)
  await expect(slider(p)).toHaveValue(String(n - 1))
}

test('冒泡归位、早停和总结只计同一趟判断，执行跳转不进入讲解帧', async ({ page, isMobile }) => {
  test.skip(isMobile, '桌面行导航')
  await page.goto('/algorithms/sort/bubble-sort')
  const nav = page.getByRole('navigation', { name: '当前行执行记录' })
  for (const detail of [false, true]) {
    if (detail) await page.getByLabel('演示模式').selectOption('detail')
    for (const [input, n] of [
      ['49,38,65,97,76,13,27,49', 6],
      ['1,2,3,4,5,6,7,8', 1],
      ['4,4,4,4,4,4,4,4', 1],
      ['8,7,6,5,4,3,2,1', 7],
    ]) {
      await openData(page)
      await page.getByLabel('输入演示数据').fill(input)
      await button(page, '创建').click()
      await button(page, '自定义数据').click()
      await seek(page, 1)
      const check = page.locator('.cp__line').filter({ hasText: 'if (!flag)' })
      await expect(check).toHaveAttribute('title', '点击定位 · 共 ' + n + ' 次')
      await check.click()
      for (let i = 1; i <= n; i++) {
        await expect(nav).toContainText('本行第 ' + i + ' 次，共 ' + n + ' 次')
        if (i < n) await button(page, '下次执行').click()
      }
      await expect(button(page, '下次执行')).toBeDisabled()
      if (n < 7) {
        await expect(page.locator('.wb__desc')).toContainText('flag 为 false')
        for (let j = 0; j < 2; j++) {
          await button(page, '下一步').click()
          await expect(nav).toContainText('本行第 ' + n + ' 次，共 ' + n + ' 次')
          await expect(button(page, '下次执行')).toBeDisabled()
        }
        await expect(page.locator('.wb__desc')).toContainText('排序完成')
      }
    }
  }
})

test('教材全称、英文缩写与常用简称返回相同课程', async ({ page }) => {
  await page.goto('/')
  const search = page.locator('#catalog-search')
  for (const [q, slug] of [
    ['先序遍历', 'tree-binary-link'],
    ['前序遍历', 'tree-binary-link'],
    ['后序遍历', 'tree-binary-link'],
    ['中序遍历', 'tree-binary-link'],
    ['层序遍历', 'tree-binary-link'],
    [' fifo ', 'queue-array'],
    ['LIFO', 'stack-array'],
    ['广度优先遍历', 'bfs'],
    ['表达式求值', 'stack-expression'],
    ['快速排序', 'quick-sort-lomuto'],
    ['链式队列', 'queue-link-head'],
  ]) {
    await search.fill(q)
    await expect(page.locator('.catalog__course[data-lesson="' + slug + '"]')).toBeVisible()
  }
  await search.clear()
  await expect(page.locator('.catalog__course')).toHaveCount(60)
})

test('折半预测不遮住左右边界和提交，刷新、分享、损坏快照互不覆盖', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(binary)
  await seek(page, 5)
  await button(page, '预测练习').click()
  for (const label of ['low', 'mid', 'high'])
    await expect(
      page.locator('.cvw text').filter({ hasText: new RegExp('^' + label + '$') }),
    ).toBeInViewport({ ratio: 0.98 })
  await expect
    .poll(() =>
      page
        .locator('.cvw')
        .first()
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    )
    .toBeLessThanOrEqual(1)
  await page.getByRole('radio').nth(1).check()
  await expect(button(page, '提交答案')).toBeInViewport({ ratio: 0.98 })
  await button(page, '退出练习').click()
  await expect(slider(page)).toHaveValue('4')
  await page.reload()
  await expect(slider(page)).toHaveValue('4')
  await page.goto(binary + '?step=1')
  await expect(slider(page)).toHaveValue('1')
  await seek(page, 3)
  await page.goto(binary)
  await expect(slider(page)).toHaveValue('4')
  await page.evaluate(() => sessionStorage.setItem('tuzhan.lesson.v1.binary-search', '{'))
  await page.reload()
  await expect(slider(page)).toHaveValue('0')
})

test('表达式横屏展开变量、连续切步和反复缩放保留算式、栈顶和放大键', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 })
  await page.goto('/algorithms/stack/stack-expression')
  await seek(page, 14)
  await page
    .getByText(/查看变量/)
    .first()
    .click()
  await button(page, '下一步').click()
  await button(page, '上一步').click()
  for (const [width, height] of [
    [740, 340],
    [740, 360],
    [568, 320],
    [740, 360],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('.expression .action')).toContainText('13 - 4')
    for (const selector of [
      '.expression .action',
      '.cv-zoom',
      '.expression .top .entry',
      '.values--roomy',
    ]) {
      await expect(page.locator(selector).first()).toBeInViewport({ ratio: 0.98 })
    }
  }
})

test('基数排序安全整数在切换步骤后刷新，保留输入、分栏与当前位', async ({ page, isMobile }) => {
  await page.goto('/algorithms/sort/radix-sort')
  await openData(page)
  await page.getByLabel('输入演示数据').fill('9007199254740991,7,0')
  await button(page, '创建').click()
  await button(page, '暂停').click()
  await seek(page, 3)
  const desc = page.locator('.wb__desc')
  await expect(desc).toContainText('9007199254740991')
  const split = page.getByRole('separator', { name: '调整画布和代码宽度' })
  if (!isMobile) await split.press('End')
  await page.reload()
  await expect(slider(page)).toHaveValue('2')
  await expect(desc).toContainText('9007199254740991')
  if (!isMobile) {
    await expect(split).toHaveAttribute('aria-valuenow', '65')
    const box = await split.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x - 100, box.y + box.height / 2)
    await page.mouse.up()
    const adjusted = await split.getAttribute('aria-valuenow')
    expect(Number(adjusted)).toBeLessThan(65)
    await page.reload()
    await expect(split).toHaveAttribute('aria-valuenow', adjusted)
    await expect(slider(page)).toHaveValue('2')
  }
})
