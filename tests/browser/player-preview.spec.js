import { openData } from './open-data.js'
import { expect, test } from '@playwright/test'
import { createServer } from 'vite'

const tapOrClick = (locator, mobile) => (mobile ? locator.tap() : locator.click())

for (const entry of [
  {
    name: '工作台播放器设置面板（课程 03）',
    url: '/algorithms/list/linked-list-insert',
    details: '.pl__settings',
    panel: '.pl__settings-panel',
    stepNext: (page) =>
      page
        .getByRole('group', { name: '播放控制' })
        .getByRole('button', { name: '下一步', exact: true }),
    outside: (page) => page.locator('.wb__title'),
    output: (page) => page.getByRole('group', { name: '播放控制' }).locator('output'),
    initialOutput: '1 / 6',
  },
  {
    name: 'BFS 播放器设置面板',
    url: '/algorithms/graph/bfs',
    details: '.player-settings',
    panel: '.player-settings-content',
    stepNext: (page) => page.getByRole('button', { name: '下一步', exact: true }),
    outside: (page) => page.locator('h1'),
    output: (page) => page.locator('output[for="step-cursor"]'),
    initialOutput: '0 / 26',
  },
]) {
  test(`${entry.name}：外部点击、Esc、回到起点收起与焦点管理，改倍速/减少动画不收起`, async ({
    page,
    isMobile,
  }) => {
    await page.goto(entry.url)
    await tapOrClick(entry.stepNext(page), isMobile)

    const details = page.locator(entry.details)
    const summary = details.locator('summary')
    const panel = details.locator(entry.panel)
    const speed = panel.getByLabel('播放速度')
    const reduce = panel.getByRole('checkbox', { name: /减少动画/ })
    const reset = page.getByRole('button', { name: '回到起点', exact: true })

    // 1. 打开后改倍速、勾选减少动画：不收起且不抢焦点
    await tapOrClick(summary, isMobile)
    await expect(details).toHaveJSProperty('open', true)

    await speed.focus()
    await speed.selectOption('1.5')
    await expect(details).toHaveJSProperty('open', true)
    await expect(speed).toBeFocused()

    // 打开原生下拉框交互时按 Esc 不误关整个面板，再按一次 Esc 才关闭并回到设置按钮
    await speed.dispatchEvent('pointerdown')
    await page.keyboard.press('Escape')
    await expect(details).toHaveJSProperty('open', true)
    await page.keyboard.press('Escape')
    await expect(details).toHaveJSProperty('open', false)
    await expect(summary).toBeFocused()

    // 2. 重新打开，勾选减少动画不收起
    await tapOrClick(summary, isMobile)
    await expect(details).toHaveJSProperty('open', true)
    await reduce.check()
    await expect(details).toHaveJSProperty('open', true)
    await expect(reduce).toBeFocused()

    // 3. 点外部关闭，保留用户点击目标不抢焦点
    const outsideTarget = entry.outside(page)
    await tapOrClick(outsideTarget, isMobile)
    await expect(details).toHaveJSProperty('open', false)
    await expect(summary).not.toBeFocused()

    // 4. 点「回到起点」：收起面板、归零、焦点不落到 body
    await tapOrClick(summary, isMobile)
    await expect(details).toHaveJSProperty('open', true)
    await tapOrClick(reset, isMobile)
    await expect(details).toHaveJSProperty('open', false)
    await expect(entry.output(page)).toHaveText(entry.initialOutput)
    const activeTag = await page.evaluate(() => globalThis.document.activeElement?.tagName)
    expect(activeTag).not.toBe('BODY')
    await expect(summary).toBeFocused()
  })
}

