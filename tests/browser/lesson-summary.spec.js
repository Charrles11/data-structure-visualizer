import { openData } from './open-data.js'
import { test, expect } from '@playwright/test'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const summary = (page) => page.locator('.lesson-summary')
const courses = ['graph/bfs', 'list/linked-list-insert', 'sort/quick-sort-lomuto']
async function finish(page) {
  await page.getByRole('slider').first().press('End')
  await expect(summary(page)).toHaveCount(0)
  await button(page, '上一步').click()
  await button(page, '下一步').click()
  await expect(summary(page)).toHaveCount(1)
}
async function open(page) {
  const trigger = summary(page).locator('.summary-title')
  if ((await trigger.getAttribute('aria-expanded')) === 'false') await trigger.click()
  await expect(summary(page).locator('strong')).toBeVisible()
}
test('三课自然完成后按顺序推荐，进度按课程去重，刷新和拖动不误记', async ({ page }) => {
  await page.goto('/')
  const overview = page.locator('.overview')
  await expect(overview).toContainText('已看完 0 / 60 门')
  await expect(overview).toContainText('已练习 0 门')
  await page.locator('.catalog__course[data-lesson=bfs]').click()
  for (const [i, path] of courses.entries()) {
    await expect(page).toHaveURL('/algorithms/' + path)
    await finish(page)
    await open(page)
    await expect(summary(page)).toContainText(
      ['处理 4 个节点，最远距离 2 条边', '新节点 30 插入下标 2', '比较 6 次，交换 4 次'][i],
    )
    if (i < 2)
      await summary(page)
        .getByText(/下一课/)
        .click()
  }
  await expect(summary(page)).toContainText('引导课已看完')
  await page.reload()
  await expect(button(page, '重播')).toBeVisible()
  await expect(summary(page)).toHaveCount(0)
  await finish(page)
  await page.goto('/')
  await expect(overview).toContainText('已看完 3 / 60 门')
  await expect(overview).toContainText('引导课 3 / 3')
  await expect(overview.locator('progress')).toHaveAttribute('value', '3')
  await page.goto('/practice')
  await button(page, '清空全部').click()
  await button(page, '确认清空').click()
  await page.goto('/')
  await expect(overview).toContainText('引导课 0 / 3')
})
test('先看链表时跳过已看完的课，错序和自定义头插的总结互不混用', async ({ page }) => {
  await page.goto('/algorithms/' + courses[1])
  await openData(page)
  const mode = page.getByLabel('插入方式')
  await mode.selectOption('wrong-order')
  await finish(page)
  await open(page)
  await expect(summary(page)).toContainText('自环')
  await mode.selectOption('correct')
  await expect(summary(page)).toHaveCount(0)
  await openData(page)
  await page.getByLabel('初始链表').fill('7, 7, 9')
  await page.getByLabel('新节点值').fill('11')
  await page.getByLabel('插入下标（从 0 开始）').fill('0')
  await button(page, '创建').click()
  await finish(page)
  await open(page)
  await expect(summary(page)).toContainText('新节点 11 插入下标 0')
  await expect(summary(page)).toContainText('head')
  await button(page, '练习本次输入').click()
  await expect(page.locator('.guided-quiz')).toBeVisible()
  await expect(summary(page)).toHaveCount(0)
  await page.goto('/algorithms/' + courses[0])
  await finish(page)
  await open(page)
  await expect(summary(page).getByText(/下一课/)).toHaveAttribute(
    'href',
    '/algorithms/' + courses[2],
  )
  await page.goto('/')
  await expect(page.locator('.overview a')).toHaveAttribute('href', '/algorithms/' + courses[2])
})
test('非连通图只统计可达节点，负数快排总结按实际结果生成', async ({ page }) => {
  await page.goto('/algorithms/' + courses[0])
  await page.getByLabel('示例图').selectOption('disconnected')
  await finish(page)
  await open(page)
  await expect(summary(page)).toContainText('个节点不可达')
  await page.goto('/algorithms/' + courses[2])
  await openData(page)
  await page.getByLabel('输入演示数据').fill('4, 2, 2, -1, 2')
  await button(page, '创建').click()
  await button(page, '暂停').click()
  await finish(page)
  await open(page)
  await expect(summary(page)).toContainText('[-1, 2, 2, 2, 4]')
})
test('窄屏和横屏的图形标注、缩放、总结与推荐可操作', async ({ page, isMobile }) => {
  if (!isMobile) await page.setViewportSize({ width: 568, height: 320 })
  else await page.setViewportSize({ width: 320, height: 568 })
  for (const [i, path] of courses.entries()) {
    await page.goto('/algorithms/' + path)
    await button(page, '下一步').click()
    const labels = page.locator(
      ['.graph-surface .cv__val', '.wb__canvas .cv__val', '.wb__canvas .cv__barnum'][i],
    )
    const size = () =>
      labels
        .first()
        .evaluate(
          (el) => parseFloat(globalThis.getComputedStyle(el).fontSize) * el.getScreenCTM().a,
        )
    await expect.poll(size).toBeGreaterThan(10)
    const before = await size()
    await button(page, '放大图形').click()
    await expect.poll(size).toBeGreaterThan(before * 1.5)
    await button(page, '还原图形').click()
    await expect.poll(size).toBeCloseTo(before)
    await finish(page)
    await expect(summary(page).locator('.summary-title')).toBeInViewport({ ratio: 0.95 })
    await open(page)
    const action = summary(page).locator('a').last()
    await expect(action).toBeInViewport({ ratio: 0.95 })
    const initial = page.viewportSize()
    for (const size of [{ width: initial.height, height: initial.width }, initial]) {
      await page.setViewportSize(size)
      await expect(summary(page).locator('.summary-title')).toBeInViewport({ ratio: 0.95 })
      await expect(action).toBeInViewport({ ratio: 0.95 })
    }
    await button(page, '上一步').click()
    await expect(summary(page)).toHaveCount(0)
    await expect(page.locator(i === 0 ? '.graph-surface' : '.wb__canvas')).toBeInViewport({
      ratio: 0.98,
    })
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth,
      ),
    ).toBe(true)
  }
})
test('总结能回到本课错题，练习和演示分别统计', async ({ page }) => {
  await page.goto('/practice')
  await page.getByRole('link', { name: /BFS 出队预测/ }).click()
  await page.getByRole('radio', { name: 'C', exact: true }).check()
  await button(page, '提交答案').click()
  await expect(page.locator('.guided-quiz h3')).toBeVisible()
  await page.goto('/')
  await expect(page.locator('.overview')).toContainText('已练习 1 门')
  await expect(page.locator('.overview')).toContainText('已看完 0 / 60 门')
  await page.goto('/algorithms/graph/bfs')
  await finish(page)
  await open(page)
  await summary(page).getByText('重做本课错题').click()
  await expect(page.locator('.guided-quiz')).toBeVisible()
  await expect(summary(page)).toHaveCount(0)
})

