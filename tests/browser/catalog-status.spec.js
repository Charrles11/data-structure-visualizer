import { test, expect } from '@playwright/test'

const cards = (page) => page.locator('.catalog__course')
const filter = (page) => page.getByLabel('学习状态')
const button = (page, name) => page.getByRole('button', { name, exact: true })
const touch = (el, mobile) => (mobile ? el.tap() : el.click())

test('目录优先显示三门引导课，示例不计进度，基础演示支持筛选与清空', async ({ page, isMobile }) => {
  await page.goto('/')
  await expect(cards(page)).toHaveCount(60)
  const slugs = await cards(page).evaluateAll((links) => links.map((link) => link.dataset.lesson))
  expect(new Set(slugs).size).toBe(60)
  expect(slugs.slice(0, 3)).toEqual(['bfs', 'linked-list-insert', 'quick-sort-lomuto'])
  for (let i = 0; i < 3; i++) await expect(cards(page).nth(i)).toContainText('逐步讲解 · 可预测')
  await expect(page.locator('.catalog__state[data-state=new]')).toHaveCount(60)
  const basic = page.locator('[data-lesson="link-head-node"]')
  await touch(basic, isMobile)
  await touch(button(page, '下一步'), isMobile)
  await page.goBack()
  await expect(basic).toContainText('学习中')
  await filter(page).click()
  await page.getByRole('option', { name: '学习中' }).click()
  await expect(cards(page)).toHaveCount(1)
  await expect(page).toHaveURL(/status=active/)
  await page.reload()
  await expect(basic).toContainText('学习中')
  await page.goto('/practice')
  await button(page, '清空全部').click()
  await button(page, '确认清空').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('/')
  await expect(basic).toContainText('未开始')
})

