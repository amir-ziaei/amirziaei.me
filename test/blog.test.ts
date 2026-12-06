import { afterEach, beforeEach, expect, test } from 'vitest'
import { startSite } from './site'

let site: Awaited<ReturnType<typeof startSite>>

beforeEach(async () => {
  site = await startSite()
})

afterEach(async () => {
  await site.stop()
})

test('shows article dates the same way wherever the page is rendered', async () => {
  const html = await (await site.get('/blog/hello-world')).text()

  expect(html).toContain(
    '<time dateTime="2025-01-19T00:00:00.000Z">19 January 2025</time>',
  )
})

test('lists Articles with their links and dates', async () => {
  const response = await site.get('/blog')

  expect(response.status).toBe(200)
  const html = await response.text()
  expect(html).toContain('href="/blog/hello-world"')
  expect(html).toContain('<h2>Hello world!</h2>')
  expect(html).toContain(
    '<time dateTime="2025-01-19T00:00:00.000Z">19 January 2025</time>',
  )
})
