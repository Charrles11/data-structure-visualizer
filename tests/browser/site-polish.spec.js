import { expect, test } from '@playwright/test'

const course = '/algorithms/sort/quick-sort-lomuto'
const navFor = (page, mobile) =>
  page.getByRole('navigation', { name: mobile ? '移动端导航' : '主导航' })

test('跨页沿用同一导航，课程归属目录，主题和大触区保持', async ({ page, isMobile }) => {
  await page.goto(course)
  const nav = navFor(page, isMobile)
  const current = nav.locator('[aria-current]')
  await expect(current).toHaveText(isMobile ? '算法' : '算法可视化')
  await expect(current).toHaveAttribute('aria-current', 'location')
  await page.locator('.hd__theme').click()
  const theme = await page.locator('html').getAttribute('data-theme')
  const color = await page
    .locator('.hd')
    .evaluate((el) => globalThis.getComputedStyle(el).backgroundColor)
  for (const [index, path] of [
    [1, '/editor'],
    [2, '/practice'],
    [3, '/about'],
    [0, '/'],
  ]) {
    const link = nav.getByRole('link').nth(index)
    if (isMobile) await link.tap()
    else await link.press('Enter')
    await expect(page).toHaveURL(path)
    await expect(link).toHaveAttribute('aria-current', 'page')
    await expect(current).toHaveCount(1)
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await expect(page.locator('.hd')).toHaveCSS('background-color', color)
    for (const box of await page
      .locator('.hd button:visible, .hd a:visible, .hd__mtab:visible')
      .evaluateAll((els) => els.map((el) => [el.offsetWidth, el.offsetHeight]))) {
      expect(Math.min(...box)).toBeGreaterThanOrEqual(44)
    }
  }
})

test('平板临界宽度和大字号不挤压两侧操作，窄屏保留底部入口', async ({ page, isMobile }) => {
  await page.goto(course)
  await expect(page.locator('#workbench-sidebar-toggle')).toBeVisible()
  await page.addStyleTag({ content: 'html {font-size:20px!important}' })
  for (const width of isMobile ? [320, 360, 568, 720] : [721, 768, 844, 901, 971, 1024, 1151]) {
    await page.setViewportSize({ width, height: width === 568 ? 320 : 700 })
    const nav = navFor(page, isMobile)
    await expect(nav).toBeVisible()
    const [left, right, tabs] = await Promise.all([
      page.locator('.hd__left').boundingBox(),
      page.locator('.hd__right').boundingBox(),
      nav.boundingBox(),
    ])
    expect(left.x + left.width).toBeLessThanOrEqual(isMobile ? right.x : tabs.x)
    expect(right.x + right.width).toBeLessThanOrEqual(width + 0.5)
    if (!isMobile) expect(tabs.x + tabs.width).toBeLessThanOrEqual(right.x)
    else {
      const offsets = await nav.locator('a').evaluateAll((links) =>
        links.flatMap((link) => {
          const center = (el) => {
            const rect = el.getBoundingClientRect()
            return rect.left + rect.width / 2
          }
          return Array.from(link.children, (child) => Math.abs(center(child) - center(link)))
        }),
      )
      expect(Math.max(...offsets)).toBeLessThanOrEqual(1)
    }
    for (const target of await page
      .locator('.hd button:visible, .hd a:visible, .hd__mtab:visible')
      .all()) {
      const box = await target.boundingBox()
      expect(Math.min(box.width, box.height), String(width)).toBeGreaterThanOrEqual(44)
    }
  }
})

test('深浅主题的预测入口、代码注释与次级文本对比度满足 4.5', async ({ page }) => {
  await page.goto(course)
  const entry = page.getByRole('button', { name: '首轮归位预测', exact: true })
  await expect(entry).toBeVisible()
  for (let i = 0; i < 2; i++) {
    const results = await entry.evaluate((el) => {
      const luma = (color) => {
        const channels = color
          .match(/[\d.]+/g)
          .slice(0, 3)
          .map((value) => Number(value) / 255)
          .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
      }
      const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      const pair = (node) => {
        const css = globalThis.getComputedStyle(node)
        return ratio(luma(css.color), luma(css.backgroundColor))
      }
      const sample = globalThis.document.createElement('span')
      el.parentElement.append(sample)
      const values = [pair(el)]
      for (const [text, bg] of [
        ['text3', 'bg1'],
        ['tok-cm', 'code-bg'],
        ['directory-sub', 'directory-bg'],
      ]) {
        sample.style.cssText = 'color:var(--' + text + ');background:var(--' + bg + ')'
        values.push(pair(sample))
      }
      sample.remove()
      return values
    })
    expect(Math.min(...results), JSON.stringify(results)).toBeGreaterThanOrEqual(4.5)
    await page.locator('.hd__theme').click()
    await expect(page.locator('.hd__theme')).toBeVisible()
    await entry.evaluate(async (el) =>
      Promise.allSettled(el.getAnimations().map((a) => a.finished)),
    )
  }
})

// 交给浏览器解析颜色。打包后同一白色可能写为 #fff、#ffffff 或 rgb()。
async function readButtonColors(el) {
  await Promise.allSettled(el.getAnimations().map((a) => a.finished))
  const css = globalThis.getComputedStyle(el)
  const ref = globalThis.document.createElement('span')
  ref.style.cssText =
    'background:var(--primary-deep);color:var(--on-primary);border-color:var(--primary);outline-color:var(--directory-bg)'
  el.append(ref)
  const expected = globalThis.getComputedStyle(ref)
  const result = {
    color: css.color,
    bg: css.backgroundColor,
    ink: expected.color,
    normal: expected.borderTopColor,
    hover: expected.backgroundColor,
    header: expected.outlineColor,
  }
  ref.style.color = globalThis.document.querySelector('meta[name="theme-color"]').content
  const browserBar = expected.color
  ref.remove()
  return { ...result, browserBar }
}

test('两种播放器共享清晰的主操作和安静的次操作，悬停不丢主色', async ({ page, isMobile }) => {
  for (const route of [course, '/algorithms/graph/bfs', '/algorithms/sort/bubble-sort']) {
    await page.goto(route)
    const play = page.locator('.pl--docked .pl__btn--play, .player-controls .play-button')
    await expect(play).toBeVisible()
    if (!isMobile) await play.hover()
    const colors = await play.evaluate(readButtonColors)
    expect(colors.color).toBe(colors.ink)
    expect([colors.normal, colors.hover]).toContain(colors.bg)
    const next = page.getByRole('button', { name: '下一步', exact: true })
    await expect(next).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)')
  }
})

test('编辑器运行与播放器主操作同色，导航栏主题色在刷新后保留', async ({ page }) => {
  await page.goto('/editor')
  const run = page.getByRole('button', { name: '运行代码', exact: true })
  await expect(run).toBeVisible()
  for (const theme of ['dark', 'light']) {
    if (theme === 'light') {
      await page.locator('.hd__theme').click()
      await page.reload()
    }
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await expect(run).toBeVisible()
    const colors = await run.evaluate(readButtonColors)
    expect(colors.bg).toBe(colors.normal)
    expect(colors.color).toBe(colors.ink)
    expect(colors.browserBar).toBe(colors.header)
  }
})
