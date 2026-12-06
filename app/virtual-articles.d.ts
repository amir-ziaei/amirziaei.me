// Generated at build time by vite/articles.ts from the MDX files under the
// content root. Only app/articles.ts may import it.
declare module 'virtual:articles' {
  import type { MDXContent } from 'mdx/types'

  const articles: Array<{
    slug: string
    title: string
    status: string
    publishedAt: string
    description?: string
    load: () => Promise<{ default: MDXContent }>
  }>
  export default articles
}
