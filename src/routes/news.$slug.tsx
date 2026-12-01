import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { getPost } from '../lib/news'
import { formatDate } from '../lib/format'

export const Route = createFileRoute('/news/$slug')({
  loader: ({ params }) => {
    const post = getPost(params.slug)
    if (!post) throw notFound()
    return post
  },
  head: ({ loaderData }) => ({ meta: [{ title: loaderData?.title ?? 'Nyheter' }] }),
  component: Post,
  notFoundComponent: () => (
    <main className="page prose" lang="sv">
      <h1>Inlägget finns inte</h1>
      <p>
        Se <Link to="/news">alla nyheter</Link>.
      </p>
    </main>
  ),
})

function Post() {
  const post = Route.useLoaderData()
  return (
    <main className="page">
      <article className="prose" lang="sv">
        <h1>{post.title}</h1>
        <p className="byline">
          {formatDate(Date.parse(post.date), 'sv-SE')}
          {post.author && `, av ${post.author}`}
        </p>
        <div dangerouslySetInnerHTML={{ __html: post.html }} />
        <p>
          <Link to="/news">Alla nyheter</Link>
        </p>
      </article>
    </main>
  )
}
