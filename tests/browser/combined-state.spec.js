import { test, expect } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const data = (page) => button(page, '自定义数据').click()
const slider = (page) => page.locator('.pl .slider input')
const seek = (page, index) =>
  slider(page).evaluate((el, i) => {
    el.value = String(i)
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, index)
const track = 'sort/quick-sort-lomuto'
const open = (page, path) => page.goto('/algorithms/' + path)
const saved = (page, path) =>
  page.evaluate((key) => localStorage.getItem(key), 'tuzhan.progress.v1.' + path.split('/')[1])

for (const slug of ['tree-bst', 'tree-huffman']) {
  test(slug + ' · 树编辑后普通创建保留完整参数和轨迹', async ({ page }) => {
    const h = slug === 'tree-huffman'
    await open(page, 'tree/' + slug)
    await data(page)
    await button(page, '树编辑').click()
    await button(page, h ? '零权与等权' : '平衡形态').click()
    if (h) {
      for (const [i, label] of [...'甲乙丙丁'].entries())
        await page.getByLabel('字符' + (i + 1), { exact: true }).fill(label)
    } else await page.getByLabel('查找目标').fill('999')
    await button(page, '应用输入').click()
    await slider(page).press('End')
    const before = await page.locator('.wb__desc').textContent()
    await data(page)
    await button(page, '创建').click()
    await slider(page).press('End')
    await expect(page.locator('.wb__desc')).toHaveText(before)
    if (h) {
      const input = page.getByLabel('输入演示数据')
      await input.fill('1,2,3')
      await input.press('Enter')
      await expect(page.locator('#demo-data-error')).toContainText('字符')
      await expect(page.locator('.wb__desc')).toHaveText(before)
      await input.fill('1,2,3,4')
      await input.press('Enter')
      await slider(page).press('End')
      await data(page)
      await button(page, '编码表').click()
      await expect(page.locator('.hf tbody tr td:first-child')).toHaveText([...'甲乙丙丁'])
    } else await expect(page.locator('.wb__desc')).toContainText('未找到 999')
  })
}

for (const [path, start] of [
  [track, 15],
  ['list/linked-list-insert', 1],
]) {
  test(path + ' · 代码反查、退出预测、返回与主动继续分离', async ({ page, isMobile }) => {
    await open(page, path)
    await seek(page, start)
    const original = await saved(page, path)
    if (isMobile) await button(page, '代码').click()
    const last = page.locator('.cp__line[role=button]').last()
    await last.click()
    const back = button(page, '返回第 ' + (start + 1) + ' 帧')
    await expect(back).toBeVisible()
    expect(await saved(page, path)).toBe(original)
    await page.locator('.wb__predict').click()
    await button(page, '退出练习').click()
    await expect(back).toBeVisible()
    expect(await saved(page, path)).toBe(original)
    await back.click()
    await expect(slider(page)).toHaveValue(String(start))
    expect(await saved(page, path)).toBe(original)
    await last.click()
    await page.reload()
    await expect(slider(page)).toHaveValue(String(start))
    if (isMobile) await button(page, '代码').click()
    await last.click()
    await button(page, '上一步').click()
    await expect(back).toHaveCount(0)
    const cursor = await slider(page).inputValue()
    expect(Number(cursor)).not.toBe(start)
    expect(JSON.parse(await saved(page, path)).cursor).toBe(Number(cursor))
  })
}
test('数组编辑期间方向键和首尾键不修改正式进度，取消后恢复快捷键', async ({ page }) => {
  await open(page, track)
  await seek(page, 12)
  const original = await saved(page, track)
  await data(page)
  await button(page, '数组编辑').click()
  const sample = button(page, '逆序')
  await sample.click()
  for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) {
    await sample.press(key)
    await expect(slider(page)).toHaveValue('12')
  }
  await button(page, '取消').click()
  expect(await saved(page, track)).toBe(original)
  await page.keyboard.press('ArrowRight')
  await expect(slider(page)).toHaveValue('13')
})
for (const [slug, action] of [
  ['link-circular', '尾插'],
  ['link-circular-double', '插入'],
  ['link-static', '插入'],
]) {
  test(slug + ' · 切换删除不能隐藏未处理的新值', async ({ page }) => {
    await open(page, 'list/' + slug)
    await data(page)
    await button(page, '操作序列').click()
    await page.getByLabel('初始表').fill('1,2')
    await button(page, action).click()
    const value = page.getByLabel('新值', { exact: true })
    for (const n of ['7', '2147483648']) {
      await value.fill(n)
      await button(page, '添加操作').click()
    }
    await expect(page.locator('.list-ops [role=alert]')).toContainText('32 位整数')
    await button(page, '删除').click()
    await expect(button(page, '应用输入')).toBeDisabled()
    await expect(button(page, '添加操作')).toBeDisabled()
    await button(page, action).click()
    await expect(value).toHaveValue('2147483648')
    await value.fill('')
    await button(page, '删除').click()
    await button(page, '添加操作').click()
    await expect(button(page, '应用输入')).toBeEnabled()
  })
}
test('清空记录重置基础课程断点与数据，保留引导课存档', async ({ page }) => {
  await open(page, track)
  await seek(page, 5)
  const original = await saved(page, track)
  await page.goto('/')
  const card = page.locator('[data-lesson="bubble-sort"]')
  await card.click()
  await data(page)
  const input = page.getByLabel('输入演示数据')
  await input.fill('4,3,2,1')
  await button(page, '创建').click()
  await seek(page, 3)
  await page.locator('.wb__back').click()
  await page.locator('a[href="/practice"]:visible').first().click()
  await button(page, '清空全部').click()
  await button(page, '确认清空').click()
  await page.goBack()
  await expect(card).toContainText('未开始')
  await card.click()
  await expect(slider(page)).toHaveValue('0')
  await expect(input).not.toHaveValue('4,3,2,1')
  expect(await saved(page, track)).toBe(original)
})

