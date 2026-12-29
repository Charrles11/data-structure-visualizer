import { test, expect } from '@playwright/test'

const path = '/algorithms/graph/bfs?step=7#resume'
const key = 'tuzhan.boot.retry.v1'
const entry = /\/assets\/index-[^/]+\.js$/
const missing = (r) => r.fulfill({ status: 404, contentType: 'text/plain', body: 'Not Found' })
for (const [label, pattern] of [
  ['入口', entry],
  ['入口样式', /\/assets\/index-[^/]+\.css$/],
  ['工作台', /\/assets\/WorkbenchView-[^/]+\.js$/],
  ['共享依赖', /\/assets\/StepSlider-[^/]+\.js$/],
]) {
  test(label + ' 暂时 404，无需操作恢复同一帧并清除计数', async ({ page }) => {
    let loads = 0
    page.on('request', (r) => {
      if (r.isNavigationRequest()) loads++
    })
    await page.route(pattern, (r) => (loads === 1 ? missing(r) : r.continue()))
    await page.goto(path)
    await expect(page.getByText(/将自动重试/)).toBeVisible()
    await expect.poll(() => loads, { timeout: 10000 }).toBe(2)
    await expect(page.locator('#step-cursor')).toHaveValue('7', { timeout: 10000 })
    await expect(page).toHaveURL(path)
    expect(loads).toBe(2)
    expect(await page.evaluate((k) => sessionStorage.getItem(k), key)).toBeNull()
  })
}
test('持续缺失最多重试两次，保留手动入口', async ({ page }) => {
  let loads = 0
  page.on('request', (r) => {
    if (r.isNavigationRequest()) loads++
  })
  await page.route(entry, missing)
  await page.goto(path)
  await expect.poll(() => loads, { timeout: 15000 }).toBe(3)
  await expect(page.locator('#boot-fallback')).toBeVisible()
  await expect(page.locator('#boot-fallback')).not.toContainText('将自动重试')
  await page.unroute(entry)
  await page.locator('#boot-fallback button').click()
  await expect(page.locator('#step-cursor')).toHaveValue('7')
  expect(loads).toBe(4)
})
test('禁用会话存储时不自动刷新', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(globalThis, 'sessionStorage', {
      get() {
        throw new Error('denied')
      },
    }),
  )
  await page.route(entry, missing)
  await page.goto(path)
  await expect(page.locator('#boot-fallback')).toBeVisible()
  await expect(page.locator('#boot-fallback')).not.toContainText('将自动重试')
})
test('切页资源失败不会强刷新，仍可返回未保存的编辑器', async ({ page }) => {
  let loads = 0
  page.on('request', (r) => {
    if (r.isNavigationRequest()) loads++
  })
  await page.goto('/editor')
  const code = page.getByRole('textbox', { name: '代码编辑器' })
  await code.fill('let untouched = 123')
  await page.route(/\/assets\/AboutView-[^/]+\.js$/, missing)
  await page.locator('a[href="/about"]:visible').first().click()
  await expect(page.getByRole('heading', { name: '页面加载失败' })).toBeVisible()
  await expect(page.locator('[data-route-error]')).not.toContainText('将自动重试')
  await page.getByRole('button', { name: '返回之前页面' }).click()
  await expect(code).toHaveValue('let untouched = 123')
  expect(loads).toBe(1)
})

test('刷新探测断网时不离开恢复界面', async ({ page }) => {
  await page.route(entry, missing)
  await page.route('**/algorithms/graph/bfs*', (r) =>
    r.request().isNavigationRequest() ? r.continue() : r.abort(),
  )
  await page.goto(path)
  await expect(page.locator('#boot-fallback')).toContainText('暂时无法连接', { timeout: 8000 })
  await expect(page.locator('#boot-fallback button')).toBeVisible()
  await expect(page).toHaveURL(path)
})

