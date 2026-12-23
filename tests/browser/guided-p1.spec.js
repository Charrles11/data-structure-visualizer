import { openData } from './open-data.js'
import { test, expect } from '@playwright/test'
const list = '/algorithms/list/linked-list-insert'
const sort = '/algorithms/sort/quick-sort-lomuto'
const bfs = '/algorithms/graph/bfs'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const settings = (page) => page.locator('.pl__settings summary,.player-settings summary').first()
const toggle = (page) => page.getByRole('checkbox', { name: '始终展开详细说明' })
const details = (page) => page.locator('.why:visible').first()
const progress = (page) =>
  page.evaluate(() =>
    Object.entries(localStorage)
      .filter(([k]) => k.startsWith('tuzhan.progress'))
      .sort(),
  )
test('单步展开与全局偏好独立，跨三课与刷新保留，预测不提供展开入口', async ({ page }) => {
  await page.goto(list + '?step=4')
  const old = await progress(page)
  await expect(details(page)).toHaveAttribute('aria-expanded', 'false')
  await details(page).press('Enter')
  await expect(page.locator('.wb__desc')).toContainText('丢掉后半段')
  expect(await progress(page)).toEqual(old)
  await button(page, '下一步').click()
  await expect(details(page)).toHaveAttribute('aria-expanded', 'false')
  await settings(page).click()
  await toggle(page).check()
  await settings(page).click()
  for (const url of [sort + '?step=11', bfs + '?step=4', list + '?step=4']) {
    await page.goto(url)
    await expect(details(page)).toHaveAttribute('aria-expanded', 'true')
  }
  await page.reload()
  await expect(details(page)).toHaveAttribute('aria-expanded', 'true')
  await button(page, '预测链表改线').click()
  await expect(page.locator('.guided-quiz')).toBeVisible()
  await expect(page.locator('.why')).toHaveCount(0)
  await expect(page.locator('.wb__desc')).not.toContainText('丢掉后半段')
  await button(page, '退出练习').click()
  await page.goto(bfs)
  await settings(page).click()
  await toggle(page).uncheck()
  await page.reload()
  await expect(details(page)).toHaveAttribute('aria-expanded', 'false')
})

test('首次学习折叠零值统计，完成后保留续学与下一课', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.catalog__course')).toHaveCount(60)
  const stats = page.locator('#course-stats')
  await expect(stats).toBeHidden()
  await button(page, '学习进度').press('Enter')
  await expect(stats).toBeVisible()
  await expect(stats).toContainText('已看完 0 / 60 门')
  await button(page, '学习进度').click()
  await page.locator('.catalog__course[data-lesson=bfs]').click()
  await expect(page).toHaveURL(/graph\/bfs/)
  await page.getByRole('slider').first().press('End')
  await expect(page.locator('.lesson-summary')).toHaveCount(0)
  await button(page, '上一步').click()
  await button(page, '下一步').click()
  const title = page.locator('.summary-title')
  await expect(title).toHaveAttribute('aria-expanded', 'false')
  await title.click()
  await expect(page.locator('.summary-actions > :first-child')).toContainText('下一课')
  await page.locator('.summary-actions a').first().click()
  await expect(page).toHaveURL(/linked-list-insert/)
  await page.goto('/')
  await expect(stats).toBeVisible()
  await expect(stats).toContainText('引导课 1 / 3')
})

const node = (page, id) => page.locator('[data-node-id="' + id + '"] .cv__box')
const edge = (page, from, to) =>
  page.locator('.cv__link[data-source="' + from + '"][data-target="' + to + '"]')
const heightOf = async (p, id) => Number(await node(p, id).getAttribute('y'))
test('先接后继再归位，重看和中断保持节点与边一致', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(list + '?step=3')
  const original = await heightOf(page, 'n0')
  await expect(node(page, 'n3')).toBeVisible()
  expect(await heightOf(page, 'n3')).toBeGreaterThan(original)
  await button(page, '下一步').click()
  await expect(edge(page, 'n3', 'n2')).toHaveCount(1)
  await expect(edge(page, 'n1', 'n2')).toHaveCount(1)
  await expect(edge(page, 'n1', 'n3')).toHaveCount(0)
  await node(page, 'n3').evaluate((el) => {
    globalThis.samples = []
    new globalThis.MutationObserver(() =>
      globalThis.samples.push(Number(el.getAttribute('y'))),
    ).observe(el, {
      attributes: true,
      attributeFilter: ['y'],
    })
  })
  await button(page, '下一步').click()
  await expect(edge(page, 'n1', 'n3')).toHaveCount(1)
  await expect(edge(page, 'n1', 'n2')).toHaveCount(0)
  await button(page, '重看本步').click()
  await expect
    .poll(() => page.evaluate((y) => globalThis.samples.some((v) => v > y && v < y + 46), original))
    .toBe(true)
  await expect.poll(() => heightOf(page, 'n3')).toBe(original)
  await button(page, '重看本步').click()
  await button(page, '上一步').click()
  expect(await heightOf(page, 'n3')).toBeGreaterThan(original)
  await expect(edge(page, 'n1', 'n2')).toHaveCount(1)
  await expect(page.locator('.lesson-summary')).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button(page, '下一步').click()
  expect(await heightOf(page, 'n3')).toBe(original)
  await expect(page.locator('.wb__canvas .cv__old-link')).toHaveCount(1)
})
test('错序先脱链再自环，重复值、空表、头尾插与越界保留快照', async ({ page }) => {
  await page.goto(list)
  await openData(page)
  const mode = page.getByLabel('插入方式')
  await mode.selectOption('wrong-order')
  const slider = page.getByRole('slider').first()
  await slider.press('End')
  await button(page, '上一步').click()
  await expect(node(page, 'n2')).toHaveClass(/is-detached/)
  await expect(edge(page, 'n3', 'n3')).toHaveCount(0)
  await expect(page.locator('.wb__desc')).toContainText('到不了 40')
  await button(page, '下一步').click()
  await expect(edge(page, 'n3', 'n3')).toHaveCount(1)
  await expect(page.locator('.wb__desc')).toContainText('自环')
  await mode.selectOption('correct')
  const index = page.getByLabel('插入下标（从 0 开始）')
  for (const [values, i, ids] of [
    ['', 0, ['n0']],
    ['7,7', 0, ['n2', 'n0', 'n1']],
    ['7,7', 2, ['n0', 'n1', 'n2']],
  ]) {
    await openData(page)
    await page.getByLabel('初始链表').fill(values)
    await index.fill(String(i))
    await page.getByLabel('新节点值').fill('7')
    await button(page, '创建').click()
    await slider.press('End')
    await expect(page.locator('.wb__canvas [data-node-id]')).toHaveCount(ids.length)
    for (const [k, id] of ids.entries()) {
      await expect(node(page, id)).toBeVisible()
      if (k) await expect(edge(page, ids[k - 1], id)).toHaveCount(1)
    }
  }
  await index.fill('3')
  await button(page, '创建').click()
  await expect(page.locator('#linked-error-index')).toBeVisible()
  await expect(edge(page, 'n1', 'n2')).toHaveCount(1)
})