test('课程 18 第 7、8、10、14 帧展开变量可读，空间不足时显示可点「还有变量 ↓」且不遮挡说明', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/stack/stack-expression')
  if (isMobile) {
    await page.getByRole('button', { name: /查看变量/ }).tap()
  }
  const slider = page.locator('.slider input')

  for (const frameNum of [7, 8, 10, 14]) {
    await slider.evaluate((el, idx) => {
      el.value = String(idx)
      el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
      el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
    }, frameNum - 1)

    await expect(page.getByRole('group', { name: '播放控制' }).locator('output')).toHaveText(
      `${frameNum} / 15`,
    )

    const metrics = await page.evaluate(() => {
      const pane = globalThis.document
        .querySelector('.wb__step')
        ?.closest('.wb__pane, #workbench-detail')
      const paneR = pane?.getBoundingClientRect()
      const values = globalThis.document.querySelector('.values')
      const valR = values?.getBoundingClientRect()
      const step = globalThis.document.querySelector('.wb__step')
      const stepR = step?.getBoundingClientRect()
      const items = values ? [...values.querySelectorAll('button:not(.values__more)')] : []
      const lastItemR = items.at(-1)?.getBoundingClientRect()
      const cue = globalThis.document.querySelector('.values__more')
      const cueR = cue?.getBoundingClientRect()
      const overlaps = (a, b) =>
        Boolean(
          a &&
          b &&
          a.width > 0 &&
          a.height > 0 &&
          b.width > 0 &&
          b.height > 0 &&
          a.left < b.right - 0.5 &&
          a.right > b.left + 0.5 &&
          a.top < b.bottom - 0.5 &&
          a.bottom > b.top + 0.5,
        )
      return {
        overflowPx: values ? Math.max(0, Math.round(values.scrollHeight - values.clientHeight)) : 0,
        lastClippedPx:
          lastItemR && valR ? Math.max(0, Math.round(lastItemR.bottom - valR.bottom)) : 0,
        stepInPane: Boolean(
          stepR && paneR && stepR.top >= paneR.top - 1 && stepR.bottom <= paneR.bottom + 1,
        ),
        cueVisible: Boolean(cue && cueR && cueR.height > 0 && cueR.width > 0),
        cueOverlapsStep: overlaps(cueR, stepR),
        cueOverlapsAnyItem: items.some((el) => overlaps(cueR, el.getBoundingClientRect())),
      }
    })

    expect(metrics.stepInPane, `第 ${frameNum} 帧步骤说明应完整在可视区内`).toBe(true)
    expect(metrics.cueOverlapsStep).toBe(false)
    expect(metrics.cueOverlapsAnyItem).toBe(false)

    if (isMobile) {
      if (metrics.overflowPx > 2) {
        expect(metrics.cueVisible, `第 ${frameNum} 帧变量溢出时应显示「还有变量 ↓」`).toBe(true)
      } else {
        expect(metrics.lastClippedPx, `第 ${frameNum} 帧末项不应被裁切`).toBeLessThanOrEqual(1)
      }
    } else {
      expect(metrics.overflowPx).toBe(0)
      expect(metrics.cueVisible).toBe(false)
    }
  }

  // 在窄屏受限高度下强制触发变量区内部滚动，验证「还有变量 ↓」可点且滚到底后隐藏
  if (isMobile) {
    await page.setViewportSize({ width: 360, height: 500 })
    const moreBtn = page.getByRole('button', { name: '还有变量 ↓' })
    await expect(moreBtn).toBeVisible()
    await moreBtn.tap()
    await expect
      .poll(() => page.locator('.values').evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0)
    await page.locator('.values').evaluate((el) => {
      el.scrollTop = el.scrollHeight
      el.dispatchEvent(new globalThis.Event('scroll'))
    })
    await expect(moreBtn).toBeHidden()
  }
})

test('回归课程 03 错序第 5、6 帧：变量收起和展开时，滚动提示都不盖住变化行', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/list/linked-list-insert')
  await openData(page)
  await page.getByLabel('插入方式').selectOption('wrong-order')
  const next = page
    .getByRole('group', { name: '播放控制' })
    .getByRole('button', { name: '下一步', exact: true })

  for (let i = 0; i < 4; i += 1) await tapOrClick(next, isMobile)

  for (const frameNum of [5, 6]) {
    if (frameNum === 6) await tapOrClick(next, isMobile)
    await expect(page.getByRole('group', { name: '播放控制' }).locator('output')).toHaveText(
      `${frameNum} / 6`,
    )

    for (const expand of isMobile ? [false, true] : [false]) {
      if (isMobile) {
        const toggle = page.getByRole('button', { name: expand ? /查看变量/ : /收起变量/ })
        if (await toggle.count()) await toggle.tap()
      }
      const check = await page.evaluate(() => {
        const diff = globalThis.document.querySelector('.wb__diff')
        const diffR = diff?.getBoundingClientRect()
        const cue = globalThis.document.querySelector('.wb__scroll-cue')
        const cueR = cue?.getBoundingClientRect()
        const overlaps = Boolean(
          diffR &&
          cueR &&
          cueR.width > 0 &&
          cueR.height > 0 &&
          diffR.left < cueR.right &&
          diffR.right > cueR.left &&
          diffR.top < cueR.bottom &&
          diffR.bottom > cueR.top,
        )
        return { hasDiff: Boolean(diffR && diffR.height > 0), overlaps }
      })
      expect(check.hasDiff).toBe(true)
      expect(check.overlaps, `第 ${frameNum} 帧（展开=${expand}）滚动提示不能盖住变化行`).toBe(
        false,
      )
    }
  }
})

async function snapshotStorage(page) {
  return page.evaluate(() => {
    const out = {}
    for (let i = 0; i < globalThis.localStorage.length; i += 1) {
      const key = globalThis.localStorage.key(i)
      out[key] = globalThis.localStorage.getItem(key)
    }
    return out
  })
}

async function scrubInput(slider, value) {
  await slider.evaluate((el, next) => {
    el.value = String(next)
    el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
  }, value)
}

async function commitInput(slider, value) {
  await slider.evaluate((el, next) => {
    el.value = String(next)
    el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
  }, value)
}