test('树、矩阵和堆排序放大后定位当前数据，旋转屏幕可还原', async ({ page }) => {
  for (const [path, sel] of [
    ['tree/tree-bst', '.cv__node.is-on'],
    ['array/matrix-symmetric', '.cv__cell.is-on'],
    ['sort/heap-sort', '.cv__barnum.is-on'],
  ]) {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('/algorithms/' + path)
    await button(page, '下一步').click()
    await button(page, '放大图形').click()
    await expect(page.locator('.wb__canvas ' + sel).first()).toBeInViewport()
    await page.setViewportSize({ width: 568, height: 320 })
    await button(page, '还原图形').click()
    await expect(button(page, '放大图形')).toBeVisible()
    expect(await page.locator('.wb__pane').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    )
  }
})

test('确认清空后立即离页，关闭事件前已清除完成记录', async ({ page }) => {
  await page.goto('/algorithms/' + courses[1])
  await finish(page)
  await page.goto('/practice')
  await button(page, '清空全部').click()
  // 在同一任务内读取离页时的状态，避免自动等待掩盖 close 事件的时序问题。
  const remaining = await button(page, '确认清空').evaluate((confirm) => {
    const count = () =>
      Object.keys(localStorage).filter((key) => key.startsWith('tuzhan.practice.lesson.v1:')).length
    const before = count()
    confirm.click()
    return [before, count()]
  })
  await page.goto('/')
  expect(remaining).toEqual([1, 0])
  await expect(page.locator('.overview')).toContainText('引导课 0 / 3')
})

test('取消与 Esc 保留记录，确认后刷新及另一标签页同步归零', async ({ page, context }) => {
  await page.goto('/algorithms/' + courses[1])
  await finish(page)
  const home = await context.newPage()
  await home.goto('/')
  const overview = home.locator('.overview')
  await expect(overview).toContainText('引导课 1 / 3')
  await page.goto('/practice')
  const clear = button(page, '清空全部')
  for (const cancel of ['取消', 'Escape']) {
    await clear.click()
    if (cancel === '取消') await button(page, cancel).click()
    else await page.keyboard.press(cancel)
    await expect(clear).toBeFocused()
    await expect(clear).toBeEnabled()
    await expect(overview).toContainText('引导课 1 / 3')
  }
  await clear.click()
  await button(page, '确认清空').click()
  await expect(clear).toBeDisabled()
  await expect(page.getByRole('heading', { name: '全部记录' })).toBeFocused()
  await expect(overview).toContainText('引导课 0 / 3')
  await home.reload()
  await expect(overview).toContainText('引导课 0 / 3')
})
