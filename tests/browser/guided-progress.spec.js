import { openData } from './open-data.js'
import { test, expect } from '@playwright/test'
const list = '/algorithms/list/linked-list-insert'
const sort = '/algorithms/sort/quick-sort-lomuto'
const bfs = '/algorithms/graph/bfs'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const step = (page) => page.getByRole('group', { name: '播放控制' }).locator('output')
const next = (page) => button(page, '下一步').click()
const banner = (page) => page.locator('.catalog__continue')

test('三课各自续学，首页指向最近操作，已完成可回看', async ({ page }) => {
  await page.goto(bfs)
  await next(page)
  await page.goto('/')
  await expect(banner(page)).toContainText('继续学习 BFS')
  const entry = page.locator('[data-lesson="linked-list-insert"]')
  await entry.click()
  await openData(page)
  await page.getByLabel('初始链表').fill('7,7,9')
  await page.getByLabel('插入下标（从 0 开始）').fill('1')
  await page.getByLabel('新节点值').fill('-3')
  await button(page, '创建').click()
  await next(page)
  await openData(page)
  await page.getByLabel('初始链表').fill('8')
  await page.goBack()
  await expect(banner(page)).toContainText('继续学习 无头单链表插入')
  await banner(page).click()
  await expect(step(page)).toHaveText('2 / 5')
  await expect(page.getByLabel('初始链表')).toHaveValue('7, 7, 9')
  await expect(page.getByLabel('新节点值')).toHaveValue('-3')
  await openData(page)
  await page.getByLabel('插入方式').selectOption('wrong-order')
  for (let i = 0; i < 4; i++) await next(page)
  await page.reload()
  await expect(step(page)).toHaveText('5 / 6')
  await expect(page.getByLabel('插入方式')).toHaveValue('wrong-order')
  await page.goto(sort)
  await openData(page)
  const data = page.getByLabel('输入演示数据')
  await data.fill('4,2,2,-1,2')
  await button(page, '创建').click()
  await button(page, '暂停').click()
  await next(page)
  const position = await step(page).innerText()
  await page.goto('/')
  await expect(banner(page)).toContainText('继续学习 Lomuto 快排')
  await expect(entry).toContainText('5 / 6')
  await banner(page).click()
  await expect(data).toHaveValue('4,2,2,-1,2')
  await expect(step(page)).toHaveText(position)
  await button(page, '首轮归位预测').click()
  await button(page, '退出练习').click()
  await page.reload()
  await expect(step(page)).toHaveText(position)
  await page.getByRole('group', { name: '播放控制' }).getByRole('slider').press('End')
  await page.goto('/')
  await expect(banner(page)).toContainText('继续学习 Lomuto 快排')
  await banner(page).click()
  await button(page, '上一步').click()
  await next(page)
  await page.goto('/')
  await expect(banner(page)).toContainText('回看 Lomuto 快排')
  await entry.click()
  await expect(step(page)).toHaveText('5 / 6')
  await openData(page)
  await page.getByLabel('插入方式').selectOption('correct')
  await expect(page.getByLabel('新节点值')).toHaveValue('-3')
  await page.goto(bfs)
  await expect(page.locator('output[for="step-cursor"]')).toHaveText(/^1 \/ /)
})

test('三道错题显示课名、输入和正误对照，回看不改续学', async ({ page }) => {
  for (const path of [list, sort, bfs]) {
    await page.goto(path)
    await next(page)
  }
  const snapshot = () =>
    page.evaluate(() =>
      Object.entries(localStorage)
        .filter(([k]) => k.startsWith('tuzhan.progress.'))
        .sort(),
    )
  const saved = await snapshot()
  expect(saved).toHaveLength(3)
  for (const [name, title, choice, answer] of [
    ['BFS 出队预测', '出队预测', 'C', 'B'],
    ['无头单链表 · 错序改线', '无头单链表', 'NULL', '节点 30（自身）'],
    ['Lomuto 快排 · 基准归位', 'Lomuto', '3', '2'],
  ]) {
    await page.goto('/practice')
    await page.getByRole('link', { name: new RegExp(name) }).click()
    const quiz = page.locator('.guided-quiz')
    await quiz.getByRole('radio', { name: choice, exact: true }).check()
    await button(page, '提交答案').click()
    await button(page, '关闭结果').click()
    const card = page.locator('.pv__retries li').filter({ hasText: title })
    await expect(card.locator('strong')).toContainText(title)
    if (choice === 'C') await expect(card.locator('strong')).toContainText('BFS')
    await expect(card.locator('small').first()).not.toBeEmpty()
    await expect(card.locator('b')).toHaveText([choice, answer])
    await card.getByRole('link', { name: '看当时的步骤' }).click()
    await button(page, '上一步').click()
    await page.reload()
    await expect(button(page, '下一步')).toBeVisible()
    expect(await snapshot()).toEqual(saved)
  }
})

