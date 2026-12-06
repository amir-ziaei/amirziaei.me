import { use } from 'react'
import { data } from 'react-router'
import { articles } from '~/articles'
import { DraftBadge } from '~/components/draft-badge'
import { formatDate } from '~/lib/date'
import type { Route } from './+types/article'

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: loaderData?.article.title }]
}

export async function loader({ params }: Route.LoaderArgs) {
  const found = await articles.find(params.slug)
  if (!found) {
    throw data('Article not found', { status: 404 })
  }
  // A compiled component can't travel to the browser; the page gets it
  // from the Articles interface instead, on the server and in the browser.
  const { Content: _, ...article } = found
  return { article }
}

export default function Article({ loaderData }: Route.ComponentProps) {
  const { article } = loaderData
  return (
    <article className="p-4">
      <header className="mb-4 flex justify-between">
        <h1 className="text-lg">
          {article.title}
          {article.status === 'draft' && <DraftBadge />}
        </h1>
        <time dateTime={article.publishedAt.toISOString()}>
          {formatDate(article.publishedAt)}
        </time>
      </header>
      <ArticleBody slug={article.slug} />
    </article>
  )
}

function ArticleBody({ slug }: { slug: string }) {
  const article = use(articles.find(slug))
  if (!article) return null
  const { Content } = article
  return <Content />
}
