import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import mdx from '@mdx-js/rollup'
import remarkFrontmatter from 'remark-frontmatter'
import { createServer, type ViteDevServer } from 'vite'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { articles } from '../vite/articles.ts'

// The articles plugin on a Vite dev server: which edits to content make the
// browser reload, and which leave the MDX plugin's hot updates alone.

let root: string
let server: ViteDevServer
let reloads: number

beforeEach(async () => {
  root = await realpath(await mkdtemp(path.join(tmpdir(), 'amirziaei-dev-')))
  await writeArticle('one.mdx', 'One', 'The first body.')
  server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    // The test tells the plugin about file events itself.
    server: { middlewareMode: true, watch: null, hmr: false },
    plugins: [
      articles({ root: 'content/articles' }),
      mdx({ remarkPlugins: [remarkFrontmatter] }),
    ],
  })
  reloads = 0
  const send = server.ws.send.bind(server.ws)
  server.ws.send = ((payload: { type?: string }, ...rest: Array<never>) => {
    if (payload?.type === 'full-reload') reloads++
    return send(payload as never, ...rest)
  }) as typeof server.ws.send
  await titles()
})

afterEach(async () => {
  await server.close()
  await rm(root, { recursive: true, force: true })
})

test('reloads with the new metadata when an Article’s frontmatter changes', async () => {
  const file = await writeArticle('one.mdx', 'One, renamed', 'The first body.')
  server.watcher.emit('change', file)

  expect(reloads).toBe(1)
  expect(await titles()).toEqual(['One, renamed'])
})

test('leaves a change to an Article’s body to hot updates', async () => {
  const file = await writeArticle('one.mdx', 'One', 'An edited body.')
  server.watcher.emit('change', file)

  expect(reloads).toBe(0)
})

test('reloads with the new list when an Article is added', async () => {
  const file = await writeArticle('two.mdx', 'Two', 'The second body.')
  server.watcher.emit('add', file)

  expect(reloads).toBe(1)
  expect(await titles()).toEqual(['One', 'Two'])
})

test('ignores MDX in a folder that only shares the content root’s prefix', async () => {
  const file = path.join(root, 'content/articles-old/old.mdx')
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, frontmatter('Old') + 'An old body.\n')
  server.watcher.emit('add', file)
  server.watcher.emit('change', file)

  expect(reloads).toBe(0)
})

async function titles(): Promise<Array<string>> {
  const module = await server.ssrLoadModule('virtual:articles')
  return (module.default as Array<{ title: string }>)
    .map(article => article.title)
    .sort()
}

async function writeArticle(name: string, title: string, body: string) {
  const file = path.join(root, 'content/articles', name)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, frontmatter(title) + body + '\n')
  return file
}

function frontmatter(title: string) {
  return `---\ntitle: ${title}\nstatus: published\npublishedAt: 2025-01-19\ndescription: About ${title}.\n---\n\n`
}
