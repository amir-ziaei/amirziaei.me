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
  expect(page.html).toContain('This is my first blog post, Internet!')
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

async function visit(path: string) {
  const response = await site.get(path)
  const html = await response.text()
  return {
    status: response.status,
    html,
    title: html.match(/<title>(.*?)<\/title>/)?.[1],
  }
}
