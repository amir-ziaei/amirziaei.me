import { articles } from '~/articles'
import { escapeXml, xmlResponse } from '~/lib/xml'
import type { Route } from './+types/rss'

// The Blog as an RSS 2.0 feed of Published Articles, newest first. Links are
// absolute on the origin the feed was requested from, so a preview deployment
// links to itself.
export async function loader({ request }: Route.LoaderArgs) {
  const blog = `${new URL(request.url).origin}/blog`
  const items = (await articles.all())
    .filter(article => article.status === 'published')
    .map(article => {
      const link = escapeXml(`${blog}/${article.slug}`)
      const description = article.description
        ? `<description>${escapeXml(article.description)}</description>`
        : ''
      return `<item><title>${escapeXml(article.title)}</title><link>${link}</link><guid>${link}</guid><pubDate>${article.publishedAt.toUTCString()}</pubDate>${description}</item>`
    })

  return xmlResponse(
    [
      '<rss version="2.0">',
      '<channel>',
      '<title>Amir Ziaei Blog</title>',
      `<link>${escapeXml(blog)}</link>`,
      '<description>Articles by Amir Ziaei.</description>',
      ...items,
      '</channel>',
      '</rss>',
    ].join('\n'),
    'application/rss+xml',
  )
}