for (const entry of [
  {
    name: 'BFS',
    url: '/algorithms/graph/bfs',
    offset: 0,
    slider: (page) => page.locator('#step-cursor'),
    output: (page) => page.locator('output[for="step-cursor"]'),
  },
  {
    name: '无头单链表插入',
    url: '/algorithms/list/linked-list-insert',
    offset: 1,
    slider: (page) => page.locator('.slider input'),
    output: (page) => page.getByRole('group', { name: '播放控制' }).locator('output'),
  },
  {
    name: 'Lomuto 快排',
    url: '/algorithms/sort/quick-sort-lomuto',
    offset: 1,
    slider: (page) => page.locator('.slider input'),
    output: (page) => page.getByRole('group', { name: '播放控制' }).locator('output'),
  },
  {
    name: '自定义代码冒泡示例',
    url: '/editor',
    offset: 1,
    prepare: async (page, isMobile) => {
      await tapOrClick(page.getByRole('button', { name: '运行代码' }), isMobile)
      await expect(page.locator('.slider input')).toBeVisible()
    },
    slider: (page) => page.locator('.slider input'),
    output: (page) => page.getByRole('group', { name: '播放控制' }).locator('output'),
  },
]) {
  test(`四入口拖动预览、反向拖动、不写存档、松手提交：${entry.name}`, async ({
    page,
    isMobile,
  }) => {
    await page.goto(entry.url)
    if (entry.prepare) await entry.prepare(page, isMobile)

    const slider = entry.slider(page)
    const output = entry.output(page)
    await expect(slider).toBeVisible()

    const max = Number(await slider.getAttribute('max'))
    expect(max).toBeGreaterThanOrEqual(4)
    const target80 = Math.max(2, Math.round(max * 0.8))
    const target30 = Math.max(1, Math.round(max * 0.3))
    const beforeStorage = await snapshotStorage(page)

    // 校验触控防误拖属性
    const touchAction = await slider.evaluate((el) => globalThis.getComputedStyle(el).touchAction)
    expect(touchAction).toContain('pan-y')

    // 按住滑块 -> 拖到约 80% -> 反向拖到约 30%
    await slider.dispatchEvent('pointerdown')
    await scrubInput(slider, target80)
    const expected80 = `${target80 + entry.offset} / ${max + entry.offset}`
    await expect(output).toHaveText(expected80)

    const bubbleAt80 = await page.evaluate(() => {
      const b = globalThis.document.querySelector('.slider .preview')
      const r = b?.getBoundingClientRect()
      return r
        ? {
            left: r.left,
            right: r.right,
            text: b.textContent?.trim() || '',
            inViewport: r.left >= 0 && r.right <= globalThis.window.innerWidth + 1 && r.top >= 0,
          }
        : null
    })
    expect(bubbleAt80).not.toBeNull()
    expect(bubbleAt80.inViewport).toBe(true)
    expect(bubbleAt80.text.length).toBeGreaterThan(6)

    // 反向拖到 30%
    await scrubInput(slider, target30)
    const expected30 = `${target30 + entry.offset} / ${max + entry.offset}`
    await expect(output).toHaveText(expected30)

    const bubbleAt30 = await page.evaluate(() => {
      const r = globalThis.document.querySelector('.slider .preview')?.getBoundingClientRect()
      return r ? { left: r.left, right: r.right } : null
    })
    expect(bubbleAt30).not.toBeNull()
    // 气泡随滑块左移（在宽度足够追踪的视口下，30% 应位于 80% 左侧或不超出视口）
    if (!isMobile) {
      expect(bubbleAt30.left).toBeLessThan(bubbleAt80.left)
    }

    // 松手前 localStorage 不变
    expect(await snapshotStorage(page)).toEqual(beforeStorage)

    // 松手提交到 target30
    await commitInput(slider, target30)
    await expect(output).toHaveText(expected30)
    await expect(page.locator('.slider .preview')).toHaveCount(0)
  })
}

test('拖动中按 Esc 与 pointercancel 取消预览，计数恢复、存档不变、补发 change 不误提交', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/graph/bfs')
  await tapOrClick(page.getByRole('button', { name: '下一步', exact: true }), isMobile)
  const slider = page.locator('#step-cursor')
  const output = page.locator('output[for="step-cursor"]')
  await expect(output).toHaveText('1 / 26')
  const saved = await snapshotStorage(page)

  // 1. Esc 取消
  await slider.focus()
  await slider.dispatchEvent('pointerdown')
  await scrubInput(slider, 18)
  await expect(output).toHaveText('18 / 26')
  await page.keyboard.press('Escape')
  await expect(output).toHaveText('1 / 26')
  // 取消后浏览器补发 change 不能变成提交
  await commitInput(slider, 18)
  await expect(output).toHaveText('1 / 26')
  expect(await snapshotStorage(page)).toEqual(saved)

  // 2. pointercancel 取消
  await slider.dispatchEvent('pointerdown')
  await scrubInput(slider, 20)
  await expect(output).toHaveText('20 / 26')
  await slider.dispatchEvent('pointercancel')
  await expect(output).toHaveText('1 / 26')
  await commitInput(slider, 20)
  await expect(output).toHaveText('1 / 26')
  expect(await snapshotStorage(page)).toEqual(saved)
})

