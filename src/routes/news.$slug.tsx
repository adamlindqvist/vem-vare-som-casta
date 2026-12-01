import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { getPost } from '../lib/news'
import { formatDate } from '../lib/format'

export const Route = createFileRoute('/news/$slug')({
  loader: ({ params }) => {
    const post = getPost(params.slug)
    if (!post) throw notFound()
    return post
  },
  head: ({ loaderData }) => ({ meta: [{ title: loaderData?.title ?? 'News' }] }),
  component: Post,
  notFoundComponent: () => (
    <main className="page prose">
      <h1>Post not found</h1>
      <p>
        See <Link to="/news">all news</Link>.
      </p>
    </main>
  ),
})

function Post() {
  const post = Route.useLoaderData()
  return (
    <main className="page">
      <article className="prose">
        <h1>{post.title}</h1>
        <p className="byline">
          {formatDate(Date.parse(post.date))}
          {post.author && `, by ${post.author}`}
        </p>
        <div dangerouslySetInnerHTML={{ __html: post.html }} />
        <p>
          <Link to="/news">All news</Link>
        </p>
      </article>
    </main>
  )
}
