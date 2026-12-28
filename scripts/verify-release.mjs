import { inspect, consecutive, smoke } from './check-production.mjs'
import handler from '../worker.mjs'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { get } from 'node:http'
import { createServer, preview } from 'vite'
import { unstable_dev as startWorker, unstable_readConfig as readConfig } from 'wrangler'

const index = readFileSync('dist/index.html', 'utf8')
const assets = readdirSync('dist/assets').filter((file) => /\.(css|js)$/.test(file))
assert(assets.some((f) => f.endsWith('.js')) && assets.some((f) => f.endsWith('.css')))

async function checkRoutes(base) {
  for (const path of [
    '/',
    '/editor',
    '/practice/',
    '/about',
    '/lab/bfs',
    '/algorithms/graph/bfs?step=7',
  ]) {
    const response = await fetch(base + path, {
      headers: { Accept: 'text/html' },
      redirect: 'error',
    })
    assert.equal(response.status, 200, path)
    assert.equal(await response.text(), index, path)
  }
  const head = await fetch(base + '/editor', { method: 'HEAD' })
  assert.equal(head.status, 200)
  assert.equal(await head.text(), '')
  for (const file of assets) {
    const res = await fetch(base + '/assets/' + file)
    assert.equal(res.status, 200, file)
    assert.match(
      res.headers.get('content-type'),
      file.endsWith('.js') ? /javascript/ : /text\/css/,
      file,
    )
    assert.deepEqual(
      Buffer.from(await res.arrayBuffer()),
      readFileSync('dist/assets/' + file),
      file,
    )
  }
  for (const path of [
    '/assets/missing-entry.js?v=1',
    '/assets/missing.css',
    '/assets/missing',
    '/missing.svg',
    '/assets/missing.js.map',
  ]) {
    for (const accept of ['*/*', 'text/html']) {
      const res = await fetch(base + path, { headers: { Accept: accept }, redirect: 'error' })
      assert.equal(res.status, 404, path + ' ' + accept)
      assert.doesNotMatch(await res.text(), /id="app"/)
    }
    assert.equal((await fetch(base + path, { method: 'HEAD' })).status, 404, path)
  }
}

function hostStatus(port, host) {
  return new Promise((resolve, reject) => {
    get({ hostname: '127.0.0.1', port, headers: { Host: host } }, (res) => {
      res.resume()
      resolve(res.statusCode)
    }).on('error', reject)
  })
}

for (const mode of ['server', 'preview']) {
  const app =
    mode === 'server'
      ? await createServer({ server: { port: 0 } })
      : await preview({ preview: { port: 0 } })
  try {
    if (mode === 'server') await app.listen()
    const { address, port } = app.httpServer.address()
    assert.equal(address, '127.0.0.1')
    assert.equal(await hostStatus(port, 'localhost'), 200)
    assert.equal(await hostStatus(port, 'untrusted.invalid'), 403)
    if (mode === 'preview') await checkRoutes('http://127.0.0.1:' + port)
    console.log(mode, 'OK')
  } finally {
    await app.close()
  }
}

