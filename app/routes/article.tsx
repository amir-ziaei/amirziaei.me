import { articleDb } from '~/db'
import type { Route } from './+types/article'
import { data } from 'react-router'
import { formatDate } from '~/lib/date'

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: loaderData?.article.title }]
}

export async function loader({ params }: Route.LoaderArgs) {
  const article = articleDb.find(params.slug)
  if (!article) {
    throw data('Article not found', { status: 404 })
  }
  return { article }
}

export default function Blog({ loaderData }: Route.ComponentProps) {
  const { article } = loaderData
  return (
    <article className="p-4">
      <header className="mb-4 flex justify-between">
        <h1 className="text-lg">{article.title}</h1>
        <time dateTime={article.createdAt.toISOString()}>
          {formatDate(article.createdAt)}
        </time>
      </header>
      <main>
        <p>{article.content}</p>
      </main>
    </article>
  )
}
