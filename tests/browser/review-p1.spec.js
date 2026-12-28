import { openData } from './open-data.js'
import { test, expect } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const controls = (page) => page.getByRole('group', { name: '播放控制' })
const goEnd = async (page) => controls(page).getByRole('slider').press('End')

test('编辑器的数组展开、动态键与稀疏数组按原生语义运行', async ({ page, isMobile }) => {
  await page.goto('/editor')
  const editor = page.getByRole('textbox', { name: '代码编辑器' })
  if (isMobile) await button(page, '代码').tap()
  await editor.fill(`const a=[3,1,2], b=[...a], key="A";
const dist={[key]:0}, sparse=[1,,3];
console.log(b.length,b[0],dist.A,dist.key,1 in sparse, Math.max(...a));
const m=new Map([["A",0]]), s=new Set(a);
console.log(m.get("A"),s.size,Array.from(s).length);`)
  await button(page, '运行代码').click()
  await goEnd(page)
  await expect(page.locator('.ed__log-line')).toHaveText([
    /^1\s*3 3 0 undefined false 3$/,
    /^2\s*0 3 3$/,
  ])
})

test('单独绘制稀疏数组时保留空槽和显式 undefined', async ({ page, isMobile }) => {
  await page.goto('/editor')
  if (isMobile) await button(page, '代码').tap()
  await page
    .getByRole('textbox', { name: '代码编辑器' })
    .fill('const a=[1,,undefined,3];console.log(1 in a,2 in a)')
  await button(page, '运行代码').click()
  await goEnd(page)
  await expect(page.locator('.cv__cell')).toHaveCount(4)
  await expect(page.locator('.cv__cell.is-blank')).toHaveCount(1)
  await expect(page.locator('.cv__val')).toHaveText(['1', 'undefined', '3'])
  await expect(page.locator('.ed__log-line')).toContainText('false true')
})

for (const [path, code] of [
  ['list/link-circular', 'pHead->next = first->next'],
  ['stack/queue-deque', 'return (D.rear - D.front'],
  ['sort/radix-sort', 'return;'],
]) {
  test(path + ' 末帧高亮真实语句，回退再前进可还原', async ({ page, isMobile }) => {
    await page.goto('/algorithms/' + path)
    await goEnd(page)
    if (isMobile) await button(page, '代码').tap()
    const line = page.locator('.cp__line.is-on')
    await expect(line).toContainText(code)
    const language = page.getByLabel('选择代码语言')
    await language.selectOption('cpp')
    await expect(line).toContainText(code)
    if (path !== 'stack/queue-deque') {
      await language.selectOption('c')
      await expect(line).toContainText(code)
    }
    await button(page, '上一步').click()
    await expect(line).not.toContainText(code)
    await button(page, '下一步').click()
    await expect(line).toContainText(code)
  })
}

for (const mode of ['blocked', 'quota', 'read-only']) {
  test('存储降级 ' + mode + ' 仍可演示、续学、恢复草稿与查看作答', async ({ page, isMobile }) => {
    await page.addInitScript((mode) => {
      if (mode === 'blocked')
        Object.defineProperty(globalThis, 'localStorage', {
          get() {
            throw new DOMException('denied', 'SecurityError')
          },
        })
      else
        Storage.prototype.setItem = () => {
          throw new DOMException(
            'denied',
            mode === 'quota' ? 'QuotaExceededError' : 'SecurityError',
          )
        }
    }, mode)
    await page.goto('/algorithms/list/linked-list-insert')
    await button(page, '下一步').click()
    await expect(page.locator('.storage-notice')).toBeVisible()
    await button(page, '知道了').click()
    const nav = page.getByRole('navigation', {
      name: isMobile ? '移动端导航' : '主导航',
      exact: true,
    })
    const open = (name) => nav.getByRole('link', { name, exact: true }).click()
    await open(isMobile ? '算法' : '算法可视化')
    await page.locator('.catalog__continue').click()
    await expect(controls(page).locator('output')).toHaveText('2 / 6')
    await open(isMobile ? '编辑器' : '自定义代码')
    const editor = page.getByRole('textbox', { name: '代码编辑器' })
    if (isMobile) await button(page, '代码').click()
    await editor.fill('console.log(123)')
    await open(isMobile ? '练习' : '练习与记录')
    await page.getByRole('link', { name: /BFS 出队预测/ }).click()
    await page.locator('.guided-quiz').getByRole('radio', { name: 'C', exact: true }).check()
    await button(page, '提交答案').click()
    await button(page, '关闭结果').click()
    await expect(page.locator('.pv__retry-title')).toContainText('BFS')
    await open(isMobile ? '编辑器' : '自定义代码')
    if (isMobile) await button(page, '代码').click()
    await expect(editor).toHaveValue('console.log(123)')
  })
}

