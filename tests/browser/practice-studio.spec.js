import { expect, test } from '@playwright/test'

const button = (p, name) => p.getByRole('button', { name, exact: true })
const section = (page, name) =>
  page.getByRole('navigation', { name: '练习页导航' }).getByRole('button', { name })
const choice = (page, name) => page.getByRole('radio', { name, exact: true })
async function answer(page, value, exit = '关闭结果') {
  await choice(page, value).check()
  await button(page, '提交答案').click()
  await expect(page.locator('.guided-quiz h3')).toBeFocused()
  if (exit === '查看作答记录') await page.getByRole('link', { name: exit }).click()
  else await button(page, exit).click()
  await expect(page).toHaveURL(/\/practice$/)
}

test('初访按课程选题，空错题不占栏，计分说明按需展开', async ({ page }) => {
  await page.goto('/practice')
  await expect(page.locator('.pv__course')).toHaveCount(7)
  await expect(page.locator('.pv__exercise')).toHaveCount(12)
  await expect(page.locator('.pv__course').first().getByRole('link')).toHaveCount(2)
  await expect(section(page, /错题/)).toContainText('0')
  await expect(page.locator('#practice-retry')).not.toBeVisible()
  await section(page, /错题/).click()
  await expect(page.locator('#practice-retry')).toBeFocused()
  await expect(page.getByText('暂无待回练的错题')).toBeInViewport()
  await expect(section(page, /错题/)).toHaveAttribute('aria-current', 'location')
  await section(page, /记录/).click()
  await expect(page.getByRole('heading', { name: '全部记录' })).toBeFocused()
  const help = button(page, '计分说明')
  await help.click()
  await expect(page.getByText(/示例不计入/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(help).toBeFocused()
  await section(page, /统计/).click()
  await expect(page.locator('.pv__statistics')).toHaveAttribute('open', '')
  await expect(page.locator('.pv__statistics summary')).toBeInViewport()
  await section(page, /选题/).click()
  await expect(page.locator('.pv__exercise').first()).toBeInViewport()
})

test('从答题结果直达记录，最近错题直达重练，答对后收起提醒', async ({ page }) => {
  await page.goto('/practice')
  await page.getByRole('link', { name: /BFS 出队预测/ }).click()
  await answer(page, 'C', '查看作答记录')
  await expect(page.getByRole('heading', { name: '全部记录' })).toBeFocused()
  await expect(page.locator('.row').first()).toBeInViewport()
  await page.goto('/practice')
  const resume = page.getByRole('link', { name: /继续上次错题/ })
  await expect(resume).toBeInViewport()
  await expect(section(page, /错题/)).toContainText('1')
  await resume.click()
  await answer(page, 'B')
  await expect(page.locator('#practice-retry')).toBeFocused()
  await expect(resume).toHaveCount(0)
  await expect(section(page, /错题/)).toContainText('0')
})

test('课程筛选与状态联动，记录回看返回时保留筛选和焦点', async ({ page }) => {
  await page.goto('/practice')
  await page.getByRole('link', { name: /BFS 出队预测/ }).click()
  await answer(page, 'C')
  await section(page, /记录/).click()
  const course = page.getByRole('combobox', { name: '课程', exact: true })
  const status = page.getByRole('combobox', { name: '状态', exact: true })
  await course.selectOption('bfs')
  await status.selectOption('wrong')
  await expect(page.locator('.row')).toHaveCount(1)
  const link = page.locator('.row__link').first()
  await link.click()
  await page.getByRole('link', { name: '返回练习' }).click()
  await expect(course).toHaveValue('bfs')
  await expect(status).toHaveValue('wrong')
  await expect(link).toBeFocused()
  await page.getByRole('combobox', { name: '分类', exact: true }).selectOption('排序')
  await expect(course).toHaveValue('all')
  await button(page, '清除筛选').click()
  await expect(page.locator('.row')).toHaveCount(6)
})

test('窄屏长记录和字号放大后，内容不截断、不越界，切换横屏仍能导航', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'tuzhan.practice.records',
      JSON.stringify([
        {
          id: 'history',
          algoName: '广度优先搜索-BFS · 出队预测',
          categoryName: '图结构',
          algoKey: 'bfs',
          values: 'A-B,B-C,C-D,D-E,E-F,F-G,G-H,H-I,I-J,J-K,K-L,L-M,M-N,N-O,O-P',
          date: '2026-12-30',
          time: '09:12',
          finished: true,
          seconds: 180,
        },
      ]),
    )
  })
  await page.goto('/practice')
  for (const [width, height] of [
    [320, 568],
    [640, 360],
    [721, 390],
    [901, 440],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => {
      globalThis.document.documentElement.style.fontSize = '20px'
    })
    await section(page, /记录/).click()
    await expect(page.locator('.row__algo strong')).toBeInViewport()
    expect(
      await page
        .locator('.row__algo strong,.row__vals, .pv__exercise, .pv__nav, .pv__group')
        .evaluateAll((elements) =>
          elements.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.className),
        ),
    ).toEqual([])
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth,
      ),
    ).toBeLessThanOrEqual(1)
  }
})

