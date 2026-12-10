import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { startSite } from './site'

let site: Awaited<ReturnType<typeof startSite>>

beforeEach(async () => {
  site = await startSite()
})

afterEach(async () => {
  await site.stop()
})

test('serves the CV published on GitHub Pages', async () => {
  site.githubPages.publish('CV v1')

  const response = await site.get('/cv')

  expect(response.status).toBe(200)
  expect(response.headers.get('Content-Type')).toBe('application/pdf')
  expect(await response.text()).toBe('CV v1')
})

test.each(['/cv', '/CV'])(
  'names the configured site URL as the canonical CV when requested at %s',
  async path => {
    site.githubPages.publish('CV v1')

    const response = await site.get(path)

    expect(response.headers.get('Link')).toBe(
      `<${site.siteUrl}/cv>; rel="canonical"`,
    )
  },
)

test('tells a browser that already has the CV that it is up to date', async () => {
  site.githubPages.publish('CV v1')
  const first = await site.get('/cv')
  await first.text()

  const second = await site.get('/cv', {
    'If-None-Match': first.headers.get('ETag')!,
  })

  expect(second.status).toBe(304)
})

test.each([
  ['a weak ETag', (etag: string) => `W/${etag}`],
  ['a list of ETags', (etag: string) => `"older", ${etag}`],
  ['*', () => '*'],
])(
  'tells a browser that sends %s that its CV is up to date',
  async (_, ifNoneMatch) => {
    site.githubPages.publish('CV v1')
    const first = await site.get('/cv')
    await first.text()

    const second = await site.get('/cv', {
      'If-None-Match': ifNoneMatch(first.headers.get('ETag')!),
    })

    expect(second.status).toBe(304)
  },
)

test('sends the CV to a browser whose copy is out of date', async () => {
  site.githubPages.publish('CV v1')
  await visitCv()

  const response = await site.get('/cv', { 'If-None-Match': 'W/"older"' })

  expect(response.status).toBe(200)
  expect(await response.text()).toBe('CV v1')
})

test('serves a newly published CV on a later visit', async () => {
  site.githubPages.publish('CV v1')
  await visitCv()

  site.githubPages.publish('CV v2')

  await expectCv('CV v2')
})

test('keeps serving the CV while GitHub Pages is down', async () => {
  site.githubPages.publish('CV v1')
  await visitCv()

  site.githubPages.goDown()

  await expectCv('CV v1')
})

test('serves the CV without waiting for GitHub Pages', async () => {
  site.githubPages.publish('CV v1')
  await visitCv()
  site.githubPages.goDown()
  await expectCv('CV v1')

  site.githubPages.stall()

  expect(await visitCv()).toBe('CV v1')
})

test('responds with 502 when GitHub Pages is down and the CV was never served', async () => {
  site.githubPages.goDown()

  const response = await site.get('/cv')

  expect(response.status).toBe(502)
})

test('sends an alert through Chapar when GitHub Pages is down', async () => {
  site.githubPages.publish('CV v1')
  await visitCv()

  site.githubPages.goDown()
  await visitCv()

  await vi.waitFor(() =>
    expect(site.chapar.messages).toEqual([
      expect.stringContaining(`${site.siteUrl}/cv`),
    ]),
  )
})

async function visitCv() {
  return (await site.get('/cv')).text()
}

async function expectCv(cv: string) {
  await vi.waitFor(async () => expect(await visitCv()).toBe(cv))
}
