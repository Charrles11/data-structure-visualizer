import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const heap = process.argv.includes('--heap')
const lesson = heap ? 'heap-sort' : 'linked-list-insert'
const cursor = heap ? 9 : 4
const rounds = process.argv.includes('--soak') ? 100 : 20
const server = await preview({
  preview: { host: '127.0.0.1', port: 5434, strictPort: true, open: false },
})
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL || undefined,
})
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
try {
  for (const mobile of [false, true]) {
    const options = {
      viewport: mobile ? { width: 360, height: 640 } : { width: 1366, height: 768 },
      isMobile: mobile,
      hasTouch: mobile,
    }
    const loads = []
    for (let i = 0; i < 3; i++) {
      const page = await browser.newPage(options)
      await page.goto(url)
      await page.waitForFunction(
        () => globalThis.document.querySelectorAll('.catalog__course').length === 60,
      )
      await page.waitForFunction(
        () => performance.getEntriesByName('first-contentful-paint').length,
      )
      loads.push(
        await page.evaluate(() => ({
          paint: performance.getEntriesByName('first-contentful-paint')[0].startTime,
          js: performance
            .getEntriesByType('resource')
            .filter((r) => r.name.endsWith('.js'))
            .reduce((a, r) => a + r.decodedBodySize, 0),
          nodes: globalThis.document.querySelectorAll('*').length,
        })),
      )
      await page.close()
    }
    const page = await browser.newPage(options)
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.location().url.endsWith('favicon.ico')) errors.push(m.text())
    })
    const cd = await page.context().newCDPSession(page)
    async function memory() {
      await page.evaluate(() =>
        Promise.allSettled(
          globalThis.document
            .getAnimations()
            .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime))
            .map((a) => a.finished),
        ),
      )
      await cd.send('HeapProfiler.collectGarbage')
      const { usedSize } = await cd.send('Runtime.getHeapUsage')
      const { nodes, jsEventListeners } = await cd.send('Memory.getDOMCounters')
      return { heapKB: Math.round(usedSize / 1024), nodes, listeners: jsEventListeners }
    }
    await page.goto(url)
    const home = page.locator(`[data-lesson="${lesson}"]`)
    const slider = page.locator('.pl input[type=range]')
    const samples = [],
      frames = []
    for (let round = 1; round <= rounds; round++) {
      await home.click()
      await slider.waitFor()
      const gaps = await page.evaluate(
        async ({ animate, heap, cursor }) => {
          const doc = globalThis.document
          const control = doc.querySelector('.pl')
          const next = control.querySelector('[aria-label="下一步"]')
          const back = control.querySelector('[aria-label="上一步"]')
          const range = control.querySelector('input[type=range]')
          const go = async (el) => {
            el.click()
            await Promise.resolve()
          }
          range.value = String(cursor)
          range.dispatchEvent(new Event('change', { bubbles: true }))
          await Promise.resolve()

          // 默认堆的第 10 帧已经建好堆，第 11 帧交换首尾，第 12 帧暂存下沉。
          const ids = (selector, key) =>
            [...doc.querySelectorAll(selector)].map((el) => el.dataset[key])
          function checkHeap(expected) {
            const tree = ids('[data-heap-id]', 'heapId')
            const bars = ids('[data-sort-item]', 'sortItem')
            if (
              tree.length !== expected.length ||
              new Set(tree).size !== tree.length ||
              tree.join() !== bars.join() ||
              tree.join() !== expected.join()
            )
              throw Error(`heap identity mismatch: ${tree} / ${bars} / ${expected}`)
          }
          const initial = heap ? ids('[data-heap-id]', 'heapId') : []
          const swapped = [...initial]
          if (heap) {
            if (initial.length !== 8) throw Error('missing heap elements')
            checkHeap(initial)
            swapped[0] = initial[7]
            swapped[7] = initial[0]
          }
          const times = []
          if (animate) {
            const frame = () => new Promise((resolve) => globalThis.requestAnimationFrame(resolve))
            await frame()
            const start = await frame()
            await go(next)
            if (!doc.querySelector('.wb__canvas').getAnimations({ subtree: true }).length)
              throw Error('missing motion')
            if (heap) {
              checkHeap(swapped)
              for (const selector of ['[data-heap-id]', '[data-sort-item]']) {
                const moving = [...doc.querySelectorAll(selector)].filter(
                  (el) => el.getAnimations().length,
                )
                if (
                  moving.length !== 2 ||
                  ![initial[0], initial[7]].every((id) =>
                    moving.some((el) => (el.dataset.heapId ?? el.dataset.sortItem) === id),
                  )
                )
                  throw Error('missing paired swap motion ' + selector)
              }
            }
            let last = start
            while (last - start < 600) {
              const t = await frame()
              times.push(t - last)
              last = t
            }
            await go(back)
          }
          for (let i = 0; i < 25; i++) {
            if (heap) {
              await go(next)
              checkHeap(swapped)
              await go(next)
              // 暂存堆顶，较大的左孩子上移。暂存元素不得同时留在两个视图中。
              checkHeap(swapped.slice(1))
              if (
                !doc.querySelector('.heap-node.is-empty[data-heap-index="1"]') ||
                !doc.querySelector('.cv__bar-slot')
              )
                throw Error('missing temporary hole')
              await go(back)
              await go(back)
              checkHeap(initial)
            } else {
              await go(back)
              await go(next)
            }
          }
          return times
        },
        { animate: round <= 5, heap, cursor },
      )
      frames.push(...gaps)
      assert.equal(await slider.inputValue(), String(cursor))
      await page
        .locator('.logo')
        .first()
        .evaluate((el) => el.click())
      await home.waitFor()
      if (round % 5 === 0) samples.push(await memory())
    }
    const before = await memory()
    await page
      .locator('a[href="/editor"]')
      .first()
      .evaluate((el) => el.click())
    await page
      .getByRole('textbox', { name: '代码编辑器' })
      .fill('let a = [1,2,3,4,5,6,7,8];\nfor(let i=0;i<400;i++){a[i%8]=i}')
    await page.getByRole('button', { name: '运行代码', exact: true }).click()
    await slider.waitFor()
    const max = await slider.getAttribute('max')
    const running = await memory()
    assert.ok(Number(max) > 750)
    await page
      .locator('.logo')
      .first()
      .evaluate((el) => el.click())
    await home.waitFor()
    const after = await memory()
    console.log(
      JSON.stringify({
        mobile,
        lesson,
        loads,
        rounds,
        medianFCP: median(loads.map((s) => s.paint)),
        samples,
        frames: frames.length,
        p95ms: frames.sort((a, b) => a - b)[Math.floor(frames.length * 0.95)],
        over50: frames.filter((t) => t > 50).length,
        before,
        max,
        running,
        after,
        errors: errors.slice(0, 2),
      }),
    )
    assert.equal(errors.length, 0)
    // 比较同一路由、同一停留点。给浏览器惰性初始化保留余量。
    const warm = samples[1]
    const end = samples.at(-1)
    assert.ok(end.listeners <= warm.listeners + 10, '回到首页后监听器持续增加')
    assert.ok(end.nodes <= warm.nodes + 100, '回到首页后 DOM 节点持续增加')
    await page.close()
  }
} finally {
  await browser.close()
  server.httpServer.close()
}
