import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parse as parseYaml } from 'yaml'
import type { Plugin } from 'vite'

// The site reaches Articles only through `virtual:articles`, which this
// plugin generates at build time from the MDX files under the content root.
// Deciding here which MDX modules get an import is what lets a later rule
// (Drafts never ship) keep content out of the bundle entirely.
const id = 'virtual:articles'
const resolvedId = '\0' + id

export function articles({
  root = 'content/articles',
}: { root?: string } = {}): Plugin {
  let contentRoot = ''

  return {
    name: 'articles',
    configResolved(config) {
      contentRoot = path.resolve(config.root, root)
    },
    resolveId(source) {
      if (source === id) return resolvedId
    },
    load(loadId) {
      if (loadId !== resolvedId) return
      const sources = globSync('*.mdx', { cwd: contentRoot }).map(file => {
        const fullPath = path.join(contentRoot, file)
        this.addWatchFile(fullPath)
        return {
          path: fullPath,
          slug: path.basename(file, '.mdx'),
          ...readMetadata(fullPath),
        }
      })
      sources.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      const entries = sources.map(
        ({ path: modulePath, ...metadata }) =>
          `  { ...${JSON.stringify(metadata)}, load: () => import(${JSON.stringify(modulePath)}) },`,
      )
      return `export default [\n${entries.join('\n')}\n]\n`
    },
    configureServer(server) {
      // A new or removed Article changes the list, so regenerate it.
      const refresh = (file: string) => {
        if (!file.startsWith(contentRoot) || !file.endsWith('.mdx')) return
        for (const environment of Object.values(server.environments)) {
          const module = environment.moduleGraph.getModuleById(resolvedId)
          if (module) environment.moduleGraph.invalidateModule(module)
        }
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('add', refresh)
      server.watcher.on('unlink', refresh)
      server.watcher.on('change', refresh)
    },
  }
}

// Only a minimal check for now; the Article catalog will own the full rules.
function readMetadata(file: string) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(file, 'utf8'))
  const frontmatter = match ? parseYaml(match[1]) : {}
  const field = (name: string) => {
    const value = frontmatter?.[name]
    if (typeof value !== 'string' || value === '') {
      throw new Error(`${file}: frontmatter field "${name}" is missing`)
    }
    return value
  }
  return {
    title: field('title'),
    status: field('status'),
    publishedAt: field('publishedAt'),
    description:
      typeof frontmatter?.description === 'string'
        ? frontmatter.description
        : undefined,
  }
}