test('查看作答记录后回看原题，浏览器后退时不覆盖用户筛选', async ({ page }) => {
  await page.goto('/practice')
  await page.getByRole('link', { name: /BFS 出队预测/ }).click()
  await answer(page, 'C', '查看作答记录')
  const course = page.getByRole('combobox', { name: '课程', exact: true })
  await course.selectOption('bfs')
  const link = page.locator('.row__link').first()
  await link.click()
  await expect(page.getByRole('link', { name: '返回练习' })).toBeVisible()
  await page.goBack()
  await expect(course).toHaveValue('bfs')
  await expect(link).toBeFocused()
  await expect(section(page, /记录/)).toHaveAttribute('aria-current', 'location')
})

test('小横屏首题可以完整点按，导航跟随用户滚动到记录区', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 })
  await page.goto('/practice')
  await page.evaluate(() => {
    globalThis.document.documentElement.style.fontSize = '20px'
  })
  const first = page.locator('.pv__exercise').first()
  expect(
    await first.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return el.contains(globalThis.document.elementFromPoint(r.left + r.width / 2, r.bottom - 1))
    }),
  ).toBeTruthy()
  await page
    .locator('.list')
    .evaluate((el) => globalThis.scrollBy(0, el.getBoundingClientRect().top - 116))
  await expect(section(page, /记录/)).toHaveAttribute('aria-current', 'location')
})

test('工作台刷新后仍恢复筛选，跨标签删除聚焦行后回到记录标题', async ({ page, context }) => {
  await page.goto('/practice')
  await page.getByRole('link', { name: /BFS 出队预测/ }).click()
  await answer(page, 'C')
  const course = page.getByRole('combobox', { name: '课程', exact: true })
  await course.selectOption('bfs')
  await page.getByRole('combobox', { name: '状态', exact: true }).selectOption('wrong')
  const link = page.locator('.row__link').first()
  await link.click()
  const back = page.getByRole('link', { name: '返回练习' })
  await expect(back).toBeVisible()
  await page.reload()
  await back.click()
  await expect(course).toHaveValue('bfs')
  await expect(link).toBeFocused()
  const other = await context.newPage()
  await other.goto('/practice')
  await other.locator('.row__del').first().click()
  await expect(page.locator('.row')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '全部记录' })).toBeFocused()
})

test('系统减动及站内减动均禁用选题箭头位移和统计展开动画', async ({ page, isMobile }) => {
  for (const app of [false, true]) {
    await page.emulateMedia({ reducedMotion: app ? 'no-preference' : 'reduce' })
    await page.goto('/')
    await page.evaluate(
      (enabled) => globalThis.localStorage.setItem('tuzhan.reducedMotion', String(enabled)),
      app,
    )
    await page.goto('/practice')
    const exercise = page.locator('.pv__exercise').first()
    if (!isMobile) await exercise.hover()
    await expect(exercise.locator('svg')).toHaveCSS('transform', 'none')
    await section(page, /统计/).click()
    expect(
      await page
        .locator('.pv__statistics')
        .evaluate((el) => el.getAnimations({ subtree: true }).length),
    ).toBe(0)
  }
})
