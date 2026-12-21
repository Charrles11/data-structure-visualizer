import { openData } from './open-data.js'
import { expect, test } from '@playwright/test'
import { runCode } from '../../src/lib/jstrace/adapt.js'
import { samples } from '../../src/data/editorSamples.js'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const hit = (locator, mobile) => (mobile ? locator.tap() : locator.click())
const slider = (page) => page.getByRole('group', { name: '播放控制' }).getByRole('slider')

test('四种遍历按实际访问顺序点选，错误不推进，切换重置', async ({ page, isMobile }) => {
  await page.goto('/algorithms/tree/tree-binary-link')
  const select = page.getByLabel('遍历方式')
  const node = (n) => button(page, '选择访问节点 ' + n)
  for (const [key, ids] of Object.entries({
    in: [4, 2, 5, 1, 6, 3, 7],
    pre: [1, 2, 4, 5, 3, 6, 7],
    post: [4, 5, 2, 6, 7, 3, 1],
    level: [1, 2, 3, 4, 5, 6, 7],
  })) {
    await select.selectOption(key)
    await hit(button(page, '自己走一遍'), isMobile)
    await hit(node(7), isMobile)
    await expect(page.locator('.wb__traversal')).toContainText('还没轮到')
    await expect(slider(page)).toHaveValue('0')
    for (const id of ids) await hit(node(id), isMobile)
    await expect(page.locator('.wb__traversal')).toContainText('全部正确')
    await expect(page.locator('.wb__desc')).toContainText(ids.join(' → '))
    await expect(page.locator('.history')).toHaveCount(0)
  }
})

test('AVL 旋转可以重看、中断，减少动态效果仍有前后对照', async ({ page, isMobile }) => {
  await page.goto('/algorithms/tree/tree-avl?step=7')
  await hit(button(page, '下一步'), isMobile)
  const diff = page.locator('.wb__diff')
  await expect(diff).toContainText('右旋 · 子树根 30 → 20')
  const ghost = page.locator('line[stroke-dasharray="7 6"]')
  await hit(button(page, '重看本步'), isMobile)
  await expect(ghost.first()).toBeAttached()
  await hit(button(page, '上一步'), isMobile)
  await expect(ghost).toHaveCount(0)
  await expect(page.locator('.cv__node.is-on + .cv__val')).toHaveText('30')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await hit(button(page, '下一步'), isMobile)
  await hit(button(page, '重看本步'), isMobile)
  await expect(ghost).toHaveCount(0)
  await expect(diff).toContainText('右旋 · 子树根 30 → 20')
  const active = page.locator('.cv__node.is-on')
  expect(
    await active.evaluate(
      (n) =>
        globalThis.getComputedStyle(n).fill !==
        globalThis.getComputedStyle(n.nextElementSibling).fill,
    ),
  ).toBeTruthy()
})

test('Dijkstra 并列时说明两种选择，Floyd 保留不更新的例子', async ({ page, isMobile }) => {
  await page.goto('/algorithms/graph/dijkstra?step=6')
  await expect(page.locator('.wb__desc')).toContainText('D、F 同为最小距离 5')
  await button(page, '改为先选 F').click()
  await expect(page.locator('.wb__desc')).toContainText('本次先确定 F')
  await slider(page).press('End')
  const final = await page.locator('.wb__desc').innerText()
  await page.goto('/algorithms/graph/dijkstra')
  await slider(page).press('End')
  expect((await page.locator('.wb__desc').innerText()).split('从 A 出发').at(-1)).toBe(
    final.split('从 A 出发').at(-1),
  )
  await page.goto('/algorithms/graph/floyd')
  for (let i = 0; i < 5; i++) {
    if ((await page.locator('.wb__desc').innerText()).includes('保留原距离')) break
    await slider(page).press('ArrowRight')
  }
  await expect(page.locator('.wb__desc')).toContainText('保留原距离')
  await slider(page).press('End')
  await expect(page.locator('.wb__desc')).toContainText('2 + 3 + 2 = 7')
  if (isMobile) await button(page, '代码').tap()
  for (const lang of ['c', 'cpp']) {
    await page.getByLabel('选择代码语言').selectOption(lang)
    await expect(page.locator('.cp__line.is-on')).toContainText('return;')
  }
})

