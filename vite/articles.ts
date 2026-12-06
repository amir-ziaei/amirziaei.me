import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parse as parseYaml } from 'yaml'
import type { Plugin } from 'vite'
import { catalog, type ArticleSource, type Mode } from './catalog.ts'

// The site reaches Articles only through `virtual:articles`, which this
// plugin generates at build time from the MDX files under the content root.
// The Article catalog decides which Articles exist; only those get an import,
// so content the catalog leaves out (Drafts in production) is never bundled.
const id = 'virtual:articles'
const resolvedId = '\0' + id

export function articles({
  root = 'content/articles',
}: { root?: string } = {}): Plugin {
  let contentRoot = ''
  let mode: Mode = 'production'

  return {
    name: 'articles',
    configResolved(config) {
      contentRoot = path.resolve(config.root, root)
      // Only the dev server shows Drafts; every build is treated as production.
      mode = config.command === 'serve' ? 'development' : 'production'
    },
    resolveId(source) {
      if (source === id) return resolvedId
    },
    load(loadId) {
      if (loadId !== resolvedId) return
      const sources = globSync(['*.mdx', '*/index.mdx'], {
        cwd: contentRoot,
      }).map(file => {
        const fullPath = path.join(contentRoot, file)
        this.addWatchFile(fullPath)
        return readSource(fullPath, file.split(path.sep).join('/'))
      })
      const entries = catalog(sources, mode).map(
        ({ path: file, ...metadata }) =>
          `  { ...${JSON.stringify(metadata)}, load: () => import(${JSON.stringify(path.join(contentRoot, file))}) },`,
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

/** Reads an Article's frontmatter; the catalog judges whether it is valid. */
function readSource(fullPath: string, file: string): ArticleSource {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(
    readFileSync(fullPath, 'utf8'),
  )
  try {
    return { path: file, frontmatter: match ? parseYaml(match[1]) : undefined }
  } catch (error) {
    throw new Error(
      `Invalid Article content:\n  ${file}: frontmatter is not valid YAML`,
      {
        cause: error,
      },
    )
  }
}