test('长轨迹反查在三位数帧号和横竖屏下保留进度条与返回入口', async ({ page, isMobile }) => {
  await open(page, track)
  await data(page)
  await page.getByLabel('输入演示数据').fill(Array(16).fill('1').join(','))
  await button(page, '创建').click()
  await seek(page, 201)
  await data(page)
  if (isMobile) await button(page, '代码').click()
  await page.locator('.cp__line[role=button]').last().click()
  const back = button(page, '返回第 202 帧')
  for (const [width, height] of isMobile
    ? [
        [320, 568],
        [568, 320],
        [360, 640],
      ]
    : [
        [1280, 720],
        [1024, 640],
      ]) {
    await page.setViewportSize({ width, height })
    await expect(back).toBeInViewport({ ratio: 1 })
    await expect
      .poll(async () => (await slider(page).boundingBox())?.width)
      .toBeGreaterThanOrEqual(64)
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth,
      ),
    ).toBeLessThanOrEqual(1)
  }
  await back.click()
  await expect(slider(page)).toHaveValue('201')
})

test('跨标签页清空同步重置目录断点和打开的基础课，三门引导课仍可续学', async ({
  page,
  context,
}) => {
  const guided = ['graph/bfs', 'list/linked-list-insert', track]
  for (const path of guided) {
    await open(page, path)
    await button(page, '下一步').click()
    await expect(path === 'graph/bfs' ? page.locator('#step-cursor') : slider(page)).toHaveValue(
      '1',
    )
  }
  const other = await context.newPage()
  const clear = async () => {
    await button(other, '清空全部').click()
    await button(other, '确认清空').click()
  }
  await page.goto('/')
  const card = page.locator('[data-lesson="bubble-sort"]')
  const input = page.getByLabel('输入演示数据')
  const create = async () => {
    await data(page)
    await input.fill('4,3,2,1')
    await button(page, '创建').click()
    await seek(page, 3)
    await expect(slider(page)).toHaveValue('3')
  }
  await card.click()
  const initial = await input.inputValue()
  await create()
  await page.locator('.wb__back').click()
  await expect(card).toContainText('学习中')
  await other.goto('/practice')
  await button(other, '清空全部').click()
  await button(other, '取消').click()
  await card.click()
  await expect(slider(page)).toHaveValue('3')
  await expect(input).toHaveValue('4,3,2,1')
  await page.locator('.wb__back').click()
  await clear()
  await expect(card).toContainText('未开始')
  await card.click()
  await expect(slider(page)).toHaveValue('0')
  await expect(input).toHaveValue(initial)

  // 第二次清空时旧记录已经是 []，仍须通知另一页，防止离开工作台时写回。
  await create()
  await clear()
  await expect(slider(page)).toHaveValue('0')
  await expect(input).toHaveCount(1)
  await expect(input).toHaveValue(initial)
  await page.locator('.wb__back').click()
  await expect(card).toContainText('未开始')
  await card.click()
  await expect(slider(page)).toHaveValue('0')
  await expect(input).toHaveValue(initial)
  for (const path of guided) {
    await open(page, path)
    await expect(path === 'graph/bfs' ? page.locator('#step-cursor') : slider(page)).toHaveValue(
      '1',
    )
  }
})

test('跨标签页清空时编辑器移除失效的返回帧号，保留正在编写的 JS', async ({
  page,
  context,
  isMobile,
}) => {
  await open(page, 'sort/bubble-sort')
  const input = page.getByLabel('输入演示数据')
  const initial = await input.inputValue()
  await data(page)
  await input.fill('9,8,7,6,5,4,3,2,1')
  await button(page, '创建').click()
  await seek(page, 13)
  await data(page)
  if (isMobile) await button(page, '代码').click()
  await button(page, '用当前数据试 JS').click()
  const link = page.getByRole('link', { name: /返回课程/ })
  await expect(link).toContainText('第 14 帧')
  const draft = page.getByLabel('代码编辑器', { exact: true })
  await draft.fill('const pending = 123')
  const other = await context.newPage()
  await other.goto('/practice')
  await button(other, '清空全部').click()
  await button(other, '确认清空').click()
  await expect(link).toHaveText('← 返回课程')
  await expect(draft).toHaveValue('const pending = 123')
  await page.reload()
  await expect(link).toHaveText('← 返回课程')
  await expect(draft).toHaveValue('const pending = 123')
  await link.click()
  await expect(slider(page)).toHaveValue('0')
  await expect(input).toHaveValue(initial)
})
