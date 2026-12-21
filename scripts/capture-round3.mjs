/**
 * Issue #24 双端截图：桌面 1366×768 + 手机触屏 360×640。
 * 每门课走「单步 → 回退 → 重看本步 → 代码切换」，全程无头离屏，不弹前台。
 */
import { chromium } from 'playwright'
import fs from 'node:fs/promises'
import path from 'node:path'

// 可移植：优先读环境变量，落不到就用脚本所在工程内的相对路径 / 系统默认 Edge。
// CAPTURE_OUT=截图目录  EDGE_PATH=Edge 可执行文件  LAB_BASE=服务地址
const OUT = process.env.CAPTURE_OUT
  ? path.resolve(process.env.CAPTURE_OUT)
  : path.resolve('deliverables/round3-shots')
const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const BASE = process.env.LAB_BASE || 'http://127.0.0.1:5180'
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
  headless: true,
  executablePath: EDGE,
  args: ['--disable-gpu', '--no-first-run', '--disable-dev-shm-usage'],
})
let shots = 0

for (const vp of viewports) {
  for (const course of courses) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.touch,
      hasTouch: vp.touch,
      deviceScaleFactor: 1,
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
      await next.first().click()
      await pg.waitForTimeout(200)
      await next.first().click()
      await pg.waitForTimeout(300)
    }
    await pg.screenshot({ path: path.join(OUT, `${course.key}-${vp.name}-step.png`) })
    shots += 1

    // 回退：点上一步一次，再截图（验证回退重放可用）
    const prev = pg.getByRole('button', { name: '上一步' })
    if (await prev.count()) {
      await prev.first().click()
      await pg.waitForTimeout(250)
    }
    await pg.screenshot({ path: path.join(OUT, `${course.key}-${vp.name}-back.png`) })
    shots += 1
    // B 第二轮建议：回退后再点一次下一步，确认回退可继续重放
    const nextAfterBack = pg.getByRole('button', { name: '下一步' })
    if (await nextAfterBack.count()) {
      await nextAfterBack.first().click()
      await pg.waitForTimeout(250)
    }

    // 代码切换：手机端先点「代码」按钮展开面板，再切语言（B 复核要求触屏端主动展开）
    // B 第二轮建议：切换后必须断言 select 的实际值，不能把没切换记成成功
    let codeSwitch = 'done'
    try {
      const lang = pg.getByLabel('选择代码语言')
      if (
        vp.touch &&
        !(await lang
          .first()
          .isVisible()
          .catch(() => false))
      ) {
        const codeBtn = pg.getByRole('button', { name: '代码', exact: true })
        if (await codeBtn.count()) {
          await codeBtn.first().click()
          await pg.waitForTimeout(250)
        }
      }
      if ((await lang.count()) && (await lang.first().isVisible())) {
        const selector = lang.first()
        const initial = await selector.inputValue()
        const target = await selector
          .locator('option')
          .evaluateAll(
            (options) => options.find((option) => !option.disabled && !option.selected)?.value,
          )
        if (target) {
          await selector.selectOption(target)
          if ((await selector.inputValue()) !== target) throw new Error('切换代码语言失败')
        } else if (initial !== 'cpp') throw new Error('缺少可用的 C++ 片段')
        if (!(await pg.locator('.cp__line.is-on').count())) throw new Error('代码高亮缺失')
      } else {
        codeSwitch = 'skipped-collapsed'
      }
    } catch (e) {
      codeSwitch = 'failed: ' + e.message
    }
    if (codeSwitch !== 'done')
      throw new Error(`${course.key} ${vp.name} 代码切换未生效 (${codeSwitch})`)
    await pg.screenshot({ path: path.join(OUT, `${course.key}-${vp.name}-code.png`) })
    shots += 1

    await ctx.close()
    console.log(`ok - ${vp.name} ${course.key}`)
  }
}

// B 第二轮建议：先写报告再关浏览器，避免关闭阶段停滞导致报告丢失
const report = {
  generated: new Date().toISOString(),
  shots,
  viewport: viewports.map((v) => `${v.name} ${v.width}x${v.height}`),
  courses: courses.map((c) => c.key),
}
await fs.writeFile(path.join(OUT, 'capture-report.json'), JSON.stringify(report, null, 2))
console.log(`REPORT - ${OUT}/capture-report.json`)
await browser.close()
console.log(`DONE - ${shots} screenshots in ${OUT}`)