test('长链表与九位整数可读，首尾可达且不撑开页面', async ({ page, isMobile }) => {
  const widths = isMobile ? [320, 360, 390, 640] : [1366]
  for (const [path, input, selector] of [
    ['list/link-no-head', '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16', '.cv__val'],
    [
      'sort/bubble-sort',
      '123456789,123456788,123456787,123456786,123456785,123456784,123456783,-123456782',
      '.cv__barnum',
    ],
  ]) {
    await page.goto('/algorithms/' + path)
    await openData(page)
    await page.getByLabel('输入演示数据').fill(input)
    await button(page, '创建').click()
    await goEnd(page)
    const viewport = page.locator('.wb__canvas-inner .cvw')
    for (const width of widths) {
      await page.setViewportSize({ width, height: isMobile ? (width === 640 ? 360 : 640) : 768 })
      await expect(viewport.locator(selector)).toHaveCount(input.split(',').length)
      const metrics = await viewport.evaluate((el, selector) => {
        const rect = el.getBoundingClientRect()
        const values = [...el.querySelectorAll(selector)]
        const end = el.querySelector('.cv__null') ?? values.at(-1)
        el.scrollLeft = el.scrollWidth
        const right = end.getBoundingClientRect().right
        el.scrollLeft = 0
        return {
          height: Math.min(...values.map((v) => v.getBoundingClientRect().height)),
          right: right - rect.right,
          left: values[0].getBoundingClientRect().left - rect.left,
          overflow: el.ownerDocument.documentElement.scrollWidth - globalThis.innerWidth,
        }
      }, selector)
      expect(metrics.height).toBeGreaterThanOrEqual(11)
      expect(metrics.right).toBeLessThanOrEqual(1)
      expect(metrics.left).toBeGreaterThanOrEqual(-1)
      expect(metrics.overflow).toBeLessThanOrEqual(1)
    }
  }
})

test('编辑器长数组在横竖屏能同时查看负数和双位下标', async ({ page, isMobile }) => {
  await page.goto('/editor')
  if (isMobile) await button(page, '代码').tap()
  await page
    .getByRole('textbox', { name: '代码编辑器' })
    .fill('const a=[1,2,3,4,5,6,7,8,9,10,-123456789,12];console.log(a[10])')
  await button(page, '运行代码').click()
  await goEnd(page)
  const viewport = page.locator('.ed__canvas .cvw')
  for (const width of isMobile ? [320, 360, 390, 640] : [1366]) {
    await page.setViewportSize({ width, height: isMobile ? (width === 640 ? 360 : 640) : 768 })
    await viewport.evaluate((el) => {
      el.scrollLeft = el.scrollWidth
    })
    const number = viewport.locator('.cv__val').nth(10)
    const label = viewport.locator('.cv__idx').nth(10)
    await expect(number).toHaveText('-123456789')
    await expect(label).toHaveText('10')
    await expect(number).toBeInViewport({ ratio: 1 })
    await expect(label).toBeInViewport({ ratio: 1 })
    await expect(controls(page)).toBeInViewport()
    if (isMobile) {
      const hint = page.locator('.ed__canvas .pan-hint')
      await expect(hint).toBeInViewport()
      const desc = await page.locator('.ed__desc').boundingBox()
      expect((await hint.boundingBox()).y).toBeGreaterThan(desc.y + desc.height)
    }
  }
})
