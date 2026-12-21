import { expect, test } from '@playwright/test'
import { allAlgorithms } from '../../src/data/algorithms.js'

const paths = allAlgorithms.map((a) => a.path)
test('课程入口唯一，三门引导课保留独立路径', () => {
  expect(paths).toHaveLength(60)
  expect(new Set(paths).size).toBe(60)
  expect(
    allAlgorithms
      .filter((a) => a.learningMode === 'guided')
      .map((a) => a.slug)
      .sort(),
  ).toEqual(['bfs', 'linked-list-insert', 'quick-sort-lomuto'])
})

for (const { name, path, slug } of allAlgorithms) {
  test(name + ' · ' + path + ' 末帧与回退重现', async ({ page, isMobile }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.location().url.endsWith('/favicon.ico'))
        errors.push(msg.text())
    })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/algorithms' + path)
    await expect(page).toHaveURL(new RegExp('/algorithms' + path + '(?:[?#]|$)'))
    const bfs = slug === 'bfs'
    const slider = page.locator(bfs ? '#step-cursor' : '.pl .slider input')
    await expect(slider).toBeEnabled()
    const last = Number(await slider.getAttribute('max'))
    expect(last).toBeGreaterThan(0)
    const output = page.locator(bfs ? 'output[for="step-cursor"]' : '.pl output')
    const frame = async (index) => {
      const offset = bfs ? 0 : 1
      await expect(slider).toHaveValue(String(index))
      await expect(output).toHaveText(index + offset + ' / ' + (last + offset))
    }
    await slider.press('End')
    await frame(last)
    const caption = page.locator(bfs ? '.current-code' : '.wb__desc').first()
    await expect(caption).toContainText(/\S/)
    const end = await caption.textContent()
    await slider.press('ArrowLeft')
    await frame(last - 1)
    await slider.press('ArrowRight')
    await frame(last)
    await expect(caption).toHaveText(end)
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth,
      ),
    ).toBeLessThanOrEqual(1)
    if (isMobile) await page.getByRole('button', { name: '代码', exact: true }).tap()
    if (bfs) {
      await page.getByRole('button', { name: 'C++17 可编译示例' }).click()
      const listing = page.getByLabel('BFS C++17 代码')
      await expect(listing).toContainText('using namespace std;')
      await expect(listing.locator('.is-current code').first()).toContainText(/\S/)
    } else {
      await page.getByLabel('选择代码语言').selectOption('cpp')
      await expect(page.locator('.cp__code')).toContainText('using namespace std;')
      await expect(page.locator('.cp__line.is-on').first()).toContainText(/\S/)
    }
    await frame(last)
    expect(errors).toEqual([])
  })
}