for (const jsMissing of [false, true]) {
  test(
    '入口 CSS 挂起时仍有首屏绘制并可恢复' + (jsMissing ? '（同时 JS 404）' : ''),
    async ({ page }) => {
      let release
      const hold = new Promise((resolve) => {
        release = resolve
      })
      const style = /\/assets\/index-[^/]+\.css$/
      let finish
      const handled = new Promise((resolve) => {
        finish = resolve
      })
      let blocked = false
      let failed = false
      // 两种故障共用持久拦截器，避免一次性路由注销时浏览器自动放行仍在等待的 CSS。
      await page.route(/\/assets\/index-[^/]+\.(js|css)$/, async (r) => {
        const url = r.request().url()
        if (jsMissing && !failed && entry.test(url)) {
          failed = true
          return missing(r)
        }
        if (!blocked && style.test(url)) {
          blocked = true
          await hold
          await r.continue()
          finish()
          return
        }
        await r.continue()
      })
      try {
        await page.goto(path, { waitUntil: 'commit' })
        await page.waitForFunction(
          () => performance.getEntriesByName('first-contentful-paint').length > 0,
          null,
          { timeout: 5000 },
        )
        if (!jsMissing) await expect(page.locator('#boot-status')).toBeVisible()
        await expect(page.locator('#boot-fallback button')).toBeVisible({
          timeout: jsMissing ? 4000 : 16000,
        })
        expect(blocked).toBe(true)
        if (jsMissing) {
          expect(failed).toBe(true)
          release()
          await handled
          await page.locator('#boot-fallback button').click()
        }
      } finally {
        release()
      }
      await expect(page.locator('#step-cursor')).toHaveValue('7')
      await expect(page.locator('#boot-status, #boot-fallback')).toHaveCount(0)
    },
  )
}

test('旧标签切页失败后，断网、非应用页面与网络恢复均可安全重试', async ({ page }) => {
  await page.goto('/editor')
  const code = page.getByRole('textbox', { name: '代码编辑器' })
  await code.fill('let keep = 817')
  const chunk = /\/AboutView-[^/]+\.js$/
  await page.route(chunk, missing)
  await page.locator('a[href="/about"]:visible').first().click()
  const retry = page.getByRole('button', { name: '重新加载页面' })
  let count = 0
  await page.route('**/about', (r) => {
    count++
    if (count === 1) return r.abort()
    return r.fulfill({ status: 200, contentType: 'text/html', body: '<html>offline</html>' })
  })
  for (let i = 1; i <= 2; i++) {
    await retry.click()
    await expect(page.locator('[data-route-error]')).toContainText('暂时无法连接')
    await expect(retry).toBeEnabled()
    expect(count).toBe(i)
    await expect(page).toHaveURL('/editor')
  }
  await page.getByRole('button', { name: '返回之前页面' }).click()
  await expect(code).toHaveValue('let keep = 817')
  await page.locator('a[href="/about"]:visible').first().click()
  await expect(retry).toBeVisible()
  await page.unroute('**/about')
  await page.unroute(chunk)
  await retry.click()
  await expect(
    page.getByRole('main').getByRole('link', { name: '打开 BFS', exact: true }),
  ).toBeVisible()
})
test('入口手动重试超时后仍保留可用按钮和原始链接', async ({ page }) => {
  await page.route(entry, missing, { times: 1 })
  await page.goto(path)
  const retry = page.locator('#boot-fallback button')
  // 只挂起第一次探测，等待应用自己的超时信号，不让测试框架取消请求。
  await page.evaluate(() => {
    const original = globalThis.fetch
    globalThis.fetch = (_, { signal }) => {
      globalThis.fetch = original
      return new Promise((_, reject) =>
        signal.addEventListener('abort', () => reject(signal.reason), { once: true }),
      )
    }
  })
  await retry.click()
  await expect(retry).toBeDisabled()
  await expect(retry).toBeEnabled({ timeout: 8500 })
  await expect(page.locator('#boot-fallback')).toContainText('暂时无法连接')
  await expect(page).toHaveURL(path)
  await retry.click()
  await expect(page.locator('#step-cursor')).toHaveValue('7')
})
