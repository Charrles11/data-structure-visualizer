import { expect, test } from '@playwright/test'
import { bfsPresets } from '../../src/algorithms/bfs-presets.ts'
import { createBfsSteps } from '../../src/algorithms/bfs.ts'
import { buildAnswerRecord, getBfsQuizQuestion } from '../../src/practice/bfsQuiz.ts'
import {
  buildTrackAnswerRecord,
  presetQuizzes,
  trackQuizzes,
} from '../../src/practice/trackQuiz.ts'
import { makeKmpFallbackQuiz } from '../../src/practice/kmpQuiz.ts'

const task = (page, id) => page.locator(`[data-task="${id}"]`)
const button = (page, name) => page.getByRole('button', { name, exact: true })
const remaining = (page) => button(page, '只看未答对')
const next = (page) => page.getByRole('link', { name: '下一题', exact: true })
async function submit(page, answer) {
  await page.getByRole('radio', { name: answer, exact: true }).check()
  await button(page, '提交答案').click()
  await button(page, '关闭结果').click()
  await expect(page).toHaveURL(/\/practice$/)
}

function bfsRecord(id, order = 'asc') {
  const input = { ...bfsPresets.find((item) => item.id === id), order }
  const q = getBfsQuizQuestion(input, createBfsSteps(input))
  return buildAnswerRecord(q, q.answer, { attemptId: id + order, seconds: 3 })
}
const solved = (q) => buildTrackAnswerRecord(q, q.answer, q.id, 2)

async function seed(page, records) {
  await page.addInitScript((records) => {
    for (const record of records) {
      localStorage.setItem(
        'tuzhan.practice.answer.v2:' + record.id,
        JSON.stringify({ date: '2026-12-28', time: '12:00', ...record }),
      )
    }
  }, records)
}

test('按最新提交显示每道题的进度，答对后可以直接做下一题，筛选后定位到下一道未答对题', async ({
  page,
}) => {
  await page.goto('/practice')
  await expect(remaining(page)).toHaveCount(0)
  const diamond = task(page, 'diamond')
  const transfer = task(page, 'transfer')
  await diamond.click()
  await submit(page, 'C')
  await expect(diamond).toContainText('待回练')
  await expect(diamond).toBeFocused()
  await expect(transfer).not.toContainText('待回练')
  await diamond.click()
  await submit(page, 'B')
  await expect(diamond).toContainText('已答对')
  await expect(next(page)).toHaveAttribute('href', /preset=transfer/)
  await remaining(page).click()
  await expect(diamond).toHaveCount(0)
  await next(page).click()
  await submit(page, 'L')
  await expect(remaining(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.pv__exercise')).toHaveCount(10)
  await expect(task(page, 'linked-wrong-order-v1')).toBeFocused()
  await remaining(page).click()
  await expect(transfer).toContainText('已答对')
})

test('同题不同数据与演示记录不挤占预设进度，刷新工作台再退出能找回原题', async ({ page }) => {
  await seed(page, [
    bfsRecord('diamond', 'desc'),
    solved(makeKmpFallbackQuiz({ text: 'AAABAAAB', pattern: 'AAB' })),
    { ...solved(trackQuizzes[0]), demo: true },
    solved(presetQuizzes.at(-1)),
  ])
  await page.goto('/practice')
  await expect(page.locator('.pv__exercise').filter({ hasText: '已答对' })).toHaveCount(1)
  const last = task(page, presetQuizzes.at(-1).id)
  await expect(last).toContainText('已答对')
  await last.click()
  await expect(button(page, '退出练习')).toBeVisible()
  await page.reload()
  await button(page, '退出练习').click()
  await expect(last).toBeFocused()
  await expect(last).toBeInViewport()
})

test('另一页完成最后一题或清空记录后，未答对筛选不留下空列表', async ({ page, context }) => {
  await seed(page, [bfsRecord('diamond'), ...[...trackQuizzes, ...presetQuizzes].map(solved)])
  await page.goto('/practice')
  await remaining(page).click()
  await expect(page.locator('.pv__exercise')).toHaveCount(1)
  const other = await context.newPage()
  await other.goto('/practice')
  await task(other, 'transfer').click()
  await submit(other, 'L')
  await expect(page.locator('.pv__exercise')).toHaveCount(12)
  await expect(next(page)).toHaveCount(0)
  await expect(task(page, 'transfer')).toContainText('已答对')
  await other.evaluate(() => localStorage.clear())
  await expect(page.locator('.pv__exercise').filter({ hasText: '已答对' })).toHaveCount(0)
  await expect(remaining(page)).toHaveCount(0)
})

test('复查 BFS 记录时分清两张图与遍历顺序，删去最后一次作答后同步题面状态', async ({ page }) => {
  await seed(page, [
    { ...bfsRecord('diamond', 'desc'), savedAt: 1 },
    { ...bfsRecord('transfer'), savedAt: 2 },
    { ...bfsRecord('diamond'), savedAt: 3 },
  ])
  await page.goto('/practice')
  const rows = page.locator('.row')
  await expect(rows.nth(0)).toContainText('菱形图 · 升序')
  await expect(rows.nth(1)).toContainText('队列推演图 · 升序')
  await expect(rows.nth(2)).toContainText('菱形图 · 降序')
  await rows.first().locator('.row__del').click()
  await expect(task(page, 'diamond')).not.toContainText('已答对')
  await expect(task(page, 'transfer')).toContainText('已答对')
})

test('跳过前面未作答的题，完成中段题后优先接着往下做', async ({ page }) => {
  await seed(page, [bfsRecord('transfer')])
  await page.goto('/practice')
  await remaining(page).click()
  const [current, following] = presetQuizzes
  await task(page, current.id).click()
  await submit(page, current.answer)
  await expect(task(page, following.id)).toBeFocused()
  await expect(task(page, following.id)).toBeInViewport()
})

test('小横屏显示进度时，第一道题的说明完整露出并且可点', async ({ page }) => {
  await seed(page, [bfsRecord('diamond')])
  await page.setViewportSize({ width: 568, height: 320 })
  await page.goto('/practice')
  await expect(remaining(page)).toBeVisible()
  await page.evaluate(() => {
    globalThis.document.documentElement.style.fontSize = '20px'
  })
  await remaining(page).click()
  const first = page.locator('.pv__exercise').first()
  expect(
    await first.evaluate((el) => {
      const rect = el.getBoundingClientRect()
      return el.contains(
        globalThis.document.elementFromPoint(rect.left + rect.width / 2, rect.bottom - 1),
      )
    }),
  ).toBeTruthy()
})

test('从第一题连续作答到全部答对，最后一题后收起下一题并能刷新恢复', async ({ page }) => {
  await page.goto('/practice')
  const questions = [
    { id: 'diamond', answer: 'B' },
    { id: 'transfer', answer: 'L' },
    ...trackQuizzes,
    ...presetQuizzes,
  ]
  await task(page, 'diamond').click()
  for (const [i, question] of questions.entries()) {
    if (i > 0) {
      await expect(next(page)).toHaveAttribute(
        'href',
        await task(page, question.id).getAttribute('href'),
      )
      await next(page).click()
    }
    await submit(page, question.answer)
    await expect(task(page, question.id)).toContainText('已答对')
    await expect(page.locator('.task-state.solved')).toHaveCount(i + 1)
  }
  await expect(next(page)).toHaveCount(0)
  await expect(remaining(page)).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('全部答对', { exact: true })).toBeVisible()
  await expect(page.locator('.task-state.solved')).toHaveCount(questions.length)
})
