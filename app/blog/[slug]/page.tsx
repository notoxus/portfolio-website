import { notFound } from 'next/navigation'
import { CustomMDX } from 'app/components/mdx'
import { formatDate, getBlogPosts } from 'lib/blog-utils'
import { baseUrl } from 'lib/constants'
import Comments from 'app/components/Comments'
import { ViewTracker } from 'app/components/ViewTracker'
import TableOfContents from 'app/components/TableOfContents'
import { BlogMenuBuilder, extractHeadings } from 'lib/composite/menu-node'

export async function generateStaticParams() {
  let posts = await getBlogPosts()
  return posts.map((post) => ({ slug: post.slug }))
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params
  let post = (await getBlogPosts()).find((post) => post.slug === resolvedParams.slug)
  if (!post) return

  let { title, publishedAt: publishedTime, summary: description, image } = post.metadata
  let ogImage = image ? image : `${baseUrl}/og?title=${encodeURIComponent(title)}`

  return {
    title,
    description,
    alternates: {
      canonical: `${baseUrl}/blog/${post.slug}`,
    },
    openGraph: {
      title,
      description,
      type: 'article',
      publishedTime,
      url: `${baseUrl}/blog/${post.slug}`,
      images: [{ url: ogImage }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  }
}

export default async function Blog({ params }) {
  const resolvedParams = await params
  let post = (await getBlogPosts()).find((post) => post.slug === resolvedParams.slug)

  if (!post) notFound()

  const headings = extractHeadings(post.content)
  const tocTree = BlogMenuBuilder.headingsTOC(headings)

  return (
    <section>
      <ViewTracker slug={post.slug} />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: post.metadata.title,
            datePublished: post.metadata.publishedAt,
            dateModified: post.metadata.publishedAt,
            description: post.metadata.summary,
            image: post.metadata.image
              ? `${baseUrl}${post.metadata.image}`
              : `/og?title=${encodeURIComponent(post.metadata.title)}`,
            url: `${baseUrl}/blog/${post.slug}`,
            author: { '@type': 'Person', name: 'Phuoc Thinh' },
          }),
        }}
      />

      <h1 className="title font-semibold text-2xl tracking-tighter">
        {post.metadata.title}
      </h1>
      <div className="flex flex-wrap justify-between items-center gap-3 mt-2 mb-8 text-sm">
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {formatDate(post.metadata.publishedAt)}
        </p>
        {post.metadata.category && (
          <span className="text-xs text-neutral-400 dark:text-neutral-500 bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded-full">
            {post.metadata.category}
          </span>
        )}
      </div>

      <div className="flex flex-col xl:flex-row gap-8 xl:gap-10 items-start">
        <div className="flex-1 min-w-0 w-full">
          <article className="prose max-w-none">
            <CustomMDX source={post.content} />
          </article>
        </div>

        {tocTree.length > 0 && (
          <div className="w-full xl:w-56 flex-shrink-0 xl:sticky xl:top-24">
            <TableOfContents tree={tocTree} />
          </div>
        )}
      </div>

      {/* Comments section - Observer pattern connects comments to GitHub Issues */}
      <Comments slug={post.slug} />
    </section>
  )
}
