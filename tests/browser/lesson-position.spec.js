import { test, expect } from '@playwright/test'
import { openData } from './open-data.js'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const frame = (page) => page.locator('.frame-jump input')
async function seek(page, n) {
  await page.locator('.pl .slider input').evaluate((el, index) => {
    el.value = String(index - 1)
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, n)
}
async function create(page, input) {
  await openData(page)
  await page.getByLabel('输入演示数据').fill(input)
  await button(page, '创建').click()
  await seek(page, 1)
  await button(page, '自定义数据').click()
}
const bubble = '/algorithms/sort/bubble-sort'
test('冒泡自定义数据第14帧进编辑器刷新后通过站内入口和浏览器后退均可原位返回', async ({
  page,
  isMobile,
}) => {
  await page.goto(bubble)
  const input = '9,8,7,6,5,4,3,2,1'
  await create(page, input)
  await seek(page, 14)
  const original = await page.locator('.wb__desc').textContent()
  for (const action of ['link', 'back', 'reload-link', 'reload-back']) {
    if (isMobile) await button(page, '代码').click()
    await button(page, '用当前数据试 JS').click()
    const link = page.getByRole('link', { name: /返回课程.*14/ })
    await expect(link).toBeVisible()
    await expect(page.getByText('JS 从头运行')).toBeVisible()
    if (action.startsWith('reload-')) {
      await page.reload()
      await expect(link).toBeVisible()
    }
    if (action.endsWith('back')) await page.goBack()
    else await link.click()
    await expect(frame(page)).toHaveValue('14')
    if (isMobile) await button(page, '画布').click()
    await expect(page.locator('.wb__desc')).toHaveText(original)
    await openData(page)
    await expect(page.getByLabel('输入演示数据')).toHaveValue(input)
    await button(page, '自定义数据').click()
    await expect(button(page, '播放')).toBeVisible()
  }
})
test('显式定位链接从 JS 返回时按链接恢复，不显示普通课程的帧号', async ({ page, isMobile }) => {
  await page.goto(bubble + '?step=4')
  await expect(frame(page)).toHaveValue('5')
  if (isMobile) await button(page, '代码').click()
  await button(page, '用当前数据试 JS').click()
  await page.getByRole('link', { name: '← 返回课程', exact: true }).click()
  await expect(frame(page)).toHaveValue('5')
})
test('BST 第7帧回目录再进，保留本次位置', async ({ page }) => {
  await page.goto('/algorithms/tree/tree-bst')
  await seek(page, 7)
  await page.locator('.wb__back').click()
  await page.locator('.catalog__course[data-lesson="tree-bst"]').click()
  await expect(frame(page)).toHaveValue('7')
})
test('KMP 退出预测恢复语言和原步骤', async ({ page, isMobile }) => {
  await page.goto('/algorithms/string/string-kmp')
  await seek(page, 6)
  if (isMobile) await button(page, '代码').click()
  await page.locator('.cp__lang').selectOption('cpp')
  await button(page, '预测练习').click()
  await page.locator('.guided-quiz').getByText('退出练习').click()
  await expect(frame(page)).toHaveValue('6')
  await expect(page.locator('.cp__lang')).toHaveValue('cpp')
})
test('精讲逐次比较，筛选与模式切换按事件往返', async ({ page, isMobile }) => {
  await page.goto(bubble)
  await create(page, '49,38,65,13,27')
  const mode = page.getByLabel('演示模式')
  await mode.selectOption('detail')
  await seek(page, 5)
  const desc = page.locator('.wb__desc')
  await expect(desc).toContainText('65 > 13 为 true')
  await expect(desc).toContainText('j=2')
  if (!isMobile) await expect(page.locator('.cp__line.is-on')).toContainText('if (A[j]')
  await mode.selectOption('fast')
  await expect(frame(page)).toHaveValue('2')
  await mode.selectOption('detail')
  await expect(frame(page)).toHaveValue('5')
  await button(page, '下一步').click()
  await expect(desc).toContainText('A[2] = 65 > A[3] = 13')
  const vars = await page.locator('.values').textContent()
  await button(page, '重看本步').click()
  await expect(page.locator('.values')).toHaveText(vars)
  await mode.selectOption('fast')
  await expect(frame(page)).toHaveValue('3')
  await mode.selectOption('detail')
  await expect(frame(page)).toHaveValue('6')
  if (!isMobile) {
    await button(page, '归位').click()
    const select = page.getByLabel('跳到关键步骤')
    await expect(select.locator('option').filter({ hasText: '交换' })).toHaveCount(0)
    await select.selectOption({ index: 1 })
    await expect(desc).toContainText('归位')
  }
})
test('保持精讲模式重新创建有序输入，7次比较、无交换、提前结束', async ({ page }) => {
  await page.goto(bubble)
  await page.getByLabel('演示模式').selectOption('detail')
  await create(page, '1,2,3,4,5,6,7,8')
  const desc = page.locator('.wb__desc')
  for (let i = 1; i <= 7; i++) {
    await seek(page, i + 1)
    await expect(desc).toContainText(i + ' > ' + (i + 1) + ' 为 false')
  }
  await seek(page, 10)
  await expect(desc).toContainText('提前结束')
  await seek(page, 11)
  await expect(desc).toContainText('共比较 7 次、交换 0 次')
  await create(page, '1,1,2')
  await seek(page, 2)
  await expect(desc).toContainText('相等时不交换')
})

test('引导刷新后退出临时地址，恢复冒泡自定义输入、精讲模式、代码语言和帧号', async ({
  page,
  isMobile,
}) => {
  await page.goto('/')
  await page.locator('[data-lesson="bubble-sort"]').click()
  const values = '9,8,7,6,5,4,3,2,1'
  await create(page, values)
  await page.getByLabel('演示模式').selectOption('detail')
  await seek(page, 14)
  if (isMobile) await button(page, '代码').click()
  await page.getByLabel('选择代码语言').selectOption('cpp')
  await button(page, '新手操作引导').click()
  await expect(page.getByRole('dialog', { name: '新手操作引导' })).toBeVisible()
  await page.reload()
  await expect(page).toHaveURL(bubble)
  await expect(frame(page)).toHaveValue('14')
  await expect(page.getByLabel('演示模式')).toHaveValue('detail')
  await expect(page.getByLabel('选择代码语言')).toHaveValue('cpp')
  await expect(page.getByLabel('输入演示数据')).toHaveValue(values)
  await page.goBack()
  await expect(page.locator('[data-lesson="bubble-sort"]')).toBeVisible()
})

for (const refresh of [true, false]) {
  test(
    'Lomuto 返回帧号与续学一致 · ' + (refresh ? '编辑器刷新' : '另一标签页推进课程'),
    async ({ page, context, isMobile }) => {
      const path = '/algorithms/sort/quick-sort-lomuto'
      await page.goto(path)
      await create(page, '3,1,2')
      await seek(page, 7)
      if (isMobile) await button(page, '代码').click()
      await button(page, '用当前数据试 JS').click()
      const link = page.getByRole('link', { name: /返回课程/ })
      await expect(link).toContainText('第 7 帧')
      const draft = page.getByLabel('代码编辑器', { exact: true })
      await draft.fill('const localDraft = 7')
      if (refresh) await page.reload()
      else {
        const other = await context.newPage()
        await other.goto(path)
        await expect(frame(other)).toHaveValue('7')
        await seek(other, 4)
        await expect(frame(other)).toHaveValue('4')
      }
      const expected = refresh ? '7' : '4'
      await expect(link).toContainText('第 ' + expected + ' 帧')
      await expect(draft).toHaveValue('const localDraft = 7')
      await link.click()
      await expect(frame(page)).toHaveValue(expected)
      await expect(page.getByLabel('输入演示数据')).toHaveValue('3,1,2')
    },
  )
}

for (const path of ['tree/tree-bst', 'sort/insert-sort']) {
  test(path + ' 新手引导刷新还原本课自定义输入和位置，清空后不复活', async ({ page }) => {
    const url = '/algorithms/' + path
    await page.goto(url)
    await create(page, '9,7,5,3,1')
    await seek(page, 4)
    const desc = await page.locator('.wb__desc').textContent()
    for (const clear of [false, true]) {
      await button(page, '新手操作引导').click()
      await expect(page.getByRole('dialog', { name: '新手操作引导' })).toBeVisible()
      if (clear)
        await page.evaluate(() => localStorage.setItem('tuzhan.basicLessonReset.v1', 'reset'))
      await page.reload()
      await expect(page).toHaveURL(url)
      await expect(frame(page)).toHaveValue(clear ? '1' : '4')
      if (!clear) await expect(page.locator('.wb__desc')).toHaveText(desc)
      await openData(page)
      const input = page.getByLabel('输入演示数据')
      if (clear) await expect(input).not.toHaveValue('9,7,5,3,1')
      else await expect(input).toHaveValue('9,7,5,3,1')
      await button(page, '自定义数据').click()
    }
  })
}
