import { appendFileSync, readdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium } from 'playwright'

export const production = 'https://data-structure-visualizer.ch1234567890ch.workers.dev'
const deep = '/algorithms/graph/bfs?step=7'
const digest = (body) => createHash('sha256').update(body).digest('hex')
const mime = {
  js: /^(?:text|application)\/javascript$/i,
  css: /^text\/css$/i,
  svg: /^image\/svg\+xml$/i,
}
// 以独立构建目录为基准。平台换行可能影响 Vite 的哈希，按逻辑文件名核对数量和类型。
function inventory(files) {
  return files.map((file) => file.replace(/-[\w-]{8}(?=\.[^.]+$)/, '')).sort()
}
export async function inspect(base, commit, request = fetch) {
  const read = async (path, type, hash, status = 200) => {
    const res = await request(base + path, {
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
      headers: { Accept: type === html ? 'text/html' : '*/*', 'Cache-Control': 'no-cache' },
    })
    const info = [
      path,
      res.status,
      res.headers.get('content-type'),
      res.headers.get('cf-ray'),
      res.headers.get('x-tuzhan-version'),
    ].join(' ')
    const bytes = Buffer.from(await res.arrayBuffer())
    assert.equal(res.status, status, info)
    assert.equal(res.headers.get('x-tuzhan-recovered'), null, info + ' required Worker recovery')
    assert.match((res.headers.get('content-type') || '').split(';')[0].trim(), type, info)
    if (hash) assert.equal(digest(bytes), hash, info + ' SHA-256')
    return bytes.toString()
  }
  const html = /^text\/html$/i
  const release = JSON.parse(await read('/release.json', /^application\/json$/i))
  assert.equal(
    release.commit,
    commit,
    'production commit expected ' + commit + ' received ' + release.commit,
  )
  assert.match(release.index, /^[a-f0-9]{64}$/)
  const home = await read('/', html, release.index)
  const paths = Object.keys(release.assets)
  const local = JSON.parse(readFileSync('dist/release.json', 'utf8'))
  assert.equal(local.commit, commit, 'local build commit')
  const expected = inventory(readdirSync('dist/assets').map((name) => 'assets/' + name))
  const actual = inventory(paths)
  const missing = expected.filter((file) => !actual.includes(file))
  assert.deepEqual(actual, expected, 'asset inventory mismatch ' + missing.join(', '))
  for (const view of ['HomeView', 'WorkbenchView', 'EditorView', 'PracticeView', 'AboutView']) {
    assert(expected.includes('assets/' + view + '.js'), 'missing entry ' + view)
  }
  for (const ref of home.matchAll(/(?:href|src)="\/(assets\/[^"]+)"/g))
    assert(paths.includes(ref[1]), ref[1])
  for (const pattern of [/^assets\/index-.*\.js$/, /^assets\/WorkbenchView-.*\.js$/, /\.css$/])
    assert(
      paths.some((p) => pattern.test(p)),
      String(pattern),
    )
  for (const route of [deep, '/editor', '/practice', '/about'])
    await read(route, html, release.index)
  for (let i = 0; i < paths.length; i += 5) {
    await Promise.all(
      paths.slice(i, i + 5).map((path) => {
        assert.match(path, /^assets\/[\w.-]+\.(js|css|svg)$/)
        assert.match(release.assets[path], /^[a-f0-9]{64}$/)
        return read('/' + path, mime[path.split('.').pop()], release.assets[path])
      }),
    )
  }
  await read('/assets/release-probe-missing.js', /^text\/plain$/i, null, 404)
  console.log(commit, paths.length, 'assets OK')
  return release.index
}
export async function smokePage(page, index) {
  const errors = []
  const pending = new Set()
  let lastActivity = 0
  let documents = 0
  page.setDefaultTimeout(12000)
  page.on('request', (req) => {
    pending.add(req)
    lastActivity = Date.now()
    if (req.isNavigationRequest()) documents++
  })
  page.on('pageerror', (err) => errors.push(err.message))
  function finished(req) {
    pending.delete(req)
    lastActivity = Date.now()
  }
  page.on('requestfinished', finished)
  page.on('requestfailed', (req) => {
    finished(req)
    errors.push(req.url() + ' ' + req.failure()?.errorText)
  })
  page.on('response', (res) => {
    if (res.status() >= 400 || res.headers()['x-tuzhan-recovered'])
      errors.push(
        [res.url(), res.status(), res.headers()['cf-ray'], res.headers()['x-tuzhan-version']].join(
          ' ',
        ),
      )
  })
  // 页面断言通过时，Vue 刚插入的图片可能仍在下载。每次操作后重新计时，
  // 等到响应体读完再导航，末页关闭前也执行相同检查。真正的中断仍须报错。
  async function settle() {
    const deadline = Date.now() + 12000
    lastActivity = Date.now()
    while (pending.size || Date.now() - lastActivity < 300) {
      if (Date.now() >= deadline) {
        throw Error('resource timeout: ' + [...pending].map((r) => r.url()).join(', '))
      }
      await sleep(50)
    }
    if (errors.length) throw Error('browser resource or page error')
  }
  const open = async (path) => {
    if (documents) await settle()
    const response = await page.goto(path)
    if (index) assert.equal(digest(await response.body()), index, path + ' browser HTML')
  }
  try {
    await open('/')
    await page.locator('[data-lesson="linked-list-insert"]').first().waitFor()
    await open(deep)
    await page.waitForFunction(
      () => globalThis.document.querySelector('#step-cursor')?.value === '7',
    )
    await page.getByRole('button', { name: '下一步', exact: true }).click()
    await page.waitForFunction(
      () => globalThis.document.querySelector('#step-cursor')?.value === '8',
    )
    await open('/editor')
    await page
      .getByRole('textbox', { name: '代码编辑器' })
      .fill('let arr = [1, 2]\narr[0] = 3\nconsole.log(arr)')
    await page.getByRole('button', { name: '运行代码', exact: true }).click()
    await page.getByRole('slider').press('End')
    await page.locator('.ed__log-line').filter({ hasText: '[3,2]' }).waitFor()
    await open('/practice')
    await page.locator('[data-task="diamond"]').click()
    await page.getByRole('radio', { name: 'B', exact: true }).check()
    await page.getByRole('button', { name: '提交答案', exact: true }).click()
    await page.getByRole('heading', { name: '答对了', exact: true }).waitFor()
    await open('/about')
    await page.getByRole('main').getByRole('link', { name: '打开 BFS', exact: true }).waitFor()
    await settle()
    assert.equal(documents, 5, 'unexpected reload')
  } catch (error) {
    if (!errors.length) throw error
    throw new Error([...errors, error.message].join(' '), { cause: error })
  }
}

