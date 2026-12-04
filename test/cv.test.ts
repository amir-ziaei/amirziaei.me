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

test('keeps serving the CV while GitHub Pages is down', async () => {
  site.githubPages.publish('CV v1')
  await (await site.get('/cv')).text()

  site.githubPages.goDown()

  await expectCv('CV v1')
})

test('serves the latest CV while GitHub Pages is down', async () => {
  site.githubPages.publish('CV v1')
  await (await site.get('/cv')).text()
  site.githubPages.publish('CV v2')
  await (await site.get('/cv')).text()

  site.githubPages.goDown()

  await expectCv('CV v2')
})

test('responds with 502 when GitHub Pages is down and the CV was never served', async () => {
  site.githubPages.goDown()

  const response = await site.get('/cv')

  expect(response.status).toBe(502)
})

test('sends an alert through Chapar when GitHub Pages is down', async () => {
  site.githubPages.goDown()

  await (await site.get('/cv')).text()

  await vi.waitFor(() =>
    expect(site.chapar.messages).toEqual([
      expect.stringContaining('amirziaei.me/cv'),
    ]),
  )
})

async function expectCv(cv: string) {
  await vi.waitFor(async () => {
    const response = await site.get('/cv')
    expect(response.status).toBe(200)
    expect(await response.text()).toBe(cv)
  })
}
