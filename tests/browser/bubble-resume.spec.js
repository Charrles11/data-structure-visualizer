import { expect, test } from '@playwright/test'
import { openData } from './open-data.js'
import { bubblePositionKey } from '../../src/workbench/bubbleSession.js'

const bubble = '/algorithms/sort/bubble-sort'
const card = (page) => page.locator('[data-lesson="bubble-sort"]')
const button = (page, name) => page.getByRole('button', { name, exact: true })
const frame = (page) => page.getByRole('spinbutton', { name: '跳转到帧' })
const input = (page) => page.getByLabel('输入演示数据')

async function seek(page, n) {
  await frame(page).fill(String(n))
  await frame(page).press('Enter')
  await expect(page.locator('.pl output')).toHaveText(new RegExp('^' + n + ' /'))
}

async function create(page, values) {
  await openData(page)
  await input(page).fill(values)
  await button(page, '创建').click()
  await button(page, '自定义数据').click()
  await seek(page, 1)
}

test('冒泡 · 搜索进入第 14 帧，返回目录并刷新后原帧暂停；更换输入后旧断点失效', async ({
  page,
}) => {
  await page.goto('/')
  await page.locator('#catalog-search').fill('冒泡')
  await card(page).click()
  await seek(page, 14)
  const before = await page.locator('.wb__desc').textContent()
  await page.locator('.wb__back').click()
  await expect(card(page)).toBeVisible()
  await page.reload()
  await card(page).click()
  await expect(page.locator('.pl output')).toHaveText('14 / 24')
  await expect(page.locator('.wb__desc')).toHaveText(before)
  await expect(button(page, '播放')).toBeVisible()

  const values = '4,1,4,2'
  await create(page, values)
  await page.reload()
  await expect(frame(page)).toHaveValue('1')
  await expect(input(page)).toHaveValue(values)
  await expect(button(page, '播放')).toBeVisible()
})

test('冒泡 · 精讲断点不受显式定位和独立标签页影响，清空记录后不复活', async ({ page, context }) => {
  await page.goto(bubble)
  const values = '9,8,7,6,5,4,3,2,1'
  await create(page, values)
  await page.getByLabel('演示模式').selectOption('detail')
  await seek(page, 14)
  await page.goto(bubble + '?step=4')
  await expect(frame(page)).toHaveValue('5')
  await seek(page, 7)
  const other = await context.newPage()
  await other.goto(bubble)
  await expect(frame(other)).toHaveValue('1')
  await other.close()
  await page.goto(bubble)
  await expect(frame(page)).toHaveValue('14')
  await expect(input(page)).toHaveValue(values)
  await expect(page.getByLabel('演示模式')).toHaveValue('detail')
  await page.goto('/practice')
  await button(page, '清空全部').click()
  await button(page, '确认清空').click()
  expect(
    await page.evaluate((key) => globalThis.sessionStorage.getItem(key), bubblePositionKey),
  ).toBeNull()
  await page.goto(bubble)
  await expect(frame(page)).toHaveValue('1')
  await expect(input(page)).not.toHaveValue(values)
  await expect(page.getByLabel('演示模式')).toHaveValue('fast')
})

test('冒泡 · 损坏、越界和过期的断点均回到默认数组首帧', async ({ page }) => {
  await page.goto(bubble)
  const initial = await input(page).inputValue()
  const position = { values: [3, 1, 2], cursor: 2, detailed: false }
  for (const raw of [
    '{',
    JSON.stringify({ reset: null, position: { ...position, cursor: 99 } }),
    JSON.stringify({ reset: null, position: { ...position, values: [1, 2147483648] } }),
    JSON.stringify({ reset: 'old', position }),
  ]) {
    await page.evaluate(
      ([key, value]) => globalThis.sessionStorage.setItem(key, value),
      [bubblePositionKey, raw],
    )
    await page.reload()
    await expect(frame(page)).toHaveValue('1')
    await expect(input(page)).toHaveValue(initial)
  }
})
