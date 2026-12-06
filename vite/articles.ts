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
  // The frontmatter each Article had when the list was last generated, so the
  // dev server can tell a metadata edit from a body edit.
  const frontmatterByFile = new Map<string, string>()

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
      frontmatterByFile.clear()
      const sources = globSync(['*.mdx', '*/index.mdx'], {
        cwd: contentRoot,
      }).map(file => {
        const fullPath = path.join(contentRoot, file)
        this.addWatchFile(fullPath)
        const source = readSource(fullPath, file.split(path.sep).join('/'))
        frontmatterByFile.set(fullPath, JSON.stringify(source.frontmatter))
        return source
      })
      const entries = catalog(sources, mode).map(
        ({ path: file, ...metadata }) =>
          `  { ...${toJsLiteral(metadata)}, load: () => import(${toJsLiteral(path.join(contentRoot, file))}) },`,
      )
      return `export default [\n${entries.join('\n')}\n]\n`
    },
    configureServer(server) {
      const isArticle = (file: string) => {
        const relative = path.relative(contentRoot, file)
        return (
          !relative.startsWith('..') &&
          !path.isAbsolute(relative) &&
          file.endsWith('.mdx')
        )
      }
      const refresh = () => {
        for (const environment of Object.values(server.environments)) {
          const module = environment.moduleGraph.getModuleById(resolvedId)
          if (module) environment.moduleGraph.invalidateModule(module)
        }
        server.ws.send({ type: 'full-reload' })
      }
      // A new or removed Article changes the list, so regenerate it.
      const onAddOrUnlink = (file: string) => {
        if (isArticle(file)) refresh()
      }
      // So does an edit to an Article's frontmatter. An edit to its body is
      // the MDX plugin's to hot-update.
      const onChange = (file: string) => {
        if (!isArticle(file) || !frontmatterByFile.has(file)) return
        let frontmatter: string | undefined
        try {
          frontmatter = JSON.stringify(
            readSource(file, path.relative(contentRoot, file)).frontmatter,
          )
        } catch {
          // Invalid YAML: regenerate the list so the error shows.
        }
        if (frontmatter !== frontmatterByFile.get(file)) refresh()
      }
      server.watcher.on('add', onAddOrUnlink)
      server.watcher.on('unlink', onAddOrUnlink)
      server.watcher.on('change', onChange)
    },
  }
}

const unsafeCharacters: Record<string, string> = {
  '<': '\\u003C',
  '>': '\\u003E',
  '/': '\\u002F',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
}

/**
 * Serializes a value as a JavaScript literal that is safe to splice into
 * generated code, wherever the value came from. JSON escapes quotes and
 * backslashes; this also escapes the characters that could close a `<script>`
 * or comment, or end a line in older engines, should the code ever be inlined.
 */
export function toJsLiteral(value: unknown): string {
  return JSON.stringify(value).replace(
    /[<>/\u2028\u2029]/g,
    character => unsafeCharacters[character],
  )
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
