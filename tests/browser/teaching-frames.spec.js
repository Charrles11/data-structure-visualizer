import { expect, test } from '@playwright/test'

function lesson(page, mobile) {
  const controls = page.getByRole('group', { name: '播放控制' })
  const tab = async name => {
    if (mobile) await page.getByRole('button', { name, exact: true }).tap()
  }
  const step = async (name = '下一步') => {
    const button = controls.getByRole('button', { name, exact: true })
    if (mobile) await button.tap()
    else await button.click()
  }
  const code = async statement => {
    const active = page.locator('.cp__line.is-on')
    await expect(active).toContainText(statement)
    await expect.poll(() => active.evaluate(line => {
      const panel = line.closest('.cp__body')
      const top = panel.getBoundingClientRect().top
      const rect = line.getBoundingClientRect()
      return rect.top >= top && rect.bottom <= top + panel.clientHeight
    })).toBe(true)
  }
  return { step, tab, code }
}

test('KMP keeps the matching statement in view and realigns on fallback', async ({ page, isMobile }) => {
  await page.goto('/algorithms/string/string-kmp')
  const { step, tab, code } = lesson(page, isMobile)
  await step()
  await step()
  await tab('代码')
  await code('i++; j++;')
  await page.locator('.cp__body').evaluate(panel => { panel.scrollTop = 0 })
  await step()
  await code('i++; j++;')
  await page.getByLabel('选择代码语言').selectOption('cpp')
  await code('i++; j++;')
  await step()
  await step()
  await tab('画布')
  const matched = page.locator('rect[y="280"].is-ok')
  await expect(matched).toHaveCount(4)
  await step()
  await expect(page.locator('.cv__fail')).toContainText("S[4] = 'A' ≠ T[4] = 'C'")
  await expect(matched).toHaveCount(2)
  await expect(page.locator('rect[y="0"].is-on + text')).toHaveText('2')
  const x = y => page.locator(`rect[y="${y}"].is-on`).getAttribute('x')
  expect(await x(280)).toBe(await x(170))
  await tab('代码')
  await code('else j = next[j];')
  for (let i = 0; i < 3; i++) {
    await step()
    await code('i++; j++;')
  }
  await step()
  await code('return i - m;')
  await tab('画布')
  await expect(matched).toHaveCount(5)
  await expect(page.locator('.wb__desc')).toContainText('起点 2。共比较 8 次')
})

test('binary search excludes the midpoint and preserves success through replay', async ({ page, isMobile }) => {
  await page.goto('/algorithms/search/binary-search')
  const { step, tab, code } = lesson(page, isMobile)
  for (const [size, total, line] of [[5, 5, 'low = mid + 1;'], [3, 8, 'high = mid - 1;']]) {
    await step()
    await step()
    await expect(page.locator('.wb__desc')).toContainText(`排除 ${size} 个元素`)
    await expect(page.locator('.cv .is-excluded')).toHaveCount(total)
    await expect(page.locator('.cv__cell.is-on')).toHaveCount(0)
    await tab('代码')
    await code(line)
    await tab('画布')
  }
  await step()
  await step()
  await tab('代码')
  await code('return mid;')
  await step()
  await code('return mid;')
  await tab('画布')
  await expect(page.locator('.wb__desc')).toContainText('返回下标 5')
  await expect(page.locator('.cv__cell.is-on + .cv__val')).toHaveText('41')
  await step('上一步')
  await expect(page.locator('.wb__desc')).toContainText('命中下标 5')
})

test('row and column storage keep the same element at the computed address', async ({ page, isMobile }) => {
  await page.goto('/algorithms/array/array-store')
  const { step, tab, code } = lesson(page, isMobile)
  await step()
  for (const [value, address, formula] of [
    ['6', 1024, 'i * n + j'], ['11', 1044, 'i * n + j'], ['6', 1028, 'j * m + i'],
  ]) {
    await step()
    await expect(page.locator('.cv__val.is-on')).toHaveText([value, value])
    await expect(page.locator('.wb__desc')).toContainText(String(address))
    await tab('代码')
    await code('return base + (' + formula + ') * L;')
    await tab('画布')
  }
})

