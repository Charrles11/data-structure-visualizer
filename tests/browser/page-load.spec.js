import { expect, test } from '@playwright/test'

const analytics = /https:\/\/cdn\.jsdelivr\.net\/.*workbuddy-analytics/
const pageLoad = { waitUntil: 'load', timeout: 10_000 }

for (const cdn of ['normal', 'slow', 'unavailable']) {
  test('主流程无需访问 WorkBuddy Analytics · CDN ' + cdn, async ({ context, page, isMobile }) => {
    const requests = []
    const releaseCdn = Promise.withResolvers()
    await context.route(analytics, async (route) => {
      requests.push(route.request().url())
      if (cdn === 'slow') await releaseCdn.promise
      if (cdn === 'unavailable') {
        await route.abort('connectionfailed')
      } else {
        await route.fulfill({ contentType: 'application/javascript', body: '' })
      }
    })

    const click = (locator) => (isMobile ? locator.tap() : locator.click())
    const nav = page.getByRole('navigation', {
      name: isMobile ? '移动端导航' : '主导航',
      exact: true,
    })
    try {
      await test.step('首页与 BFS 工作台完成加载，单步和刷新续学可用', async () => {
        await page.goto('/', pageLoad)
        await page.getByRole('searchbox', { name: '搜索算法' }).fill('广搜')
        await click(page.getByRole('link', { name: /广度优先搜索-BFS/ }))
        await expect(page).toHaveURL(/\/algorithms\/graph\/bfs$/)
        await click(page.getByRole('button', { name: '下一步', exact: true }))
        await page.reload(pageLoad)
        await expect(page.locator('output[for="step-cursor"]')).toHaveText(/^1 \/ /)
      })

      await test.step('编辑器完成加载，运行和输出可用', async () => {
        await click(
          nav.getByRole('link', { name: isMobile ? '编辑器' : '自定义代码', exact: true }),
        )
        await expect(page).toHaveURL(/\/editor$/)
        await page.reload(pageLoad)
        await page.getByRole('textbox', { name: '代码编辑器' }).fill('console.log(2 + 3);')
        await click(page.getByRole('button', { name: '运行代码' }))
        await expect(page.locator('.ed__log-line')).toHaveText(/^1\s*5$/)
      })

      await test.step('练习页完成加载，答案反馈和刷新后的记录可用', async () => {
        await click(nav.getByRole('link', { name: isMobile ? '练习' : '练习与记录', exact: true }))
        await expect(page).toHaveURL(/\/practice$/)
        await page.reload(pageLoad)
        await click(page.getByRole('link', { name: /BFS 出队预测/ }))
        const quiz = page.locator('.guided-quiz')
        await quiz.getByRole('radio', { name: 'B', exact: true }).check()
        await click(quiz.getByRole('button', { name: '提交答案' }))
        await expect(quiz.getByRole('heading', { level: 3 })).toHaveText('答对了')
        await click(quiz.getByRole('button', { name: '关闭结果' }))
        await expect(page).toHaveURL(/\/practice$/)
        await page.reload(pageLoad)
        await expect(page.locator('.row').filter({ hasText: '选择 B · 正确答案 B' })).toHaveCount(1)
      })

      expect(requests, '页面不应向 WorkBuddy Analytics CDN 发起请求').toEqual([])
    } finally {
      releaseCdn.resolve()
    }
  })
}
