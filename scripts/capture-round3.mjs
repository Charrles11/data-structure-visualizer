/**
 * Issue #24 双端截图：桌面 1366×768 + 手机触屏 360×640。
 * 每门课走「单步 → 回退 → 重看本步 → 代码切换」，全程无头离屏，不弹前台。
 */
import { chromium } from 'playwright'
import fs from 'node:fs/promises'
import path from 'node:path'

const OUT = 'C:/Users/19818/WorkBuddy/2026-09-11-11-55-29/deliverables/round3-shots'
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const BASE = 'http://127.0.0.1:5180'
await fs.mkdir(OUT, { recursive: true })

const courses = [
  { slug: 'list/link-no-head', key: '02-link-no-head', input: '1,999,2' },
  { slug: 'list/link-head-node', key: '04-link-head-node', input: '1,999,2' },
  { slug: 'stack/stack-bracket', key: '17-bracket', input: null },
  { slug: 'stack/stack-expression', key: '18-expression', input: null },
  { slug: 'sort/binary-insert-sort', key: '52-binary-insert', input: '1,2,3,4' },
  { slug: 'sort/shell-sort', key: '53-shell', input: '49,38,65,97,76,13,27,49' },
  { slug: 'sort/quick-sort', key: '55-quick', input: '2,2' },
]

const viewports = [
  { name: 'desktop', width: 1366, height: 768, touch: false },
  { name: 'mobile', width: 360, height: 640, touch: true },
]

const browser = await chromium.launch({
  headless: true, executablePath: EDGE,
  args: ['--disable-gpu', '--no-first-run', '--disable-dev-shm-usage'],
})
let shots = 0

for (const vp of viewports) {
  for (const course of courses) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.touch, hasTouch: vp.touch, deviceScaleFactor: 1,
    })
    const pg = await ctx.newPage()
    pg.setDefaultTimeout(10000)
    await pg.goto(`${BASE}/algorithms/${course.slug}`, { waitUntil: 'domcontentloaded' })
    await pg.waitForTimeout(900)

    // 自定义输入：找到输入框填入失败样例，再点创建
    if (course.input) {
      const dataInput = pg.getByLabel('输入演示数据')
      if (await dataInput.count()) {
        await dataInput.fill(course.input)
        const create = pg.getByRole('button', { name: /创建/ })
        if (await create.count()) await create.first().click()
        await pg.waitForTimeout(500)
      }
    }

    // 单步：点下一步两次
    const next = pg.getByRole('button', { name: '下一步' })
    if (await next.count()) {
      await next.first().click(); await pg.waitForTimeout(200)
      await next.first().click(); await pg.waitForTimeout(300)
    }
    await pg.screenshot({ path: path.join(OUT, `${course.key}-${vp.name}-step.png`) })
    shots += 1

    // 回退：点上一步一次，再截图（验证回退重放可用）
    const prev = pg.getByRole('button', { name: '上一步' })
    if (await prev.count()) { await prev.first().click(); await pg.waitForTimeout(250) }
    await pg.screenshot({ path: path.join(OUT, `${course.key}-${vp.name}-back.png`) })
    shots += 1

    // 代码切换：桌面直接切语言；手机端代码面板折叠，跳过并注明
    let codeSwitch = 'done'
    try {
      const lang = pg.getByLabel('选择代码语言')
      if (await lang.count() && await lang.first().isVisible()) {
        const opts = await lang.first().locator('option').allTextContents()
        if (opts.length >= 2) {
          await lang.first().selectOption({ index: 1 })
          await pg.waitForTimeout(250)
        }
      } else {
        codeSwitch = 'skipped-collapsed'
      }
    } catch {
      codeSwitch = 'skipped-collapsed'
    }
    await pg.screenshot({ path: path.join(OUT, `${course.key}-${vp.name}-code.png`) })
    shots += 1
    if (vp.touch) console.log(`  note - ${course.key} 手机端代码面板折叠，代码切换以桌面截图为准 (${codeSwitch})`)

    await ctx.close()
    console.log(`ok - ${vp.name} ${course.key}`)
  }
}

await browser.close()
const report = { generated: new Date().toISOString(), shots, viewport: viewports.map(v => `${v.name} ${v.width}x${v.height}`), courses: courses.map(c => c.key) }
await fs.writeFile(path.join(OUT, 'capture-report.json'), JSON.stringify(report, null, 2))
console.log(`DONE - ${shots} screenshots in ${OUT}`)
