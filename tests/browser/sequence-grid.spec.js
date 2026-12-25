import { test, expect } from '@playwright/test'
import { sequenceEditors } from '../../src/data/algo/sequenceEditor.js'
const btn = (page, name) => page.getByRole('button', { name, exact: true })
const field = (page, name) => page.getByLabel(name, { exact: true })
const slider = (page) => page.locator('.pl .slider input')
async function finish(page) {
  await slider(page).evaluate((el) => {
    el.value = el.max
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
}
async function open(page, tree) {
  await btn(page, '自定义数据').click()
  await btn(page, tree ? '树编辑' : '数组编辑').click()
}
for (const [slug, config] of Object.entries(sequenceEditors)) {
  test(slug + ' · 草稿编辑、应用、回看、拒绝非法值与取消', async ({ page }) => {
    const category = config.tree ? (slug.startsWith('tree-') ? 'tree' : 'search') : 'sort'
    await page.goto('/algorithms/' + category + '/' + slug)
    await open(page, config.tree)
    const editor = page.locator('.sequence-grid')
    const click = (name) => btn(editor, name).click()
    const [name, sample] = Object.entries(config.samples)[0]
    await click(name)
    if (slug === 'tree-bst') await field(editor, '查找目标').fill('6')
    if (slug === 'tree-huffman') {
      for (const [i, c] of [...'甲乙丙丁'].entries()) await field(editor, '字符' + (i + 1)).fill(c)
      await field(editor, '字符4').fill('丙')
      await click('应用输入')
      await expect(editor.getByRole('alert')).toContainText('不重复')
      await field(editor, '字符4').fill('丁')
    }
    if (slug === 'heap-sort') {
      await click('堆位置7')
      await expect(field(editor, '第8项')).toBeFocused()
    }
    if (slug === 'quick-sort-lomuto')
      await expect(editor.locator('.cell').last()).toContainText('基准')
    if (config.tree) {
      await field(editor, '追加数值').fill('77')
      await click('追加')
      await expect(editor.locator('.number')).toHaveCount(sample.length + 1)
      await click('撤回末项')
    } else {
      await field(editor, '第1项').focus()
      await click('右移')
      await expect(field(editor, '第2项')).toHaveValue(String(sample[0]))
      await click('左移')
      await click('删除选中项')
      await field(editor, '追加数值').fill(String(sample[0]))
      await click('追加')
      await expect(editor.locator('.number')).toHaveCount(sample.length)
      await click(name)
    }
    await click('应用输入')
    await expect(editor).toBeHidden()
    await expect(slider(page)).toHaveValue('0')
    await finish(page)
    const desc = page.locator('.wb__desc')
    const before = await desc.textContent()
    const step = await slider(page).inputValue()
    await expect(page.locator('.cp__line.is-on')).toHaveCount(1)
    if (slug === 'tree-bst') {
      await expect(desc).toContainText('未找到 6')
      await expect(page.locator('.cp__line.is-on')).toContainText('return nullptr;')
    }
    if (slug === 'tree-huffman' || slug === 'tree-bst') {
      await page.locator('.wb__back').click()
      await page.locator('.catalog__course[data-lesson="' + slug + '"]').click()
      await expect(slider(page)).toHaveValue(step)
    }
    await open(page, config.tree)
    if (slug === 'tree-huffman') await expect(field(editor, '字符4')).toHaveValue('丁')
    if (slug === 'tree-bst') await expect(field(editor, '查找目标')).toHaveValue('6')
    await field(editor, '第1项').fill(
      slug === 'radix-sort' ? '-1' : slug === 'quick-sort-lomuto' ? '100' : '2147483648',
    )
    await click('应用输入')
    await expect(editor.getByRole('alert')).toBeVisible()
    await click('取消')
    await expect(slider(page)).toHaveValue(step)
    await expect(desc).toHaveText(before)
  })
}
