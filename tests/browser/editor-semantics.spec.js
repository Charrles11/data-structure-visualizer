import { expect, test } from '@playwright/test'

async function runSource(page, source, mobile) {
  const editor = page.getByRole('textbox', { name: '代码编辑器' })
  if (mobile) await page.getByRole('button', { name: '代码', exact: true }).tap()
  await editor.fill(source)
  const run = page.getByRole('button', { name: '运行代码' })
  if (mobile) await run.tap()
  else await run.click()
  return editor
}

async function expectOutput(page, output) {
  const controls = page.getByRole('group', { name: '播放控制' })
  await expect(page.getByRole('region', { name: '运行反馈' })).toHaveCount(0)
  await controls.getByRole('slider').press('End')
  await expect(page.locator('.ed__console')).toContainText(output)
}

test('for...of 能写入数组元素并逐轮执行循环体', async ({ page, isMobile }) => {
  await page.goto('/editor')
  await runSource(
    page,
    [
      'const data = [0,0,0];',
      'let i = 0, runs = 0;',
      'for (data[i++] of [1,2,3]) { runs++; }',
      'console.log(data, i, runs);',
    ].join('\n'),
    isMobile,
  )
  await expectOutput(page, '[1,2,3] 3 3')
})

test('逐帧调用使用函数声明处的绑定', async ({ page, isMobile }) => {
  await page.goto('/editor')
  await runSource(
    page,
    [
      'let x = 0;',
      'const arr = [0];',
      'function set() { arr[0] = ++x; }',
      '{ const x = 99; set(); }',
      'console.log(arr, x);',
    ].join('\n'),
    isMobile,
  )
  await expectOutput(page, '[1] 1')
})

test('回调里的 catch 参数可赋值，外层 const 保持原值', async ({ page, isMobile }) => {
  await page.goto('/editor')
  await runSource(
    page,
    [
      'const err = 1;',
      'const result = [0].map(() => {',
      '  try { throw 2; } catch (err) { err++; return err; }',
      '});',
      'console.log(result, err);',
    ].join('\n'),
    isMobile,
  )
  await expectOutput(page, '[3] 1')
})

test('捕获 throw undefined 时保留真实值和后续数组结果', async ({ page, isMobile }) => {
  await page.goto('/editor')
  await runSource(
    page,
    [
      'let a = [0];',
      'try { throw undefined; } catch (e) { a[0] = e === undefined ? 1 : 2; }',
      'console.log(a);',
    ].join('\n'),
    isMobile,
  )
  await expectOutput(page, '[1]')
  await expect(page.locator('.ed__console')).not.toContainText('[2]')
})

test('在声明前调用普通函数也能运行并显示更新后的数组', async ({ page, isMobile }) => {
  await page.goto('/editor')
  await runSource(
    page,
    ['let a = [0];', 'fill();', 'function fill() {', '  a[0] = 5;', '}', 'console.log(a);'].join(
      '\n',
    ),
    isMobile,
  )
  await expectOutput(page, '[5]')
})

test('非严格块声明运行后，编辑器能在块外调用该函数', async ({ page, isMobile }) => {
  await page.goto('/editor')
  await runSource(
    page,
    ['if (true) {', '  function f() { return 7; }', '}', 'console.log(f());'].join('\n'),
    isMobile,
  )
  await expectOutput(page, '7')
})

test('严格模式在块内仍可提前调用，块外没有函数绑定', async ({ page, isMobile }) => {
  await page.goto('/editor')
  await runSource(
    page,
    [
      '"use strict";',
      'const values = [];',
      '{',
      '  values.push(f());',
      '  function f() { return 7; }',
      '}',
      'console.log(values, typeof f);',
    ].join('\n'),
    isMobile,
  )
  await expectOutput(page, '[7] undefined')
})

test('const 解构写入报对应行并保留此前帧及成功草稿', async ({ page, isMobile }) => {
  await page.goto('/editor')
  const good = 'let x = 1;\n[x] = [2];\nconsole.log(x);'
  await runSource(page, good, isMobile)
  await expectOutput(page, '2')
  const editor = await runSource(
    page,
    ['const arr = [1];', 'const n = 1;', '[n] = [2];', 'arr.push(3);'].join('\n'),
    isMobile,
  )
  const feedback = page.getByRole('region', { name: '运行反馈' })
  await expect(feedback.getByRole('heading')).toHaveText(/运行错误.*第 3 行/)
  await expect(feedback).toContainText('const 声明的变量不能重新赋值')
  await feedback.getByRole('button', { name: '查看出错前一步' }).click()
  await expect(page.getByRole('group', { name: '播放控制' }).locator('output')).toHaveText('2 / 2')
  await feedback.getByRole('button', { name: '定位到代码' }).click()
  await expect(editor).toBeFocused()
  await page.getByRole('button', { name: '回到上次能运行的代码' }).click()
  await expect(editor).toHaveValue(good)
})
