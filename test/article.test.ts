import { afterEach, beforeEach, expect, test } from 'vitest'
import { startSite } from './site'

let site: Awaited<ReturnType<typeof startSite>>

beforeEach(async () => {
  site = await startSite()
})

afterEach(async () => {
  await site.stop()
})

test('renders an Article with its title and body', async () => {
  const response = await site.get('/blog/hello-world')

  expect(response.status).toBe(200)
  const html = await response.text()
  expect(html).toContain('<title>Hello world!</title>')
  expect(html).toContain('<h1 class="text-lg">Hello world!</h1>')
  expect(html).toContain('<p>This is my first blog post, Internet!</p>')
})

test("describes an Article with its frontmatter's description", async () => {
  const html = await (await site.get('/blog/hello-world')).text()

  expect(html).toContain(
    '<meta name="description" content="The first Article on this site."/>',
  )
})

test('responds with a 404 page for an article that does not exist', async () => {
  const response = await site.get('/blog/no-such-article')

  expect(response.status).toBe(404)
  const html = await response.text()
  expect(html).toContain('<title>Page not found</title>')
  expect(html).toContain('The requested page could not be found.')
})