test('预测题未提交时，滑块拖到最右也不超过检查点，计数与 aria-valuetext 不剧透', async ({
  page,
  isMobile,
}) => {
  await page.goto('/algorithms/graph/bfs')
  await tapOrClick(page.getByRole('button', { name: '出队预测' }), isMobile)
  const slider = page.locator('#step-cursor')
  const output = page.locator('output[for="step-cursor"]')
  const reach = Number(await slider.getAttribute('max'))
  expect(reach).toBeLessThan(26)

  await slider.dispatchEvent('pointerdown')
  await scrubInput(slider, reach + 10)
  await expect(output).toHaveText(`${reach} / ${reach}`)
  const ariaText = await slider.getAttribute('aria-valuetext')
  expect(ariaText).toContain(`第 ${reach} / ${reach} 步`)
  await slider.dispatchEvent('pointercancel')
})

test('极窄屏 320×568 与横屏 640×360 下气泡和设置面板均不超出屏幕', async ({ page, isMobile }) => {
  test.skip(!isMobile, '仅在移动端视口验证 320×568 与 640×360 边缘避让')
  await page.goto('/algorithms/list/linked-list-insert')
  const slider = page.locator('.slider input')
  const summary = page.locator('.pl__settings summary')
  const max = Number(await slider.getAttribute('max'))

  for (const vp of [
    { width: 320, height: 568 },
    { width: 640, height: 360 },
  ]) {
    await page.setViewportSize(vp)
    // 左端、中段、右端预览气泡均不越界
    for (const pos of [0, Math.floor(max / 2), max]) {
      await slider.dispatchEvent('pointerdown')
      await scrubInput(slider, pos)
      await expect(page.locator('.slider .preview')).toBeVisible()
      const rect = await page.evaluate(() => {
        const r = globalThis.document.querySelector('.slider .preview')?.getBoundingClientRect()
        return r
          ? {
              left: r.left,
              right: r.right,
              top: r.top,
              bottom: r.bottom,
              w: globalThis.window.innerWidth,
              h: globalThis.window.innerHeight,
            }
          : null
      })
      expect(rect.left, `${vp.width}×${vp.height} pos=${pos} 左边不越界`).toBeGreaterThanOrEqual(0)
      expect(rect.right, `${vp.width}×${vp.height} pos=${pos} 右边不越界`).toBeLessThanOrEqual(
        rect.w + 1,
      )
      expect(rect.top, `${vp.width}×${vp.height} pos=${pos} 顶部不越界`).toBeGreaterThanOrEqual(0)
      await slider.dispatchEvent('pointercancel')
    }

    // 设置面板不越界
    await summary.tap()
    const panelRect = await page.evaluate(() => {
      const r = globalThis.document.querySelector('.pl__settings-panel')?.getBoundingClientRect()
      return r
        ? {
            left: r.left,
            right: r.right,
            top: r.top,
            bottom: r.bottom,
            w: globalThis.window.innerWidth,
            h: globalThis.window.innerHeight,
          }
        : null
    })
    expect(panelRect.left).toBeGreaterThanOrEqual(0)
    expect(panelRect.right).toBeLessThanOrEqual(panelRect.w + 1)
    expect(panelRect.top).toBeGreaterThanOrEqual(0)
    expect(panelRect.bottom).toBeLessThanOrEqual(panelRect.h + 1)
    await page.keyboard.press('Escape')
  }
})

