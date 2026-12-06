import { Link } from 'react-router'
import type { Route } from './+types/blog'
import { articles } from '~/articles'
import { DraftBadge } from '~/components/draft-badge'
import { formatDate } from '~/lib/date'

export function meta({}: Route.MetaArgs) {
  return [{ title: 'Amir Ziaei Blog' }]
}

export async function loader({}: Route.LoaderArgs) {
  return { articles: await articles.all() }
}

export default function Blog({ loaderData }: Route.ComponentProps) {
  const { articles } = loaderData
  return (
    <>
      {articles.map(article => (
        <article key={article.slug} className="border-b-2 px-4 py-2">
          <Link to={`/blog/${article.slug}`}>
            <div className="flex justify-between">
              <h2>
                {article.title}
                {article.status === 'draft' && <DraftBadge />}
              </h2>
              <time dateTime={article.publishedAt.toISOString()}>
                {formatDate(article.publishedAt)}
              </time>
            </div>
          </Link>
        </article>
      ))}
    </>
  )
}
