import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, expect, inject, test } from 'vitest'
import { startSite } from './site'
import { parseXml } from './xml'

// The site built from the fixture content in test/fixtures/articles (see
// test/global-setup.ts), to prove what a build actually ships.

// Appear only in the bodies of test/fixtures/articles/*.mdx.
const draftMarker = 'DRAFT-MARKER-7f3c9a1e'
const publishedMarker = 'The body of a Published Article from the fixture'

let site: Awaited<ReturnType<typeof startSite>>

beforeEach(async () => {
  site = await startSite(inject('fixtureBuild'))
})

afterEach(async () => {
  await site.stop()
})

test('serves a Published Article from the content root it was built from', async () => {
  const response = await site.get('/blog/a-published-article')

  expect(response.status).toBe(200)
  expect(await response.text()).toContain(`<p>${publishedMarker} content.</p>`)
})

test('serves a folder Article with the component it imports from its folder', async () => {
  const response = await site.get('/blog/a-folder-article')

  expect(response.status).toBe(200)
  expect(await response.text()).toContain(
    `<aside data-callout="">Rendered by a component from the Article&#x27;s own folder.</aside>`,
  )
})

test('serves the image a folder Article imports from a hashed URL', async () => {
  const html = await (await site.get('/blog/a-folder-article')).text()
  const src = /<img src="([^"]+)" alt="A diagram from the Article/.exec(
    html,
  )?.[1]

  expect(src).toMatch(/^\/assets\/diagram-[\w-]{8,}\.png$/)
  const image = await site.get(src!)
  expect(image.status).toBe(200)
  expect(image.headers.get('Content-Type')).toBe('image/png')
  expect(Buffer.from(await image.arrayBuffer())).toEqual(
    readFileSync('test/fixtures/articles/a-folder-article/diagram.png'),
  )
})

test('lets browsers cache an imported file for good, since its URL is hashed', async () => {
  const html = await (await site.get('/blog/a-folder-article')).text()
  const src = /<img src="([^"]+)" alt="A diagram from the Article/.exec(
    html,
  )?.[1]

  const image = await site.get(src!)
  expect(image.headers.get('Cache-Control')).toBe(
    'public, max-age=31536000, immutable',
  )
})

test('leaves unhashed static files revalidating', async () => {
  const icon = await site.get('/favicon.svg')

  expect(icon.status).toBe(200)
  expect(icon.headers.get('Cache-Control') ?? '').not.toContain('immutable')
})

test("highlights an Article's code blocks in the server-rendered HTML", async () => {
  const html = await (await site.get('/blog/a-folder-article')).text()

  expect(html).toMatch(/<pre class="shiki[^"]*"/)
  // Each token carries its own colour, so the browser needs no JavaScript.
  expect(html).toMatch(
    /<span style="[^"]*color:#[\dA-F]{6}[^"]*">const<\/span>/i,
  )
})

test('ships no highlighter in the client bundle or the Worker', () => {
  // Strings minifying can't remove, one for each part of Shiki: its core
  // names its errors, every grammar declares a scopeName, every theme lists
  // tokenColors, and both regex engines name Oniguruma in their messages.
  const markers = ['ShikiError', 'scopeName', 'tokenColors', 'Oniguruma']
  for (const [file, content] of filesIn(inject('fixtureBuild'))) {
    for (const marker of markers) expect(content, file).not.toContain(marker)
  }
})

test('shows when an Article was updated', async () => {
  const html = await (await site.get('/blog/a-published-article')).text()

  expect(html).toContain(
    '<time dateTime="2025-03-15T00:00:00.000Z">15 March 2025</time>',
  )
})

test("answers a Draft's URL with the page-not-found response", async () => {
  const response = await site.get('/blog/a-draft')

  expect(response.status).toBe(404)
  expect(await response.text()).toContain('<title>Page not found</title>')
})

test('lists Published Articles on the Blog newest first', async () => {
  const html = await (await site.get('/blog')).text()
  const links = [...html.matchAll(/href="\/blog\/([^"]+)"/g)].map(
    match => match[1],
  )

  // Published 1 March and 1 February 2025.
  expect(links).toEqual(['a-published-article', 'a-folder-article'])
})

test('leaves Drafts off the Blog', async () => {
  const html = await (await site.get('/blog')).text()

  expect(html).toContain('href="/blog/a-published-article"')
  expect(html).not.toContain('href="/blog/a-draft"')
  expect(html).not.toContain('A Draft')
})

test('leaves Drafts out of the RSS feed', async () => {
  const feed = await (await site.get('/blog/rss.xml')).text()

  expect(feed).toContain('https://amirziaei.me/blog/a-published-article')
  expect(feed).not.toContain('a-draft')
  expect(feed).not.toContain('A Draft')
})

test('leaves Drafts out of the sitemap, dating Articles by their last update', async () => {
  const { urlset } = parseXml(await (await site.get('/sitemap.xml')).text())

  expect(urlset.url).toContainEqual({
    loc: 'https://amirziaei.me/blog/a-published-article',
    lastmod: '2025-03-15',
  })
  expect(JSON.stringify(urlset)).not.toContain('a-draft')
})

test('ships no trace of a Draft in the server or client build', () => {
  for (const [file, content] of filesIn(inject('fixtureBuild'))) {
    expect(content, file).not.toContain(draftMarker)
  }
})

test('keeps fixture content out of the production build', () => {
  for (const [file, content] of filesIn('build')) {
    expect(content, file).not.toContain(draftMarker)
    expect(content, file).not.toContain(publishedMarker)
  }
})

test('leaves Wrangler deploying the production build', () => {
  const deploy = JSON.parse(
    readFileSync('.wrangler/deploy/config.json', 'utf8'),
  )

  expect(path.resolve('.wrangler/deploy', deploy.configPath)).toBe(
    path.resolve('build/server/wrangler.json'),
  )
})

/** Every file under `directory`, as [path, text], failing if there are none. */
function filesIn(directory: string): Array<[string, string]> {
  const files = globSync('**/*', { cwd: directory, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => path.join(entry.parentPath, entry.name))
  expect(files.length, directory).toBeGreaterThan(0)
  return files.map(file => [file, readFileSync(file, 'utf8')])
}
