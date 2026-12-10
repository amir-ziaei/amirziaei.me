import { afterEach, beforeEach, expect, test } from 'vitest'
import { startSite } from './site'

let site: Awaited<ReturnType<typeof startSite>>

beforeEach(async () => {
  site = await startSite()
})

afterEach(async () => {
  await site.stop()
})

test('shows who the site belongs to on the home page', async () => {
  const page = await visit('/')

  expect(page.status).toBe(200)
  expect(page.title).toBe('Amir Ziaei')
  expect(page.html).toContain('<h1 class="text-2xl">Amir Ziaei</h1>')
})

test('links to every article from the blog', async () => {
  const page = await visit('/blog')

  expect(page.status).toBe(200)
  expect(page.title).toBe('Amir Ziaei Blog')
  expect(page.html).toContain('href="/blog/hello-world"')
  expect(page.html).toContain('Hello world!')
})

test('shows an article', async () => {
  const page = await visit('/blog/hello-world')

  expect(page.status).toBe(200)
  expect(page.title).toBe('Hello world!')
  expect(page.html).toContain('This is my first Article, Internet!')
})

test('responds with 404 for an article that does not exist', async () => {
  const page = await visit('/blog/no-such-article')

  expect(page.status).toBe(404)
  expect(page.html).toContain('The requested page could not be found.')
})

test('responds with 404 for a page that does not exist', async () => {
  const page = await visit('/no-such-page')

  expect(page.status).toBe(404)
  expect(page.html).toContain('The requested page could not be found.')
})

test('marks the current section in the navigation', async () => {
  const page = await visit('/blog/hello-world')

  expect(page.html).toMatch(/<a aria-current="page"[^>]*href="\/blog"/)
})

test.each(['/blog/', '/blog/hello-world/', '/no-such-page/'])(
  'redirects %s to the same URL without the trailing slash',
  async path => {
    const response = await site.get(path)

    expect(response.status).toBe(308)
    expect(response.headers.get('Location')).toBe(path.slice(0, -1))
  },
)

test('keeps the query string when removing the trailing slash', async () => {
  const response = await site.get('/blog/?page=2')

  expect(response.status).toBe(308)
  expect(response.headers.get('Location')).toBe('/blog?page=2')
})

test('keeps the trailing-slash redirect on this site', async () => {
  const response = await site.get('//evil.com/')
  const target = new URL(response.headers.get('Location')!, site.origin)

  expect(response.status).toBe(308)
  expect(target.origin).toBe(site.origin)
})

test('redirects the speed-up talk to its slides', async () => {
  const response = await site.get('/talks/speed-up')

  expect(response.status).toBe(302)
  expect(response.headers.get('Location')).toBe(
    'https://slides.com/amirziaei/speed-up-or-lose-out',
  )
})

async function visit(path: string) {
  const response = await site.get(path)
  const html = await response.text()
  return {
    status: response.status,
    html,
    title: html.match(/<title>(.*?)<\/title>/)?.[1],
  }
}
