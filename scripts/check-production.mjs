import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium } from 'playwright'

export const production = 'https://data-structure-visualizer.ch1234567890ch.workers.dev'
const deep = '/algorithms/graph/bfs?step=7'
const digest = (body) => createHash('sha256').update(body).digest('hex')
const mime = { js: /javascript/, css: /text\/css/, svg: /image\/svg\+xml/ }
export async function inspect(base, commit) {
  const read = async (path, type, hash, status = 200) => {
    const res = await fetch(base + path, {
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
    assert.match(res.headers.get('content-type') || '', type, info)
    if (hash) assert.equal(digest(bytes), hash, info + ' SHA-256')
    return bytes.toString()
  }
  const html = /text\/html/
  const release = JSON.parse(await read('/release.json', /application\/json/))
  assert.equal(release.commit, commit, 'production commit')
  assert.match(release.index, /^[a-f0-9]{64}$/)
  const home = await read('/', html, release.index)
  const paths = Object.keys(release.assets)
  for (const ref of home.matchAll(/(?:href|src)="\/(assets\/[^"]+)"/g))
    assert(paths.includes(ref[1]), ref[1])
  for (const pattern of [/^assets\/index-.*\.js$/, /^assets\/WorkbenchView-.*\.js$/, /\.css$/])
    assert(
      paths.some((p) => pattern.test(p)),
      String(pattern),
    )
  for (const route of [deep, '/editor', '/practice']) await read(route, html, release.index)
  for (let i = 0; i < paths.length; i += 5) {
    await Promise.all(
      paths.slice(i, i + 5).map((path) => {
        assert.match(path, /^assets\/[\w.-]+\.(js|css|svg)$/)
        assert.match(release.assets[path], /^[a-f0-9]{64}$/)
        return read('/' + path, mime[path.split('.').pop()], release.assets[path])
      }),
    )
  }
  await read('/assets/release-probe-missing.js', /text\/plain/, null, 404)
  console.log(commit, paths.length, 'assets OK')
  return release.index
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
      const errors = []
      let documents = 0
      page.setDefaultTimeout(12000)
      page.on('request', (req) => {
        if (req.isNavigationRequest()) documents++
      })
      page.on('pageerror', (err) => errors.push(err.message))
      page.on('requestfailed', (r) => errors.push(r.url() + ' ' + r.failure()?.errorText))
      page.on('response', (res) => {
        if (res.status() >= 400 || res.headers()['x-tuzhan-recovered'])
          errors.push(
            [
              res.url(),
              res.status(),
              res.headers()['cf-ray'],
              res.headers()['x-tuzhan-version'],
            ].join(' '),
          )
      })
      try {
        const open = async (path) => {
          const response = await page.goto(path)
          if (index) assert.equal(digest(await response.body()), index, path + ' browser HTML')
        }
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
        assert.equal(documents, 2, 'unexpected reload')
        assert.deepEqual(errors, [])
      } finally {
        if (errors.length) console.error(errors)
        await page.close()
      }
    }
  } finally {
    await browser.close()
  }
}
export async function consecutive(check, attempts = 24, pause = 15000) {
  let clean = 0
  for (let n = 1; n <= attempts; n++) {
    try {
      await check()
      console.log('clean round', ++clean)
      if (clean === 2) return
    } catch (error) {
      clean = 0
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
  await consecutive(async () => {
    const index = await inspect(production, commit)
    await smoke(production, index)
  })
}
