import { afterEach, beforeEach, expect, test } from 'vitest'
import { startSite } from './site'

let site: Awaited<ReturnType<typeof startSite>>

beforeEach(async () => {
  site = await startSite()
})

afterEach(async () => {
  await site.stop()
})

test('declares pages as UTF-8 HTML', async () => {
  const response = await site.get('/')
  await response.text()

  expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8')
})