test('直接验证 StepSlider / PlayerControls / BfsPlayer 组件事件次数与先后顺序', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, '组件事件时序验证在 desktop 运行一次即可')

  const harnessPath = '/__player_event_harness__.html'
  const harnessPlugin = {
    name: 'player-event-harness',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url === harnessPath) {
          const rawHtml = `<!doctype html><html><body><div id="app"></div><script type="module">
import { createApp, h, ref } from 'vue'
import { createPinia } from 'pinia'
import StepSlider from '/src/components/StepSlider.vue'
import PlayerControls from '/src/components/PlayerControls.vue'
import BfsPlayer from '/src/components/BfsPlayer.vue'
import { usePlayerStore } from '/src/stores/player.js'

const events = []
window.__events = events
window.__resetEvents = () => { events.length = 0 }

const cursor = ref(2)
const max = ref(10)
const bfsCursor = ref(1)
const bfsReach = ref(6)
const bfsSpeed = ref(1)
const showSlider = ref(true)

const pinia = createPinia()
const app = createApp({
  setup() {
    const store = usePlayerStore()
    store.loadFrames(
      Array.from({ length: 8 }, (_, i) => ({ line: i, desc: '帧 ' + (i + 1), state: { kind: 'array', arr: [i] } })),
      ['line0'],
      'demo',
      [1],
    )
    store.seek(2)
    let seekCalls = 0
    const origSeek = store.seek.bind(store)
    store.seek = (i) => { seekCalls += 1; return origSeek(i) }
    window.__seekCalls = () => seekCalls
    window.__resetSeekCalls = () => { seekCalls = 0 }
    window.__setProps = (next) => {
      if (next.cursor !== undefined) cursor.value = next.cursor
      if (next.max !== undefined) max.value = next.max
      if (next.showSlider !== undefined) showSlider.value = next.showSlider
    }

    return () => h('div', [
      showSlider.value
        ? h('div', { id: 'raw-wrap' }, [
            h(StepSlider, {
              label: 'raw',
              cursor: cursor.value,
              max: max.value,
              offset: 1,
              format: (i) => '步 ' + i,
              onPause: () => events.push(['raw:pause']),
              onPreview: (i) => events.push(['raw:preview', i]),
              onCommit: (i) => {
                events.push(['raw:commit', i])
                cursor.value = i
              },
              onCancel: () => events.push(['raw:cancel']),
            }),
          ])
        : null,
      h('div', { id: 'pc-wrap' }, [
        h(PlayerControls, {
          docked: true,
          onPreview: (i) => events.push(['pc:preview', i]),
          onCancel: () => events.push(['pc:cancel']),
          onCommit: (i) => events.push(['pc:commit', i]),
        }),
      ]),
      h('div', { id: 'bfs-wrap' }, [
        h(BfsPlayer, {
          cursor: bfsCursor.value,
          last: 12,
          reach: bfsReach.value,
          format: (i) => 'BFS ' + i,
          playing: false,
          canReplay: true,
          reducedMotion: false,
          systemReducedMotion: false,
          marks: [],
          milestones: [],
          speed: bfsSpeed.value,
          'onUpdate:speed': (v) => { bfsSpeed.value = v },
          onPause: () => events.push(['bfs:pause']),
          onPreview: (i) => events.push(['bfs:preview', i]),
          onJump: (i) => {
            events.push(['bfs:jump', i])
            bfsCursor.value = i
          },
          onCancel: () => events.push(['bfs:cancel']),
        }),
      ]),
    ])
  },
})
app.use(pinia)
app.mount('#app')
window.__unmountAll = () => app.unmount()
</script></body></html>`
          const html = await server.transformIndexHtml(req.url, rawHtml)
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(html)
          return
        }
        next()
      })
    },
  }

  const server = await createServer({
    root: process.cwd(),
    logLevel: 'silent',
    server: { port: 0, strictPort: false },
    plugins: [harnessPlugin],
  })
  await server.listen()
  const { port } = server.httpServer.address()

  try {
    await page.goto(`http://127.0.0.1:${port}${harnessPath}`)
    const raw = page.locator('#raw-wrap input[type="range"]')
    await expect(raw).toBeVisible()

    // 1. 同一动画帧内连续多次 input 合并成最多一次 preview（仅发最新值），同位置重复不重发
    await page.evaluate(() => globalThis.window.__resetEvents())
    await page.evaluate(() => {
      const el = globalThis.document.querySelector('#raw-wrap input')
      el.dispatchEvent(new globalThis.Event('pointerdown', { bubbles: true }))
      for (const v of [4, 6, 8]) {
        el.value = String(v)
        el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
      }
    })
    await page.waitForTimeout(50)
    // 相同位置 8 再发一次 input，不能重复触发 preview
    await scrubInput(raw, 8)
    await page.waitForTimeout(50)
    const burst = await page.evaluate(() => [...globalThis.window.__events])
    expect(burst).toEqual([['raw:pause'], ['raw:preview', 8]])

    // 2. 拖动后松手（change）：先清待执行 rAF 再发一次 commit；commit 后不再冒 preview；正常松手后 blur 不发 cancel
    await page.evaluate(() => globalThis.window.__resetEvents())
    await page.evaluate(() => {
      const el = globalThis.document.querySelector('#raw-wrap input')
      el.value = '9'
      el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
      el.value = '9'
      el.dispatchEvent(new globalThis.Event('change', { bubbles: true }))
      el.dispatchEvent(new globalThis.Event('blur'))
    })
    await page.waitForTimeout(50)
    expect(await page.evaluate(() => [...globalThis.window.__events])).toEqual([['raw:commit', 9]])

    // 3. 发过 preview 后按 Esc：发且仅发一次 cancel，随后补发 change 不提交；再次 blur 不重复 cancel
    await page.evaluate(() => globalThis.window.__resetEvents())
    await raw.focus()
    await raw.dispatchEvent('pointerdown')
    await scrubInput(raw, 3)
    await page.waitForTimeout(50)
    await page.keyboard.press('Escape')
    await commitInput(raw, 3)
    await raw.evaluate((el) => el.dispatchEvent(new globalThis.Event('blur')))
    await page.waitForTimeout(50)
    expect(await page.evaluate(() => [...globalThis.window.__events])).toEqual([
      ['raw:pause'],
      ['raw:preview', 3],
      ['raw:cancel'],
    ])

    // 4. 未发过 preview 时（同步 Esc 取消 rAF）：不发 cancel
    await page.evaluate(() => globalThis.window.__resetEvents())
    await page.evaluate(() => {
      const el = globalThis.document.querySelector('#raw-wrap input')
      el.dispatchEvent(new globalThis.Event('pointerdown', { bubbles: true }))
      el.value = '5'
      el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
      el.dispatchEvent(new globalThis.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    await page.waitForTimeout(50)
    expect(await page.evaluate(() => [...globalThis.window.__events])).toEqual([['raw:pause']])

    // 5. 切课（cursor 或 max 变化）时取消已发出的 preview
    await page.evaluate(() => globalThis.window.__resetEvents())
    await raw.dispatchEvent('pointerdown')
    await scrubInput(raw, 4)
    await page.waitForTimeout(50)
    await page.evaluate(() => globalThis.window.__setProps({ max: 6 }))
    await page.waitForTimeout(50)
    expect(await page.evaluate(() => [...globalThis.window.__events])).toEqual([
      ['raw:pause'],
      ['raw:preview', 4],
      ['raw:cancel'],
    ])

    // 6. PlayerControls 转发 preview / cancel，预览期间不调用 player.seek
    await page.evaluate(() => {
      globalThis.window.__resetEvents()
      globalThis.window.__resetSeekCalls()
    })
    const pcSlider = page.locator('#pc-wrap input[type="range"]')
    await pcSlider.dispatchEvent('pointerdown')
    await scrubInput(pcSlider, 5)
    await page.waitForTimeout(50)
    expect(await page.evaluate(() => globalThis.window.__seekCalls())).toBe(0)
    expect(await page.locator('#pc-wrap output').textContent()).toBe('6 / 8')
    await pcSlider.dispatchEvent('pointercancel')
    await page.waitForTimeout(50)
    expect(await page.locator('#pc-wrap output').textContent()).toBe('3 / 8')
    expect(await page.evaluate(() => [...globalThis.window.__events])).toEqual([
      ['pc:preview', 5],
      ['pc:cancel'],
    ])

    // 7. 真实鼠标拖走再拖回起始帧后松手：游标没变，页面也必须收到 commit 才能退出预览
    await page.evaluate(() => globalThis.window.__resetEvents())
    const box = await pcSlider.boundingBox()
    const at = (index) => box.x + 8 + (index / 7) * (box.width - 16)
    const midY = box.y + box.height / 2
    await page.mouse.move(at(2), midY)
    await page.mouse.down()
    await page.mouse.move(at(6), midY, { steps: 4 })
    await expect(page.locator('#pc-wrap output')).toHaveText('7 / 8')
    await page.mouse.move(at(2), midY, { steps: 4 })
    await expect(page.locator('#pc-wrap output')).toHaveText('3 / 8')
    await page.mouse.up()
    await expect(page.locator('#pc-wrap .preview')).toHaveCount(0)
    const returned = await page.evaluate(() => [...globalThis.window.__events])
    expect(returned.at(-1)).toEqual(['pc:commit', 2])
    expect(returned.filter(([name]) => name === 'pc:commit')).toHaveLength(1)
    expect(returned.some(([name]) => name === 'pc:cancel')).toBe(false)
    // 8. BfsPlayer 转发 preview / cancel 且严格不超过检查点 reach=6
    await page.evaluate(() => globalThis.window.__resetEvents())
    const bfsSlider = page.locator('#bfs-wrap input[type="range"]')
    await bfsSlider.dispatchEvent('pointerdown')
    await scrubInput(bfsSlider, 11)
    await page.waitForTimeout(50)
    expect(await page.locator('#bfs-wrap output').textContent()).toBe('6 / 6')
    await bfsSlider.dispatchEvent('pointercancel')
    await page.waitForTimeout(50)
    expect(await page.locator('#bfs-wrap output').textContent()).toBe('1 / 6')
    expect(await page.evaluate(() => [...globalThis.window.__events])).toEqual([
      ['bfs:pause'],
      ['bfs:preview', 6],
      ['bfs:cancel'],
    ])

    // 9. 组件卸载时若发过 preview，清 rAF 并补发一次 cancel
    await page.evaluate(() => globalThis.window.__resetEvents())
    await raw.dispatchEvent('pointerdown')
    await scrubInput(raw, 2)
    await page.waitForTimeout(50)
    await page.evaluate(() => globalThis.window.__setProps({ showSlider: false }))
    await page.waitForTimeout(50)
    expect(await page.evaluate(() => [...globalThis.window.__events])).toEqual([
      ['raw:pause'],
      ['raw:preview', 2],
      ['raw:cancel'],
    ])
  } finally {
    await server.close()
  }
})

test('编辑器连续拖过个位数帧后，轨道宽度和同一落点保持不变', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/editor')
  await page.getByRole('button', { name: '运行代码', exact: true }).click()
  const slider = page.locator('.pl__timeline input[type=range]')
  const output = page.locator('.pl__timeline output')
  await expect(slider).toBeVisible()
  await page.evaluate(() => globalThis.document.fonts.ready.then(() => true))
  const box = await slider.boundingBox()
  const y = box.y + box.height / 2
  const start = box.x + 8
  const end = start + (box.width - 16) * 0.8
  const drag = async (steps) => {
    await page.mouse.move(start, y)
    await page.mouse.down()
    await page.mouse.move(end, y, { steps })
    const text = await output.innerText()
    const width = (await slider.boundingBox()).width
    await page.mouse.up()
    await expect(output).toHaveText(text)
    return { text, width }
  }
  const direct = await drag(1)
  expect(direct.text).not.toMatch(/^1 \/ /)
  await slider.press('Home')
  await expect(output).toHaveText(/^1 \/ /)
  const gradual = await drag(5)
  expect(gradual.text).toBe(direct.text)
  expect(gradual.width).toBeCloseTo(box.width, 1)
})