export async function smoke(base, index) {
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL || undefined,
  })
  try {
    for (const mobile of [false, true]) {
      const page = await browser.newPage({
        baseURL: base,
        isMobile: mobile,
        hasTouch: mobile,
        viewport: mobile ? { width: 360, height: 640 } : { width: 1366, height: 768 },
      })
      try {
        await smokePage(page, index)
      } catch (error) {
        throw new Error([mobile ? 'mobile' : 'desktop', page.url(), error.message].join(' '), {
          cause: error,
        })
      } finally {
        await page.close()
      }
    }
  } finally {
    await browser.close()
  }
}
export async function consecutive(check, attempts = 24, pause = 15000, report = () => {}) {
  let clean = 0
  for (let n = 1; n <= attempts; n++) {
    try {
      await check()
      report(n, 'OK')
      console.log('clean round', ++clean)
      if (clean === 2) return
    } catch (error) {
      clean = 0
      report(n, error.message)
      console.warn('attempt', n, error.message)
      if (n === attempts) throw error
    }
    if (n < attempts) await sleep(pause)
  }
  throw Error('Two consecutive clean rounds required')
}
if (import.meta.main) {
  const commit = process.argv[2]
  assert.match(commit || '', /^[a-f0-9]{40}$/)
  const summary = process.env.GITHUB_STEP_SUMMARY
  const record = (text) => {
    if (summary) appendFileSync(summary, text + '\n')
  }
  record('## 图栈生产验收 · ' + commit)
  record('目标 ' + production + ' · 时间采用 UTC')
  try {
    await consecutive(
      async () => {
        const index = await inspect(production, commit)
        await smoke(production, index)
      },
      24,
      15000,
      (round, message) =>
        record(
          '    ' +
            new Date().toISOString() +
            ' #' +
            round +
            ' ' +
            message.replace(/\s+/g, ' ').slice(0, 900),
        ),
    )
    record('\n连续两轮通过，已核验资源、首页、BFS、编辑器、练习和关于页。')
  } catch (error) {
    record(
      '\n**验收未通过**。保留上方失败轮次与请求标识，按仓库 docs/发布与回归验收.md 核对版本并决定是否回滚。',
    )
    throw error
  }
}
