import { afterEach, beforeEach, expect, test } from 'vitest'
import { startSite } from './site'
import { parseXml } from './xml'

let site: Awaited<ReturnType<typeof startSite>>

beforeEach(async () => {
  site = await startSite()
})

afterEach(async () => {
  await site.stop()
})

test('lists Published Articles in the RSS feed', async () => {
  const response = await site.get('/blog/rss.xml')

  expect(response.status).toBe(200)
  expect(response.headers.get('Content-Type')).toMatch(/^application\/rss\+xml/)
  const { rss } = parseXml(await response.text())
  expect(rss['@version']).toBe('2.0')
  expect(rss.channel.link).toBe('https://amirziaei.me/blog')
  expect(rss.channel.item).toContainEqual({
    title: 'Hello world!',
    link: 'https://amirziaei.me/blog/hello-world',
    guid: 'https://amirziaei.me/blog/hello-world',
    pubDate: 'Sun, 19 Jan 2025 00:00:00 GMT',
    description: 'The first Article on this site.',
  })
})

test('lists the pages and Published Articles in the sitemap', async () => {
  const response = await site.get('/sitemap.xml')

  expect(response.status).toBe(200)
  expect(response.headers.get('Content-Type')).toMatch(/^application\/xml/)
  const { urlset } = parseXml(await response.text())
  expect(urlset['@xmlns']).toBe('http://www.sitemaps.org/schemas/sitemap/0.9')
  expect(urlset.url).toEqual(
    expect.arrayContaining([
      { loc: 'https://amirziaei.me/' },
      { loc: 'https://amirziaei.me/cv' },
      { loc: 'https://amirziaei.me/blog' },
      { loc: 'https://amirziaei.me/blog/hello-world', lastmod: '2025-01-19' },
    ]),
  )
})
