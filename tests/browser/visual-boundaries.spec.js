import { test, expect } from '@playwright/test'
import { openData } from './open-data.js'
const bubble = '/algorithms/sort/bubble-sort'
const list = '/algorithms/list/linked-list-insert'
const bfs = '/algorithms/graph/bfs'
const btn = (p, name) => p.getByRole('button', { name, exact: true })
const bar = (p) => p.getByRole('slider').first()
const replay = (p) => p.locator('button.context-replay')
async function open(p, url, i) {
  await p.goto(url)
  await bar(p).evaluate((el, i) => {
    el.value = String(i)
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, i)
  await expect(bar(p)).toHaveValue(String(i))
}
async function shot(page, info, id) {
  if (process.env.VISUAL_OUT)
    await page.screenshot({
      path: process.env.VISUAL_OUT + '/' + info.project.name + '-' + id + '.png',
    })
}
for (const [id, url, index, selector] of [
  ['54', bubble, 5, '[data-array-index="2"]'],
  ['03', list, 4, '[data-node-id="n3"]'],
  ['35', bfs, 4, '[data-graph-node="B"]'],
]) {
  test(id + ' 选中后连续五轮调整布局，保留对象和正式帧', async ({ page, isMobile }, info) => {
    await open(page, url, index)
    const target = page.locator(selector)
    if (isMobile) await target.tap()
    else await target.click()
    const check = async () => {
      await expect(target).toHaveAttribute('aria-pressed', 'true')
      await expect(bar(page)).toHaveValue(String(index))
      if (url === list)
        await expect(page.locator('[data-source="n3"][data-target="n2"]')).toHaveCount(1)
      if (url === bfs) await expect(page.locator('[data-queue-node]')).toHaveText(['B'])
    }
    await check()
    const width = () => target.evaluate((n) => n.ownerSVGElement.getBoundingClientRect().width)
    const initial = await width()
    for (let i = 0; i < 5; i++) {
      if (isMobile) {
        await btn(page, '放大图形').tap()
        await expect.poll(width).toBeGreaterThan(initial * 1.4)
        await check()
        if (!i) await shot(page, info, id + '-zoom')
        await btn(page, '还原图形').tap()
      } else {
        const side = page.locator('#workbench-sidebar-toggle')
        const sidebar = page.locator('.side')
        const open = url !== bubble
        await expect(sidebar).toBeVisible({ visible: open })
        await side.click()
        await expect(sidebar).toBeVisible({ visible: !open })
        await side.click()
        await expect(sidebar).toBeVisible({ visible: open })
        if (url !== bfs) {
          const split = page.locator('.wb-split')
          await split.press('Home')
          await expect(split).toHaveAttribute('aria-valuenow', '35')
          await split.press('End')
          await expect(split).toHaveAttribute('aria-valuenow', '65')
          await split.press('Enter')
          await btn(page, '扩大画布').click()
          await expect(page.locator('.wb__code')).toBeHidden()
          await check()
          if (!i) await shot(page, info, id + '-zoom')
          await btn(page, '还原布局').click()
        }
      }
      await expect.poll(width).toBeCloseTo(initial, 0)
      await check()
    }
    await shot(page, info, id + '-restore')
  })
  test(id + ' 快速取消、反向单步和切换减动偏好后没有旧帧', async ({ page }) => {
    await open(page, url, index)
    const snapshot = () =>
      page
        .locator(
          '.cv__barnum, .cv__link[data-source], [data-queue-node], [data-graph-node] .node-body',
        )
        .evaluateAll((ns) =>
          ns.map((n) => [
            n.textContent,
            n.dataset.source,
            n.dataset.target,
            n.getAttribute('class'),
          ]),
        )
    const before = await snapshot()
    expect(before.length).toBeGreaterThan(0)
    for (let i = 0; i < 3; i++) {
      await replay(page).click()
      await btn(page, '停止回放').click()
    }
    await replay(page).click()
    await btn(page, '上一步').click()
    await expect(bar(page)).toHaveValue(String(index - 1))
    await btn(page, '下一步').click()
    await replay(page).click()
    await expect(replay(page)).toContainText('上一步')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(btn(page, '回看前后步骤')).toBeVisible()
    await replay(page).click()
    await page.waitForTimeout(1700)
    await expect(replay(page)).toContainText('上一步')
    await expect(page.locator('[data-travelling], .queue-flight')).toHaveCount(0)
    await replay(page).click()
    await expect(replay(page)).toContainText('当前步')
    await expect.poll(snapshot).toEqual(before)
    await bar(page).press('Home')
    await expect(btn(page, '回看前后步骤')).toBeVisible()
    await expect(bar(page)).toHaveValue('0')
    await page.reload()
    await expect(bar(page)).toHaveValue('0')
  })
}
for (const [url, name] of [
  [list, '预测链表改线'],
  [bfs, '出队预测'],
  ['/algorithms/sort/quick-sort-lomuto', '首轮归位预测'],
]) {
  test(name + ' 中断回看，锁住答案帧，退出恢复原步', async ({ page }, info) => {
    await open(page, url, 2)
    await replay(page).click()
    await btn(page, name).click()
    const quiz = page.locator('.guided-quiz')
    await expect(quiz).toBeVisible()
    await expect(replay(page)).toHaveCount(0)
    await expect(btn(page, '下一步')).toBeDisabled()
    const locked = await bar(page).inputValue()
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(1200)
    await expect(bar(page)).toHaveValue(locked)
    await shot(page, info, name)
    await btn(quiz, '退出练习').click()
    await expect(btn(page, '回看前后步骤')).toBeVisible()
    await expect(bar(page)).toHaveValue('2')
  })
}
test('54 回看中改数据并暂停，切课返回仍为新数组', async ({ page }) => {
  await open(page, bubble, 5)
  await replay(page).click()
  await openData(page)
  await page.getByLabel('输入演示数据').fill('8,9,3')
  await btn(page, '创建').click()
  await btn(page, '暂停').click()
  await page.waitForTimeout(1700)
  const bars = page.locator('.cv__barnum')
  await expect(bars).toHaveText(['8', '9', '3'])
  await replay(page).click()
  // 普通课程只在站内路由间保留输入。通过目录切课，避免整页导航清空会话。
  await page.getByRole('link', { name: '图栈', exact: true }).click()
  await page.locator('[data-lesson="linked-list-insert"]').click()
  await expect(page).toHaveURL(/linked-list-insert/)
  await expect(bar(page)).toHaveValue('0')
  await page.waitForTimeout(1200)
  await expect(page.locator('[data-travelling], .queue-flight')).toHaveCount(0)
  await page.goBack()
  await page.goBack()
  await expect(page).toHaveURL(/bubble-sort/)
  await expect(bars).toHaveText(['8', '9', '3'])
  await expect(btn(page, '回看前后步骤')).toBeVisible()
})
test('03 减动首末帧停在边界，回看时关闭页面不写入临时位置', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(list)
  for (const [key, phases] of [
    ['Home', ['当前步', '下一步']],
    ['End', ['上一步', '当前步']],
  ]) {
    await bar(page).press(key)
    const cursor = await bar(page).inputValue()
    for (const phase of phases) {
      await replay(page).click()
      await expect(replay(page)).toContainText(phase)
      await expect(bar(page)).toHaveValue(cursor)
    }
    await replay(page).click()
    await expect(btn(page, '回看前后步骤')).toBeVisible()
  }
  await bar(page).press('ArrowLeft')
  await expect(bar(page)).toHaveValue('4')
  await replay(page).click()
  const arrow = '[data-source="n3"][data-target="n2"]'
  await expect(page.locator(arrow)).toHaveCount(0)
  await page.close()
  const next = await context.newPage()
  await next.goto(list)
  await expect(bar(next)).toHaveValue('4')
  await expect(next.locator(arrow)).toHaveCount(1)
})
