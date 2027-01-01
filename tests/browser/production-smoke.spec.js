import assert from 'node:assert/strict'
import { test, expect } from '@playwright/test'
import { setTimeout as sleep } from 'node:timers/promises'
import { smokePage } from '../../scripts/check-production.mjs'

// 独立 URL 保证图标不被前一页缓存或同名 favicon 请求合并。异步插入，模拟 Vue 挂载后的资源。
async function injectLogo(page, path, respond) {
  await page.route('**/assets/tuzhan-*.svg?probe=late', respond)
  await page.addInitScript((target) => {
    const { location, document, window } = globalThis
    if (location.pathname !== target) return
    window.addEventListener('load', () => {
      const logo = document.createElement('img')
      logo.src = document.querySelector('link[rel="icon"]').href + '?probe=late'
      document.body.append(logo)
    })
  }, path)
}

test('验收切页前等待慢速图标，保留完整的五页流程', async ({ page }) => {
  let finished = false
  let advancedEarly = false
  page.on('requestfinished', (req) => {
    if (req.url().endsWith('?probe=late')) finished = true
  })
  page.on('request', (req) => {
    if (req.isNavigationRequest() && req.url().includes('/algorithms/') && !finished)
      advancedEarly = true
  })
  await injectLogo(page, '/', async (route) => {
    await sleep(700)
    await route.continue()
  })
  await smokePage(page)
  expect(finished).toBe(true)
  expect(advancedEarly).toBe(false)
})

for (const failure of [404, 503, 'aborted']) {
  test('验收捕获关于页迟到的图标错误 ' + failure, async ({ page }) => {
    await injectLogo(page, '/about', async (route) => {
      await sleep(400)
      if (failure === 'aborted') return route.abort('aborted')
      return route.fulfill({ status: failure, contentType: 'text/plain', body: 'failed' })
    })
    await assert.rejects(
      smokePage(page),
      failure === 'aborted' ? /probe=late net::ERR_ABORTED/ : new RegExp('probe=late ' + failure),
    )
  })
}
test('验收遇到始终未结束的请求时限时失败并报告 URL', async ({ page }) => {
  await injectLogo(page, '/', () => {})
  await assert.rejects(smokePage(page), /resource timeout: .*probe=late/)
})
