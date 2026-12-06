import { articles } from '~/articles'
import { escapeXml, xmlResponse } from '~/lib/xml'
import type { Route } from './+types/sitemap'

const pages = ['/', '/cv', '/blog']

// The site's pages and Published Articles for search engines. Locations are
// absolute on the origin the sitemap was requested from.
export async function loader({ request }: Route.LoaderArgs) {
  const { origin } = new URL(request.url)
  const urls = [
    ...pages.map(page => url(origin + page)),
    ...(await articles.all())
      .filter(article => article.status === 'published')
      .map(article =>
        url(
          `${origin}/blog/${article.slug}`,
          article.updatedAt ?? article.publishedAt,
        ),
      ),
  ]

  return xmlResponse(
    [
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls,
      '</urlset>',
    ].join('\n'),
    'application/xml',
  )
}

function url(location: string, lastModified?: Date) {
  const lastmod = lastModified
    ? `<lastmod>${lastModified.toISOString().slice(0, 10)}</lastmod>`
    : ''
  return `<url><loc>${escapeXml(location)}</loc>${lastmod}</url>`
}
