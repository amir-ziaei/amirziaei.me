import type { MDXContent } from 'mdx/types'
import sources from 'virtual:articles'
import type { ArticleMetadata } from '../vite/catalog'

// The one way the site reaches Articles. Articles are MDX compiled into the
// build today (ADR 0001); delivering them at runtime later means replacing
// this module and nothing that uses it.

/** What a page needs to list or describe an Article. Serializable. */
export type ArticleSummary = Omit<
  ArticleMetadata,
  'publishedAt' | 'updatedAt'
> & {
  publishedAt: Date
  updatedAt?: Date
}

export type Article = ArticleSummary & {
  /** The compiled MDX body. */
  Content: MDXContent
}

// Drafts only exist in development; production builds leave them out.
const summaries: Array<ArticleSummary> = sources.map(
  ({ load: _, publishedAt, updatedAt, ...metadata }) => ({
    ...metadata,
    publishedAt: new Date(publishedAt),
    updatedAt: updatedAt ? new Date(updatedAt) : undefined,
  }),
)

// One promise per Article, so a component can `use()` it across renders and
// on both server and client without suspending again once it has loaded.
const articlePromises = new Map<string, Promise<Article>>()

export const articles = {
  /** Every Article, newest first. */
  async all(): Promise<Array<ArticleSummary>> {
    return summaries
  },

  /** The Published Articles, newest first: what readers can find. */
  async published(): Promise<Array<ArticleSummary>> {
    return summaries.filter(article => article.status === 'published')
  },

  /** The Article with this slug, with its body, or undefined. */
  find(slug: string): Promise<Article | undefined> {
    const index = sources.findIndex(source => source.slug === slug)
    if (index === -1) return Promise.resolve(undefined)
    let article = articlePromises.get(slug)
    if (!article) {
      article = sources[index]
        .load()
        .then(module => ({ ...summaries[index], Content: module.default }))
        .catch((error: unknown) => {
          // Let a later attempt retry, e.g. after a failed chunk download.
          articlePromises.delete(slug)
          throw error
        })
      articlePromises.set(slug, article)
    }
    return article
  },
}
