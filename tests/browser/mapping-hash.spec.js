import { test, expect } from '@playwright/test'
import { openData } from './open-data.js'
const btn = (p, name) => p.getByRole('button', { name, exact: true })
const field = (p, name) => p.getByLabel(name, { exact: true })
const code = (p) => p.locator('.cp__line.is-on')
const desc = (p) => p.locator('.wb__desc')
const cell = (p, i, j) => btn(p, 'a[' + i + '][' + j + ']')
const apply = (p) => btn(p, '应用输入').click()
async function start(p, path) {
  await p.goto('/algorithms/' + path)
  await openData(p)
}
async function seek(p, n) {
  await p.locator('.pl .slider input').evaluate((el, i) => {
    el.value = i < 0 ? el.max : String(i)
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, n)
}
test('21 · 选择列优先与字节数，地址、切换与错误恢复', async ({ page: p }) => {
  await start(p, 'array/array-store')
  await cell(p, 1, 2).click()
  await field(p, '基址').fill('2000')
  await field(p, '字节数').selectOption('8')
  await field(p, '存储次序').selectOption('column')
  await apply(p)
  await expect(desc(p)).toContainText('2056')
  await expect(code(p)).toContainText('j * m + i')
  await btn(p, '下一步').click()
  await expect(desc(p)).toContainText('2048')
  await openData(p)
  await field(p, '基址').fill('-2')
  await apply(p)
  await expect(field(p, '基址')).toBeFocused()
  await btn(p, '取消').click()
  await expect(desc(p)).toContainText('2048')
})
test('22 · 镜像两格一槽，切课恢复', async ({ page: p }) => {
  await start(p, 'array/matrix-symmetric')
  const selected = cell(p, 1, 4)
  await selected.click()
  await selected.hover()
  await expect
    .poll(() =>
      selected.evaluate((el) => {
        const s = globalThis.getComputedStyle(el)
        return s.color !== s.backgroundColor
      }),
    )
    .toBe(true)
  await field(p, '元素值').fill('-99')
  await expect(cell(p, 4, 1)).toHaveText('-99')
  await apply(p)
  await expect(desc(p)).toContainText('k = 4*3/2 + 1 = 7')
  await expect(code(p)).toContainText('return B[j *')
  await expect(p.locator('.cv__val.is-on')).toHaveText(['-99', '-99', '-99'])
  await p.locator('.wb__back').click()
  await p.locator('.catalog__course[data-lesson="matrix-symmetric"]').click()
  await expect(desc(p)).toContainText('读出 -99')
  await openData(p)
  await expect(field(p, '元素值')).toHaveValue('-99')
})
test('23 · 切换三角方向保留编辑，公共常数统一写入', async ({ page: p }) => {
  await start(p, 'array/matrix-triangle')
  await cell(p, 2, 4).click()
  await field(p, '元素值').fill('-8')
  await field(p, '有效区域').selectOption('lower')
  await expect(cell(p, 4, 2)).toHaveText('-8')
  await field(p, '公共常数').fill('9')
  await expect(cell(p, 1, 3)).toHaveText('9')
  await apply(p)
  await expect(code(p)).toContainText('n * (n + 1) / 2')
  await expect(desc(p)).toContainText('B[10]')
  await openData(p)
  await cell(p, 4, 2).click()
  await apply(p)
  await expect(code(p)).toContainText('i * (i - 1) / 2 + j - 1')
  await expect(desc(p)).toContainText(' = 7，读出 -8')
})
test('24 · 带外只读，末格命中 13', async ({ page: p }) => {
  await start(p, 'array/matrix-tridiagonal')
  await cell(p, 1, 5).click()
  await expect(p.locator('.mat output')).toContainText('不占存储位')
  await expect(field(p, '元素值')).toHaveCount(0)
  await apply(p)
  await expect(code(p)).toContainText('return 0')
  await expect(p.locator('.cv__val.is-on')).toHaveText(['0'])
  await openData(p)
  await cell(p, 5, 5).click()
  await field(p, '元素值').fill('100')
  await apply(p)
  await expect(p.locator('.mat [role=alert]')).toContainText('B[13]')
  await field(p, '元素值').fill('0')
  await apply(p)
  await expect(desc(p)).toContainText(' = 13，读出 0')
  await expect(code(p)).toContainText('2 * i + j - 2')
})
for (const chain of [true, false]) {
  test((chain ? '49' : '50') + ' · 样例、重复、冲突动画及错误输入不丢帧', async ({ page: p }) => {
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await start(p, chain ? 'search/hash-chain' : 'search/hash-open')
    await btn(p, chain ? '同桶' : '满表').click()
    await btn(p, '创建').click()
    await btn(p, '暂停').click()
    await btn(p, '自定义数据').click()
    await seek(p, chain ? 2 : 3)
    await expect(code(p)).toContainText(chain ? 'HT[h] = q' : 'used[pos] = 1')
    await btn(p, '重看本步').evaluate((el) => el.click())
    await expect
      .poll(() =>
        p
          .locator('.cv [data-follow]')
          .first()
          .evaluate((el) => el.getAnimations().length),
      )
      .toBeGreaterThan(0)
    await seek(p, -1)
    await expect(desc(p)).toContainText(
      chain ? '存入 5 个，跳过重复 1 个' : '存入 8 个，跳过重复 1 个，表满未插入 1 个',
    )
    if (chain) await expect(p.locator('.cv__nodeVal')).toHaveText(['27', '20', '13', '6', '-1'])
    else await expect(p.locator('.cv__slotVal')).toHaveText([...'01234567'])
    await openData(p)
    await field(p, '键序列').fill('1,,2')
    await btn(p, '创建').click()
    await expect(field(p, '键序列')).toBeFocused()
    await expect(desc(p)).toContainText('跳过重复 1 个')
  })
}