test('stack Pop retains the old slot outside the live stack and steps back cleanly', async ({ page, isMobile }) => {
  await page.goto('/algorithms/stack/stack-array')
  const { step, tab, code } = lesson(page, isMobile)
  await step()
  await step()
  await tab('代码')
  await code('S.data[++S.top] = x;')
  await step()
  await code('S.data[++S.top] = x;')
  await step()
  await step()
  await code('if (S.top == -1)')
  await step()
  await code('x = S.data[S.top--];')
  await step()
  await code('return true;')
  await tab('画布')
  await expect(page.locator('.wb__desc')).toContainText('x = 40，top = 2')
  await expect(page.locator('.is-excluded .cv__val')).toHaveText('40')
  const top = page.locator('.cv__cell.is-on + .cv__val')
  await expect(top).toHaveText('30')
  await step('上一步')
  await expect(top).toHaveText('30')
  await step('上一步')
  await expect(top).toHaveText('40')
  await expect(page.locator('.is-excluded')).toHaveCount(0)
})

for (const [slug, values] of [
  ['link-double-no-head', ['30', '20', '25', '10']],
  ['link-double-head', ['Ø', '30', '25', '20', '10']],
]) {
  test(slug + ' 双链表改线、语言切换、回退和尾插', async ({ page, isMobile }) => {
    await page.goto('/algorithms/list/' + slug)
    const { step, tab, code } = lesson(page, isMobile)
    const language = page.getByLabel('选择代码语言')
    const assignment = 's->next = p->next;'
    await step()
    await tab('代码')
    await code(assignment)
    await language.selectOption('cpp')
    await code(assignment)
    await step()
    await code(assignment)
    await tab('画布')
    await expect(page.locator('.cv__link.is-hot:not(.is-prior)')).toHaveCount(1)
    await step('上一步')
    await expect(page.locator('.cv__link.is-hot')).toHaveCount(0)
    await step()
    await tab('代码')
    await language.selectOption('c')
    for (const statement of ['p->next->prior = s;', 's->prior = p;', 'p->next = s;']) {
      await step()
      await code(statement)
    }
    await tab('画布')
    await expect(page.locator('[data-node-id] .cv__val')).toHaveText(values)
    await expect(page.locator('.cv__link.is-prior')).toHaveCount(values.length - 1)
    await expect(page.locator('.cv__link:not(.is-prior)')).toHaveCount(values.length - 1)

    await page.getByLabel('输入演示数据').fill('7')
    await page.getByRole('button', { name: '创建', exact: true }).click()
    await step()
    await step()
    await expect(page.locator('.wb__desc')).toContainText('跳过')
    await tab('代码')
    await code(assignment)
    await step()
    await code('s->prior = p;')
    await step()
    await code('p->next = s;')
    await tab('画布')
    await expect(page.locator('[data-node-id] .cv__val')).toHaveText([...values.filter(v => v === 'Ø'), '7', '25'])
  })
}

test('AVL records the first node, LL imbalance and reattached root', async ({ page, isMobile }) => {
  await page.goto('/algorithms/tree/tree-avl')
  const { step, tab, code } = lesson(page, isMobile)
  await step()
  const current = page.locator('.cv__node.is-on + .cv__val')
  await expect(current).toHaveText('30')
  await tab('代码')
  await code('return NewNode(key);')
  await step()
  await step()
  await code('UpdateHeight(T);')
  for (let i = 0; i < 4; i++) await step()
  await code('return Rebalance(T);')
  await tab('画布')
  await expect(page.locator('.wb__desc')).toContainText('LL 型失衡')
  await expect(current).toHaveText('30')
  await step()
  await expect(page.locator('.cv__val')).toHaveText(['20', '10', '30'])
  await expect(current).toHaveText('20')
  await tab('代码')
  await code('return B;')
  await step('上一步')
  await code('return Rebalance(T);')
})
