import { expect, test } from '@playwright/test'
import { openData } from './open-data.js'

const button = (page, name) => page.getByRole('button', { name, exact: true })
async function capture(page, info, label) {
  if (process.env.C5_SCREENSHOTS)
    await page.screenshot({
      path: process.env.C5_SCREENSHOTS + '/' + info.project.name + '-' + label + '.png',
    })
}
for (const [kind, input, directions] of [
  ['LL', [30, 20, 10], ['右旋']],
  ['RR', [10, 20, 30], ['左旋']],
  ['LR', [30, 10, 20], ['左旋', '右旋']],
  ['RL', [10, 30, 20], ['右旋', '左旋']],
]) {
  test('AVL ' + kind + ' 支点、平衡因子、节点身份与回退', async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/algorithms/tree/tree-avl')
    await openData(page)
    await page.getByLabel('输入演示数据').fill(input.join(','))
    await button(page, '创建').click()
    await button(page, '暂停').click()
    await page.getByRole('slider').evaluate((el) => {
      el.value = '7'
      el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
    })
    const note = page.locator('.cv__note')
    const ghost = page.locator('line[stroke-dasharray="7 6"]')
    const pivot = page.locator('[data-avl-id]:has(.avl-pivot) .cv__val')
    const identity = () =>
      page
        .locator('[data-avl-id]')
        .evaluateAll((nodes) =>
          nodes
            .map((el) => [el.dataset.avlId, el.querySelector('.cv__val').textContent.trim()])
            .sort(),
        )
    const original = input.map((v, i) => [String(i + 1), String(v)])
    await expect(note).toContainText(kind + ' 型失衡')
    await expect(pivot).toHaveText('20')
    await expect(page.locator('.cv__hint.is-unbalanced')).toHaveText(
      kind[0] === 'L' ? 'BF=2' : 'BF=-2',
    )
    await expect(page.locator('[data-avl-id]:has(.avl-imbalance) .cv__val')).toHaveText(
      String(input[0]),
    )
    await capture(page, info, kind + '-before')
    for (const [index, direction] of directions.entries()) {
      await button(page, '下一步').click()
      await expect(note).toContainText(kind + ' ' + (index + 1) + '/' + directions.length)
      await expect(note).toContainText(direction)
      await expect(page.locator('.wb__diff')).toContainText('的 BF')
      await expect(pivot).toHaveText('20')
      expect(await identity()).toEqual(original)
      await button(page, '重看本步').click()
      await expect(ghost.first()).toBeAttached()
      await expect(ghost).toHaveCount(0)
      await capture(page, info, kind + '-' + (index + 1))
    }
    await expect(page.locator('.cv__val')).toHaveText(['20', '10', '30'])
    await expect(page.locator('.cv__hint')).toHaveText(['BF=0', 'BF=0', 'BF=0'])
    await button(page, '重看本步').click()
    await button(page, '上一步').click()
    await expect(ghost).toHaveCount(0)
    await expect(page.locator('.avl-imbalance')).toHaveCount(1)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await button(page, '下一步').click()
    await button(page, '重看本步').click()
    await expect(ghost).toHaveCount(0)
    await expect(page.locator('.cv__node.is-on + .cv__val')).toHaveText('20')
    await expect(page.locator('.wb__diff')).toContainText('→ 0')
    expect(await identity()).toEqual(original)
  })
}