for (const scenario of ['直接展开', '切帧往返', '缩短视口']) {
  test('表达式矮屏原位触摸 · ' + scenario + '后提示整行可见且可点', async ({ page, isMobile }) => {
    test.skip(!isMobile, '使用触屏原位点击')
    for (const width of [320, 360]) {
      await page.setViewportSize({ width, height: scenario === '缩短视口' ? 640 : 500 })
      await page.emulateMedia({ reducedMotion: width === 320 ? 'reduce' : 'no-preference' })
      await page.goto('/algorithms/stack/stack-expression')
      await page.locator('.pl .slider input').evaluate((el) => {
        el.value = '13'
        el.dispatchEvent(new Event('change', { bubbles: true }))
      })
      const pane = page.locator('.wb__pane').first()
      await pane.evaluate((el) => {
        el.scrollTop = 0
      })
      const toggle = await page.locator('.values button[aria-expanded]').boundingBox()
      await page.touchscreen.tap(toggle.x + 6, toggle.y + 6)
      await expect(page.locator('.values button[aria-expanded]')).toHaveAttribute(
        'aria-expanded',
        'true',
      )
      // 等展开结束，再触发切帧或视口变化，避免展开本身的滚动掩盖后续回归。
      await expect
        .poll(() => page.locator('.values').evaluate((el) => el.getAnimations().length))
        .toBe(0)
      if (scenario === '缩短视口') {
        await page.setViewportSize({ width, height: 500 })
      } else if (scenario === '切帧往返') {
        for (const [name, frame] of [
          ['上一步', '13'],
          ['下一步', '14'],
        ]) {
          await page.getByRole('button', { name, exact: true }).tap()
          await expect(page.locator('.frame-jump input')).toHaveValue(frame)
        }
      }
      const cue = page.getByRole('button', { name: '还有变量 ↓' })
      await expect(cue).toBeVisible()
      await expect
        .poll(() =>
          cue.evaluate((el) => {
            const r = el.getBoundingClientRect()
            return (
              r.bottom <= el.ownerDocument.querySelector('.pl').getBoundingClientRect().top &&
              el.contains(el.ownerDocument.elementFromPoint(r.x + r.width / 2, r.bottom - 2))
            )
          }),
        )
        .toBe(true)
      const r = await cue.boundingBox()
      await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2)
      await expect
        .poll(() => page.locator('.values').evaluate((el) => el.scrollTop))
        .toBeGreaterThan(0)
    }
  })
}