test('无效进度回退到默认轨迹，显式步骤优先且不覆盖续学', async ({ page }) => {
  await page.goto(list)
  await next(page)
  await page.goto(list + '?step=3')
  await expect(step(page)).toHaveText('4 / 6')
  await next(page)
  await page.goto(list)
  await expect(step(page)).toHaveText('2 / 6')
  await page.evaluate(() => {
    localStorage.setItem('tuzhan.progress.v1.linked-list-insert', '{')
    localStorage.setItem(
      'tuzhan.progress.v1.quick-sort-lomuto',
      JSON.stringify({
        cursor: 123456,
        input: { values: [1, 2] },
        updatedAt: new Date().toISOString(),
      }),
    )
  })
  await page.reload()
  await expect(step(page)).toHaveText('1 / 6')
  await page.goto(sort)
  await expect(step(page)).toHaveText(/^1 \/ /)
})

test('BFS 设置在小屏可触达，切换横竖屏不丢步骤', async ({ page, isMobile }) => {
  await page.goto(bfs)
  await next(page)
  const settings = page.locator('.player-settings summary')
  for (const width of isMobile ? [320, 360, 390, 640] : [1366]) {
    await page.setViewportSize({ width, height: width === 640 ? 360 : isMobile ? 640 : 768 })
    await expect(settings).toHaveAccessibleName('设置')
    if (isMobile) {
      await expect(settings.locator('svg')).toBeVisible()
      const box = await settings.boundingBox()
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      await settings.tap()
    } else await settings.press('Enter')
    await expect(page.getByLabel('播放速度')).toBeVisible()
    await settings.click()
    await expect(page.locator('output[for="step-cursor"]')).toHaveText(/^1 \/ /)
  }
})

test('空链表与零值能恢复，未应用的错误输入不会覆盖存档', async ({ page }) => {
  await page.goto(list)
  await openData(page)
  const values = page.getByLabel('初始链表')
  const index = page.getByLabel('插入下标（从 0 开始）')
  const value = page.getByLabel('新节点值')
  await values.fill('')
  await index.fill('0')
  await value.fill('0')
  await button(page, '创建').click()
  await next(page)
  const position = await step(page).innerText()
  await index.fill('1')
  await button(page, '创建').click()
  await expect(index).toHaveAttribute('aria-invalid', 'true')
  await page.reload()
  await expect(values).toHaveValue('')
  await expect(index).toHaveValue('0')
  await expect(value).toHaveValue('0')
  await expect(step(page)).toHaveText(position)
})

test('快排课内预测只在继续演示后保存答案帧', async ({ page }) => {
  await page.goto(sort)
  await next(page)
  const saved = () =>
    page.evaluate(() => localStorage.getItem('tuzhan.progress.v1.quick-sort-lomuto'))
  const original = await saved()
  expect(original).toBeTruthy()
  await button(page, '首轮归位预测').click()
  await page.locator('.guided-quiz').getByRole('radio', { name: '3', exact: true }).check()
  await button(page, '提交答案').click()
  await button(page, '重看答案动画').click()
  const revealed = await step(page).innerText()
  expect(await saved()).toBe(original)
  await button(page, '继续演示').click()
  await expect(page.locator('.guided-quiz')).toHaveCount(0)
  expect(await saved()).not.toBe(original)
  await page.reload()
  await expect(step(page)).toHaveText(revealed)
})

test('无版本旧档正常续学，未知版本及临时链接不覆盖正式进度', async ({ page }) => {
  const keys = [
    'tuzhan.progress.v1',
    'tuzhan.progress.v1.linked-list-insert',
    'tuzhan.progress.v1.quick-sort-lomuto',
  ]
  for (const path of [bfs, list, sort]) {
    await page.goto(path)
    await next(page)
  }
  await page.evaluate((keys) => {
    for (const key of keys) {
      const item = JSON.parse(localStorage.getItem(key))
      delete item.version
      localStorage.setItem(key, JSON.stringify(item))
    }
  }, keys)
  for (const path of [bfs, list, sort]) {
    await page.goto(path)
    await expect(page.locator(path === bfs ? '#step-cursor' : '.pl .slider input')).toHaveValue('1')
  }
  const saved = () => page.evaluate((keys) => keys.map((k) => localStorage.getItem(k)), keys)
  const original = await saved()
  for (const suffix of ['?step', '?input=invalid', '?step=2']) {
    await page.goto(sort + suffix)
    await next(page)
    expect(await saved()).toEqual(original)
  }
  await page.evaluate((key) => {
    const item = JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key, JSON.stringify({ ...item, version: 99 }))
  }, keys[1])
  await page.goto(list)
  await expect(page.locator('.pl .slider input')).toHaveValue('0')
  await page.goto(sort)
  await expect(page.locator('.pl .slider input')).toHaveValue('1')
  expect((await saved())[2]).toEqual(original[2])
})