test('目录按原题去重，跨标签同步，直接重做答对后移除提醒', async ({ page, context, isMobile }) => {
  await page.goto('/')
  const other = await context.newPage()
  const submit = async (tab, choice) => {
    await tab.getByRole('radio', { name: choice, exact: true }).check()
    await touch(button(tab, '提交答案'), isMobile)
    await expect(tab.locator('.guided-quiz h3')).toBeVisible()
  }
  for (let i = 0; i < 2; i++) {
    await other.goto('/practice')
    await other.getByRole('link', { name: /BFS 出队预测/ }).click()
    await submit(other, 'C')
  }
  const retry = page.locator('.catalog__retry')
  await expect(retry).toContainText('待复习 1 题')
  await page.goto('/?cat=sort&q=快排')
  await touch(button(page, '待复习 1 题'), isMobile)
  await expect(page).toHaveURL(/\/\?status=retry$/)
  await expect(page.getByLabel('搜索算法')).toHaveValue('')
  if (isMobile) await button(page, '展开分类，当前全部').tap()
  await expect(button(page, '全部')).toHaveAttribute('aria-pressed', 'true')
  if (isMobile) await button(page, '收起分类，当前全部').tap()
  await expect(cards(page)).toHaveCount(1)
  await expect(cards(page)).toContainText('BFS')
  await expect(cards(page)).toContainText('已练习')
  expect(await page.locator('html').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await touch(retry, isMobile)
  await expect(page.locator('.back-link')).toHaveText('返回目录')
  await page.reload()
  await submit(page, 'B')
  await touch(button(page, '关闭结果'), isMobile)
  await expect(page).toHaveURL(/\/\?status=retry$/)
  await expect(page.getByText('暂无待复习的错题')).toBeVisible()
  await expect(filter(page)).toBeFocused()
  await expect(filter(page)).toBeInViewport()
  await filter(page).click()
  await page.getByRole('option', { name: '全部状态' }).click()
  await expect(cards(page).first()).toContainText('已练习')
  await expect(retry).toHaveCount(0)
  await filter(page).click()
  await page.getByRole('option', { name: '已练习' }).click()
  await expect(cards(page)).toHaveCount(1)
})

test('三门引导课跨标签同步，跳到末帧不算完成，真实完成后回退不撤销', async ({
  page,
  context,
  isMobile,
}) => {
  await page.goto('/')
  const other = await context.newPage()
  const banner = page.locator('.catalog__continue')
  for (const path of ['graph/bfs', 'list/linked-list-insert', 'sort/quick-sort-lomuto']) {
    const slug = path.split('/')[1]
    const card = page.locator('[data-lesson="' + slug + '"]')
    await other.goto('/algorithms/' + path)
    await touch(button(other, '下一步'), isMobile)
    await expect(card).toContainText('学习中')
    await expect(banner).toHaveAttribute('href', '/algorithms/' + path)
    await expect(banner).toContainText('继续学习')
    await other.getByRole('slider').first().press('End')
    await expect(card).toContainText(/第 (\d+) \/ \1 (帧|步)/)
    await expect(card).toContainText('学习中')
    await touch(button(other, '上一步'), isMobile)
    await touch(button(other, '下一步'), isMobile)
    await expect(card).toContainText('已看完')
    await expect(banner).toContainText('回看')
    await touch(button(other, '上一步'), isMobile)
    await expect(banner).toContainText('继续学习')
    await expect(card).toContainText('已看完')
  }
  await other.goto('/practice')
  await button(other, '清空全部').click()
  await button(other, '确认清空').click()
  await expect(page.locator('[data-state=done]')).toHaveCount(0)
  await expect(page.locator('[data-state=active]')).toHaveCount(3)
})

test('从未开始筛选返回时聚焦相邻课程，保留分类和状态', async ({ page, isMobile }) => {
  await page.goto('/?cat=list&status=new')
  const first = cards(page).first()
  const nextSlug = await cards(page).nth(1).getAttribute('data-lesson')
  await touch(first, isMobile)
  await touch(button(page, '下一步'), isMobile)
  await page.goBack()
  await expect(filter(page)).toHaveText('未开始')
  // 分类收起也要能看见当前值，检查选中项时不打断原有课程焦点。
  if (isMobile) await expect(button(page, '展开分类，当前线性表')).toBeVisible()
  await expect(
    page.locator('#category-options').getByText('线性表', { exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(first).toHaveAttribute('data-lesson', nextSlug)
  await expect(first).toBeFocused()
  await expect(first).toBeInViewport()
})

for (const [title, wrong, right, slug, cat] of [
  ['无头单链表 · 错序改线', 'NULL', '节点 30（自身）', 'linked-list-insert', 'list'],
  ['Lomuto 快排 · 基准归位', '3', '2', 'quick-sort-lomuto', 'sort'],
]) {
  test(title + ' 从目录回练，退出和答对都返回筛选结果', async ({ page, isMobile }) => {
    const submit = async (choice) => {
      await page.getByRole('radio', { name: choice, exact: true }).check()
      await touch(button(page, '提交答案'), isMobile)
      await expect(page.locator('.guided-quiz h3')).toBeVisible()
    }
    await page.goto('/practice')
    await page.getByRole('link', { name: new RegExp(title) }).click()
    await submit(wrong)
    const path = '/?q=' + slug + '&cat=' + cat + '&status=practiced'
    await page.goto(path)
    const retry = page.locator('.catalog__retry')
    await touch(retry, isMobile)
    await expect(page.locator('.wb__back')).toHaveText('返回目录')
    await touch(button(page, '退出练习'), isMobile)
    await expect(page).toHaveURL(path)
    await expect(retry).toBeFocused()
    await touch(retry, isMobile)
    await page.reload()
    await submit(right)
    await touch(button(page, '关闭结果'), isMobile)
    await expect(page).toHaveURL(path)
    await expect(retry).toHaveCount(0)
    await expect(cards(page)).toBeFocused()
    await expect(cards(page)).toBeInViewport()
    await expect(filter(page)).toHaveText('已练习')
  })
}
