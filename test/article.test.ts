import { afterEach, beforeEach, expect, test } from 'vitest'
import { startSite } from './site'

let site: Awaited<ReturnType<typeof startSite>>

beforeEach(async () => {
  site = await startSite()
})

afterEach(async () => {
  await site.stop()
})

test('responds with a 404 page for an article that does not exist', async () => {
  const response = await site.get('/blog/no-such-article')

  expect(response.status).toBe(404)
  const html = await response.text()
  expect(html).toContain('<title>Page not found</title>')
  expect(html).toContain('The requested page could not be found.')
})
