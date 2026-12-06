import type { MDXContent } from 'mdx/types'
import sources from 'virtual:articles'

// The one way the site reaches Articles. Articles are MDX compiled into the
// build today (ADR 0001); delivering them at runtime later means replacing
// this module and nothing that uses it.

/** What a page needs to list or describe an Article. Serializable. */
export type ArticleSummary = {
  slug: string
  title: string
  /** Drafts only exist in development; production builds leave them out. */
  status: 'draft' | 'published'
  publishedAt: Date
  updatedAt?: Date
  description?: string
}

export type Article = ArticleSummary & {
  /** The compiled MDX body. */
  Content: MDXContent
}

const summaries: Array<ArticleSummary> = sources.map(source => ({
  slug: source.slug,
  title: source.title,
  status: source.status,
  publishedAt: new Date(source.publishedAt),
  updatedAt: source.updatedAt ? new Date(source.updatedAt) : undefined,
  description: source.description,
}))

// One promise per Article, so a component can `use()` it across renders and
// on both server and client without suspending again once it has loaded.
const loaded = new Map<string, Promise<Article>>()

export const articles = {
  /** Every Article, newest first. */
  async all(): Promise<Array<ArticleSummary>> {
    return summaries
  },

  /** The Article with this slug, with its body, or undefined. */
  find(slug: string): Promise<Article | undefined> {
    const index = sources.findIndex(source => source.slug === slug)
    if (index === -1) return Promise.resolve(undefined)
    let article = loaded.get(slug)
    if (!article) {
      article = sources[index]
        .load()
        .then(module => ({ ...summaries[index], Content: module.default }))
        .catch((error: unknown) => {
          // Let a later attempt retry, e.g. after a failed chunk download.
          loaded.delete(slug)
          throw error
        })
      loaded.set(slug, article)
    }
    return article
  },
}
