import { expect, test } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const search = (page) => page.getByRole('searchbox', { name: '搜索算法' })
const courses = (page) => page.locator('.catalog__course')

test('分类索引的 60 个入口互不重复，搜索后按命中项排列，简介完整', async ({ page, isMobile }) => {
  await page.goto('/')
  await expect(courses(page)).toHaveCount(60)
  await expect(page.locator('.catalog__group')).toHaveCount(9)
  await expect(page.locator('.catalog__group--guided .catalog__course')).toHaveCount(3)
  const visibleFirst = await courses(page).evaluateAll(
    (links) =>
      links.filter((link) => {
        const r = link.getBoundingClientRect()
        return (
          r.bottom <= globalThis.innerHeight &&
          link.contains(link.ownerDocument.elementFromPoint(r.left + r.width / 2, r.bottom - 2))
        )
      }).length,
  )
  expect(visibleFirst).toBeGreaterThanOrEqual(isMobile ? 3 : 10)
  await expect(page.getByRole('heading', { name: '线性表', exact: true })).toHaveCount(1)
  await search(page).fill('快排')
  await expect(courses(page)).toHaveCount(2)
  await expect(page.locator('.catalog__group--guided')).toHaveCount(0)
  await expect(page.locator('.catalog__count [role=status]')).toHaveText('找到 2 门')
  await search(page).fill('不存在的算法')
  await expect(page.getByRole('heading', { name: '没有找到匹配的算法' })).toBeVisible()
  await button(page, '清空筛选').click()
  await expect(search(page)).toBeFocused()
  await expect(courses(page)).toHaveCount(60)
})

test('短横屏与最窄竖屏的分类、长名称与状态菜单均可用', async ({ page, isMobile }) => {
  for (const [width, height] of isMobile
    ? [
        [320, 568],
        [360, 640],
        [844, 390],
      ]
    : [
        [1024, 768],
        [1280, 720],
      ]) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(courses(page)).toHaveCount(60)
    await expect(courses(page).first()).toBeInViewport({ ratio: 0.99 })
    await expect
      .poll(() => page.evaluate(() => globalThis.document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width)
    const clipped = await page
      .locator('.catalog__description,.catalog__course-title')
      .evaluateAll((nodes) =>
        nodes
          .filter(
            (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
          )
          .map((el) => el.textContent),
      )
    expect(clipped).toEqual([])
    if (isMobile) {
      expect(
        await search(page).evaluate((el) =>
          Number.parseFloat(globalThis.getComputedStyle(el).fontSize),
        ),
      ).toBeGreaterThanOrEqual(16)
      await button(page, '展开分类，当前全部').tap()
      await button(page, '图结构').tap()
      await expect(page.locator('#category-options')).toBeHidden()
      await expect(button(page, '展开分类，当前图结构')).toBeFocused()
    }
    await page.getByLabel('学习状态').click()
    const menu = page.getByRole('listbox')
    await expect(menu).toBeInViewport({ ratio: 0.99 })
    await page.getByLabel('学习状态').press('End')
    await page.getByLabel('学习状态').press('Enter')
    await expect(page.getByLabel('学习状态')).toHaveText('待复习')
    await expect(menu).toBeHidden()
  }
})

test('学习进度按需展开，键盘退出和外部点击不改变目录条件', async ({ page }) => {
  await page.goto('/?q=冒泡')
  const stats = button(page, '学习进度')
  await stats.click()
  await expect(page.locator('#course-stats')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#course-stats')).toBeHidden()
  await expect(stats).toBeFocused()
  await stats.click()
  await search(page).click()
  await expect(page.locator('#course-stats')).toBeHidden()
  await expect(search(page)).toHaveValue('冒泡')
  await expect(search(page)).toBeFocused()
})

test('目录中看到的名称与摘要可回搜，中文组字不在中途改写筛选条件', async ({ page }) => {
  await page.goto('/')
  const field = search(page)
  const bfs = courses(page).first()
  const title = await bfs.locator('.catalog__course-title').textContent()
  const intro = await bfs.locator('.catalog__description').textContent()
  await field.fill(title)
  await expect(courses(page)).toHaveCount(1)
  await expect(bfs).toHaveAttribute('data-lesson', 'bfs')
  await field.fill(intro)
  await expect(courses(page)).toHaveCount(1)
  await expect(bfs).toHaveAttribute('data-lesson', 'bfs')
  await field.dispatchEvent('compositionstart')
  await field.evaluate((el) => {
    el.value = 'guang'
    el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
  })
  await expect(bfs).toHaveAttribute('data-lesson', 'bfs')
  await field.evaluate((el) => {
    el.value = '广搜'
  })
  await field.dispatchEvent('compositionend')
  await expect(page).toHaveURL(/q=%E5%B9%BF%E6%90%9C/)
  await expect(bfs).toHaveAttribute('data-lesson', 'bfs')
})

test('有进度时首页只显一份当前步数，学习进度可以打开下一课再返回', async ({ page }) => {
  await page.goto('/algorithms/graph/bfs')
  await button(page, '下一步').click()
  await page.goto('/')
  const resume = page.locator('.catalog__continue')
  await expect(resume).toContainText('第 1 / 26 步')
  const text = await page.locator('.catalog').innerText()
  expect(text.match(/第 1 \/ 26 步/g)).toHaveLength(1)
  await button(page, '学习进度').click()
  const next = page.locator('.overview a')
  await expect(next).toHaveCount(0)
  await page.keyboard.press('Escape')
  await resume.click()
  await page.getByRole('slider').first().press('End')
  await button(page, '上一步').click()
  await button(page, '下一步').click()
  await page.goto('/')
  await expect(resume).toContainText('回看')
  await button(page, '学习进度').click()
  await expect(next).toBeInViewport({ ratio: 0.99 })
  await next.click()
  await expect(page).toHaveURL(/list\/linked-list-insert/)
  // 等待路由的淡出完成，确保回退时检查的是重新挂载的目录。
  await expect(page.locator('.wb__back')).toBeVisible()
  await page.goBack()
  await expect(next).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button(page, '学习进度')).toBeFocused()
})

test('手机短横屏首门完整可点，平板滚动出现搜索图标时主导航不重叠', async ({ page, isMobile }) => {
  await page.goto('/')
  for (const [width, height] of isMobile
    ? [
        [568, 320],
        [640, 360],
        [721, 390],
      ]
    : [
        [768, 1024],
        [901, 390],
        [1050, 390],
      ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => globalThis.scrollTo(0, 0))
    await expect
      .poll(() =>
        courses(page)
          .first()
          .evaluate((el) => {
            const r = el.getBoundingClientRect()
            return el.contains(el.ownerDocument.elementFromPoint(r.x + r.width / 2, r.bottom - 1))
          }),
      )
      .toBe(true)
    await page.evaluate(() => globalThis.scrollTo(0, 1800))
    await expect(button(page, '搜索课程和操作')).toBeVisible()
    if (width > 720) {
      const nav = await page.locator('.hd__nav').boundingBox()
      const actions = await page.locator('.hd__right').boundingBox()
      expect(nav.x + nav.width).toBeLessThanOrEqual(actions.x)
    }
  }
})
