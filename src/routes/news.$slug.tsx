import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { Lost } from '../components/Lost'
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
    <Lost>
      <p>
        Inlägget finns inte. Se <Link to="/news">alla nyheter</Link>.
      </p>
    </Lost>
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