test('重复值保留身份，Lomuto 用相同数据进入 JS，不自动覆盖已有草稿', async ({ page, isMobile }) => {
  const source = page.getByRole('textbox', { name: '代码编辑器' })
  await page.goto('/editor')
  await source.fill('let saved = 8')
  await page.goto('/algorithms/sort/quick-sort-lomuto')
  await openData(page)
  await page.getByLabel('输入演示数据').fill('2,2,2')
  await hit(button(page, '创建'), isMobile)
  await hit(button(page, '暂停'), isMobile)
  await expect(page.locator('.cv__origin')).toHaveText(['原0', '原1', '原2'])
  for (const label of await page.locator('.cv__origin').all())
    await expect(label).toBeInViewport({ ratio: 1 })
  if (isMobile) await button(page, '代码').tap()
  await hit(button(page, '用当前数据试 JS'), isMobile)
  await expect(page.getByRole('dialog')).toContainText('工作台数据')
  await hit(button(page, '切换示例'), isMobile)
  await expect(source).toHaveValue(/let arr = \[2, 2, 2\]/)
  const result = runCode(await source.inputValue())
  expect(result.error).toBeFalsy()
  expect(result.frames.find((f) => f.desc.startsWith('新建 k')).desc).toBe('新建 k = 2')
  await hit(button(page, '运行代码'), isMobile)
  await slider(page).press('End')
  await expect(page.locator('.ed__console')).toContainText('[2,2,2]')
})

test('编辑器空数组、多数组切换与回退', async ({ page, isMobile }) => {
  await page.goto('/editor')
  await page
    .getByRole('textbox', { name: '代码编辑器' })
    .fill('let q = []\nlet items = [8]\nq.push(8)\nq.pop()')
  await hit(button(page, '运行代码'), isMobile)
  await slider(page).press('End')
  const selector = page.getByLabel('观察数组')
  await expect(page.locator('.ed__noarr')).toContainText('q = []')
  await selector.selectOption('items')
  await expect(page.locator('.ed__canvas .cv__val')).toHaveText('8')
  await slider(page).press('Home')
  await expect(page.locator('.ed__noarr')).toContainText('空数组，长度 0')
  await expect(selector).toHaveCount(0)
})

test('编辑器展示链表改线前后，回退还原原链', async ({ page, isMobile }) => {
  await page.goto('/editor')
  await page
    .getByRole('textbox', { name: '代码编辑器' })
    .fill(
      'let head={val:1,next:{val:3,next:null}}\nlet node={val:2,next:head.next}\nhead.next=node',
    )
  await hit(button(page, '运行代码'), isMobile)
  await slider(page).press('End')
  await slider(page).press('ArrowLeft')
  await expect(page.locator('.cv--editor .cv__old-link')).toHaveCount(1)
  await expect(page.locator('.cv--editor .cv__link.is-changed')).toHaveCount(1)
  await expect(page.locator('.ed__delta')).toContainText('#1.next：#2(3) → #3(2)')
  await hit(button(page, '看字段'), isMobile)
  const chain = page.locator('.ed__objects div').first()
  await expect(chain).toContainText('原来 1 → 3 → null')
  await expect(chain.locator('strong')).toHaveText('1 → 2 → 3 → null')
  await slider(page).press('ArrowLeft')
  await expect(chain.locator('strong')).toHaveText('1 → 3 → null')
})

test('编辑器条件解释不重复执行副作用，分支和调用栈与实际语句一致', () => {
  const binary = runCode(samples.find((s) => s.id === 'binary').code)
  expect(binary.frames.some((f) => f.desc.includes('27 === 33 → false'))).toBeTruthy()
  const r = runCode('let i=0; function f(){if(i++ === 0){return i}} console.log(f(),i)')
  expect(r.output).toEqual(['1 1'])
  expect(r.frames.some((f) => f.stack.includes('f'))).toBeTruthy()
  const ok = runCode('if (true) { let a = 2 } else { let b = 3 }')
  expect(ok.frames.some((f) => f.desc.includes('跳过 else 分支'))).toBeTruthy()
  expect(runCode('using namespace std;').diagnostic.hint).toContain('JavaScript')
})
