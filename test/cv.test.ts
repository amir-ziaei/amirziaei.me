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

test('tells a browser that already has the CV that it is up to date', async () => {
  site.githubPages.publish('CV v1')
  const first = await site.get('/cv')
  await first.text()

  const second = await site.get('/cv', {
    'If-None-Match': first.headers.get('ETag')!,
  })

  expect(second.status).toBe(304)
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
      expect.stringContaining('amirziaei.me/cv'),
    ]),
  )
})

async function visitCv() {
  return (await site.get('/cv')).text()
}

async function expectCv(cv: string) {
  await vi.waitFor(async () => expect(await visitCv()).toBe(cv))
}
