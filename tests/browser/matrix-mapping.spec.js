import { expect, test } from '@playwright/test'

const examples = [
  ['symmetric', 9, [41, 41, 41], 'B[j * (j - 1)', 'k = 4'],
  ['triangle', 6, [22, 23, 24, 22, 23, 24], 'return B[', '从 4 连续排到 6'],
  ['tridiagonal', 2, [22, 22], 'return B[2 * i', 'k = 2'],
]

for (const [slug, frame, values, statement, description] of examples) {
  test('matrix mapping ' + slug, async ({ page, isMobile }, info) => {
    await page.goto('/algorithms/array/matrix-' + slug)
    const step = async (name = '下一步') => {
      const button = page
        .getByRole('group', { name: '播放控制' })
        .getByRole('button', { name, exact: true })
      if (isMobile) await button.tap()
      else await button.click()
    }
    const tab = async (name) => {
      if (isMobile) await page.getByRole('button', { name, exact: true }).tap()
    }
    const selected = page.locator('.cv__val.is-on')
    for (let i = 1; i < frame; i++) await step()
    const capture = async (label) => {
      if (process.env.MATRIX_EVIDENCE) {
        await page.screenshot({
          path:
            process.env.MATRIX_EVIDENCE +
            '/' +
            info.project.name +
            '-' +
            slug +
            '-' +
            label +
            '.png',
        })
      }
    }
    await capture('canvas')
    await expect(selected).toHaveText(values.map(String), { timeout: 1200 })
    await expect(page.locator('.wb__desc')).toContainText(description)
    await step('上一步')
    await expect(selected).not.toHaveText(values.map(String))
    await step()
    await expect(selected).toHaveText(values.map(String))
    await tab('代码')
    const line = page.locator('.cp__line.is-on')
    await expect(line).toContainText(statement)
    await page.getByLabel('选择代码语言').selectOption('cpp')
    await expect(line).toContainText(statement)
    await expect(page.locator('.cp__body')).toContainText('using namespace std;')
    await capture('cpp')
    await tab('画布')
    if (slug === 'symmetric') return
    for (let i = 0; i < 3; i++) await step()
    await expect(selected).toHaveText(slug === 'triangle' ? ['23', '23'] : ['0'])
    await capture('boundary')
    await tab('代码')
    await expect(line).toContainText(slug === 'triangle' ? 'return B[' : 'return 0')
  })
}