// 外框高度若晚一帧更新，播放栏和变量提示会先停在旧位置，此时量到的点击位置随即失效。
for (const [name, path] of [
  ['工作台', '/algorithms/stack/stack-expression'],
  ['编辑器', '/editor'],
]) {
  test('减少动态效果时窗口变矮，外框在首个画面就到位 · ' + name, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto(path)
    await expect(page.locator('.app__main > *').first()).toBeVisible()
    await page.evaluate(() => {
      const { document, MessageChannel, requestAnimationFrame } = globalThis
      const channel = new MessageChannel()
      globalThis.shellFrames = []
      // 消息在绘制之后送达，读到的是用户实际看见的画面。
      channel.port1.onmessage = () =>
        globalThis.shellFrames.push([
          globalThis.innerHeight,
          Math.round(document.querySelector('.app').getBoundingClientRect().height),
        ])
      const loop = () => {
        channel.port2.postMessage(0)
        requestAnimationFrame(loop)
      }
      requestAnimationFrame(loop)
    })
    for (const height of [500, 640, 500]) {
      await page.setViewportSize({ width: 360, height })
      await expect
        .poll(() => page.evaluate(() => globalThis.shellFrames.at(-1)))
        .toEqual([height, height])
    }
    const late = await page.evaluate(() =>
      globalThis.shellFrames.filter(([viewport, shell]) => viewport !== shell),
    )
    expect(late).toEqual([])
  })
}
// 不用 locator.click() 校验可见性，避免 Playwright 自动滚动掩盖外层裁切。
async function expectVariablePanelInView(page) {
  await expect
    .poll(() =>
      page.locator('.values').evaluate((el) => {
        const doc = el.ownerDocument
        const pane = el.closest('.wb__pane').getBoundingClientRect()
        const panel = el.getBoundingClientRect()
        const bottom = Math.min(pane.bottom, doc.querySelector('.pl').getBoundingClientRect().top)
        const x = panel.left + panel.width / 2
        return (
          panel.height > 0 &&
          panel.top >= pane.top - 1 &&
          panel.bottom <= bottom + 1 &&
          [panel.top + 2, panel.bottom - 2].every((y) => el.contains(doc.elementFromPoint(x, y)))
        )
      }),
    )
    .toBe(true)
}

