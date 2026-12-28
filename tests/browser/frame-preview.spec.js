import { expect, test } from '@playwright/test'

async function scrub(slider, index) {
  await slider.evaluate((el, value) => {
    el.value = String(value)
    el.dispatchEvent(new globalThis.Event('input', { bubbles: true }))
  }, index)
}

// Compare the rendered panels with the same position after release.
async function panels(page) {
  return page.evaluate(() => {
    const text = (selector) =>
      [...globalThis.document.querySelectorAll(selector)].map((el) => el.textContent.trim())
    return {
      explanation: text('.wb__desc, .graph-reason, #step-explanation, .ed__desc'),
      code: text('.cp__line.is-on, .current-code, .ed__row.is-on'),
      variables: text('.values, .node-state'),
      queue: text('.queue-items'),
      output: text('.ed__log-line'),
      graph: [...globalThis.document.querySelectorAll('.graph-surface svg *, .cvw svg *')].map(
        (el) => [
          el.tagName,
          el.textContent.trim(),
          ...['class', 'd', 'x', 'y', 'height', 'transform', 'aria-label'].map((key) =>
            el.getAttribute(key),
          ),
        ],
      ),
    }
  })
}

for (const [path, index] of [
  ['graph/bfs', 21],
  ['list/linked-list-insert', 4],
  ['sort/quick-sort-lomuto', 18],
  ['editor', 101],
]) {
  test('拖动中各面板同步，取消还原，回到起点松手结束预览 ' + path, async ({ page }) => {
    const editor = path === 'editor'
    const bfs = path === 'graph/bfs'
    await page.goto(editor ? '/editor' : '/algorithms/' + path)
    if (editor) await page.getByRole('button', { name: '运行代码' }).click()
    const slider = page.locator('.slider input')
    await expect(slider).toBeVisible()
    const output = page.locator(bfs ? 'output[for="step-cursor"]' : '.pl output')
    const offset = bfs ? 0 : 1
    const start = await panels(page)
    const target = async () => {
      await slider.focus()
      await slider.dispatchEvent('pointerdown')
      if (editor) {
        for (const value of [65, 12, 79, 3]) await scrub(slider, value)
      }
      await scrub(slider, index)
      await expect(output).toHaveText(new RegExp('^' + (index + offset) + ' /'))
    }
    await target()
    const preview = await panels(page)
    expect(preview.explanation).not.toEqual(start.explanation)
    expect(preview.graph).not.toEqual(start.graph)
    if (bfs) {
      expect(preview.queue).toEqual(['空队列'])
      await scrub(slider, 1)
      await expect(output).toHaveText(/^1 \//)
      expect((await panels(page)).queue).not.toEqual(start.queue)
    }
    if (editor) expect(preview.output).not.toEqual(start.output)
    await page.keyboard.press('Escape')
    await expect(output).toHaveText(new RegExp('^' + offset + ' /'))
    expect(await panels(page)).toEqual(start)

    await target()
    await scrub(slider, 0)
    await expect(output).toHaveText(new RegExp('^' + offset + ' /'))
    await slider.dispatchEvent('pointerup')
    await expect(page.locator('.slider .preview, .cvw--preview, .reduce-graph-motion')).toHaveCount(
      0,
    )

    await target()
    await slider.dispatchEvent('change')
    await expect(page.locator('.slider .preview')).toHaveCount(0)
    expect(await panels(page)).toEqual(preview)
  })
}