for (const [ext, mime, status] of [
  ['js', 'text/javascript', 200],
  ['css', 'text/css', 200],
  ['js', 'text/html', 404],
]) {
  const url = 'https://example.org/assets/WorkbenchView-a1b2c3D4.' + ext
  let calls = 0
  const result = await handler.fetch(new Request(url + '?v=1'), {
    CF_VERSION_METADATA: { id: 'v2' },
    ASSETS: {
      fetch(path) {
        calls++
        assert.equal(String(path), url)
        return new Response('asset', { headers: { 'Content-Type': mime } })
      },
    },
  })
  assert.equal(calls, 1)
  assert.equal(result.status, status)
  assert.equal(result.headers.get('x-tuzhan-version'), 'v2')
  assert.equal(result.headers.get('x-tuzhan-recovered'), status === 200 ? '1' : null)
  assert.equal(await result.text(), status === 200 ? 'asset' : 'Not Found')
}
await Promise.all(
  [
    ['503', 503, () => new Response('private upstream details', { status: 503 })],
    [
      'unavailable',
      502,
      () => {
        throw Error('binding unavailable')
      },
    ],
    ['timeout', 504, () => new Promise(() => {})],
  ].map(async ([id, status, fetch]) => {
    const result = await handler.fetch(
      new Request('https://example.org/assets/index-abcdefgh.js'),
      { CF_VERSION_METADATA: { id }, ASSETS: { fetch } },
    )
    assert.equal(result.status, status)
    assert.equal(result.headers.get('x-tuzhan-version'), id)
    assert.equal(result.headers.get('cache-control'), 'no-store')
    assert.equal(result.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(await result.text(), 'Asset temporarily unavailable')
  }),
)
const config = 'wrangler.jsonc'
const worker = await startWorker(readConfig({ config }).main, {
  config,
  local: true,
  ip: '127.0.0.1',
  port: 0,
  logLevel: 'error',
  experimental: { disableExperimentalWarning: true },
})
try {
  await checkRoutes('http://127.0.0.1:' + worker.port)
  const base = 'http://127.0.0.1:' + worker.port
  const release = JSON.parse(readFileSync('dist/release.json', 'utf8'))
  const checkedIndex = await inspect(base, release.commit)
  if (process.argv.includes('--browser')) await smoke(base, checkedIndex)
  const editor = Object.keys(release.assets).find((path) =>
    /^assets\/EditorView-.*\.js$/.test(path),
  )
  assert.ok(editor)
  for (const [fault, expected] of [
    ['omit', /asset inventory mismatch.*EditorView/],
    ['mime', /javascript-disabled/],
    ['wrong-hash', /SHA-256/],
    ['recovered', /required Worker recovery/],
    ['missing', /404/],
  ]) {
    const inject = async (url, options) => {
      if (fault === 'omit' && url === base + '/release.json') {
        const incomplete = structuredClone(release)
        delete incomplete.assets[editor]
        return Response.json(incomplete)
      }
      if (url === base + '/' + editor) {
        if (fault === 'omit' || fault === 'missing')
          return new Response('Not Found', { status: 404 })
        const headers = {
          'Content-Type':
            fault === 'mime' ? 'application/javascript-disabled' : 'text/javascript; charset=utf-8',
        }
        if (fault === 'recovered') headers['X-Tuzhan-Recovered'] = '1'
        return new Response(fault === 'wrong-hash' ? 'wrong' : readFileSync('dist/' + editor), {
          headers,
        })
      }
      return fetch(url, options)
    }
    await assert.rejects(inspect(base, release.commit, inject), expected)
  }
  console.log(
    'Rejected incomplete inventory, invalid MIME, wrong digest, recovery and missing chunk',
  )
  await assert.rejects(inspect(base, 'stale'), /production commit/)
  const reports = []
  let rounds = 0
  await consecutive(
    async () => {
      if (++rounds === 2) throw Error('simulated 404')
    },
    4,
    0,
    (n, message) => reports.push([n, message]),
  )
  assert.equal(rounds, 4)
  assert.deepEqual(reports, [
    [1, 'OK'],
    [2, 'simulated 404'],
    [3, 'OK'],
    [4, 'OK'],
  ])
  await assert.rejects(
    consecutive(async () => {}, 1, 0),
    /consecutive/,
  )
  const unavailable = await worker.fetch('/assets/index-12345678.js', { method: 'HEAD' })
  assert.equal(unavailable.status, 404)
  assert.equal(await unavailable.text(), '')
  const stale = await worker.fetch('/assets/old.js')
  assert.equal(stale.status, 404)
  assert.ok(stale.headers.get('x-tuzhan-version'))
  assert.match(stale.headers.get('content-type'), /^text\/plain/)
  assert.equal(stale.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(stale.headers.get('cache-control'), 'no-store')
  assert.equal(await stale.text(), 'Not Found')
  const missing = await worker.fetch('/unknown', { headers: { Accept: 'text/html' } })
  assert.equal(missing.status, 404)
  assert.equal(await missing.text(), index)
  assert.equal((await worker.fetch('/editor', { method: 'POST' })).status, 405)
  assert.equal(
    (await worker.fetch('/editor', { headers: { Accept: 'application/json' } })).status,
    404,
  )
  assert.equal(
    (
      await worker.fetch('/assets/missing.js', {
        headers: { 'Sec-Fetch-Mode': 'navigate', Accept: 'text/html' },
      })
    ).status,
    404,
  )
  console.log('Cloudflare Worker OK, checked', assets.length, 'JS/CSS files')
} finally {
  await worker.stop()
}