for (const width of [320, 360, 390, 414]) {
  test('表达式变量区整体可见 · 连续切帧和旋转 ' + width, async ({ page, isMobile }) => {
    test.skip(!isMobile, '触屏工作台')
    const button = (name) => page.getByRole('button', { name, exact: true })
    const panel = page.locator('.values')
    await page.setViewportSize({ width, height: 640 })
    await page.emulateMedia({
      reducedMotion: width === 320 || width === 414 ? 'reduce' : 'no-preference',
    })
    await page.goto('/algorithms/stack/stack-expression')
    await page.locator('.pl .slider input').evaluate((el) => {
      el.value = '13'
      el.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await panel.locator('button[aria-expanded]').tap()
    await expect(panel.locator('button[aria-expanded]')).toHaveAttribute('aria-expanded', 'true')
    await expect.poll(() => panel.evaluate((el) => el.getAnimations().length)).toBe(0)
    await page.setViewportSize({ width, height: 500 })
    await expectVariablePanelInView(page)
    // 窄屏先读到变量列表末尾。宽屏可能不需要内部滚动，外层仍须完整露出。
    if (width <= 360) {
      await button('还有变量 ↓').tap()
      await expect(button('还有变量 ↓')).toBeHidden()
      await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
    }
    for (let i = 0; i < 2; i++) {
      await button('上一步').tap()
      await expect(page.locator('.frame-jump input')).toHaveValue('13')
      await button('下一步').tap()
      await expect(page.locator('.frame-jump input')).toHaveValue('14')
      await expectVariablePanelInView(page)
    }
    await page.setViewportSize({ width: 740, height: 360 })
    await expectVariablePanelInView(page)
    await page.setViewportSize({ width, height: 500 })
    await expectVariablePanelInView(page)
    await button('代码').tap()
    await button('画布').tap()
    await expectVariablePanelInView(page)
  })
}

test('表达式变量反复缩放回同一尺寸时，换行、提示和可点击范围一致', async ({ page, isMobile }) => {
  test.skip(!isMobile, '窄屏变量面板')
  await page.setViewportSize({ width: 360, height: 500 })
  await page.goto('/algorithms/stack/stack-expression')
  await page.locator('.pl .slider input').evaluate((el) => {
    el.value = '13'
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  const panel = page.locator('.values')
  const more = panel.getByRole('button', { name: '还有变量 ↓' })
  await panel.locator('button[aria-expanded]').tap()
  await expect.poll(() => panel.evaluate((el) => el.getAnimations().length)).toBe(0)
  const measure = async (width) => {
    await page.setViewportSize({ width, height: 500 })
    await expectVariablePanelInView(page)
    return panel.evaluate(async (el) => {
      const { requestAnimationFrame } = globalThis
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const box = el.getBoundingClientRect()
      const buttons = [...el.querySelectorAll('button[aria-pressed]')]
      return {
        rows: buttons.map((b) => Math.round(b.getBoundingClientRect().top - box.top)),
        height: el.scrollHeight,
        cue: !!el.querySelector('.values__more:not(.is-hidden)'),
        clipped: buttons.at(-1).getBoundingClientRect().bottom > box.bottom + 1,
      }
    })
  }
  const original = await measure(360)
  const wide = await measure(414)
  expect(wide.clipped).toBe(wide.cue)
  for (let i = 0; i < 2; i++) {
    await measure(320)
    await expect(more).toBeVisible()
    expect(await measure(360)).toEqual(original)
    expect(await measure(414)).toEqual(wide)
  }
  await measure(360)
  await expect(more).toBeVisible()
  const box = await more.boundingBox()
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  await expect(more).toBeHidden()
})
