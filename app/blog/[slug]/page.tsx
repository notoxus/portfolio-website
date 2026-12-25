import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CustomMDX } from 'app/components/mdx'
import { formatDate, getBlogPosts } from 'lib/blog-utils'
import {
  findTranslationPost,
  getRelevantPosts,
  resolvePostLanguage,
  type BlogLanguage,
} from 'lib/blog-relations'
import { baseUrl } from 'lib/constants'
import Comments from 'app/components/Comments'
import { ViewTracker } from 'app/components/ViewTracker'
import TableOfContents from 'app/components/TableOfContents'
import { BlogMenuBuilder, extractHeadings } from 'lib/composite/menu-node'

const LANG_OPTIONS: Array<{ value: BlogLanguage; label: string; title: string }> = [
  { value: 'vi', label: 'VI', title: 'Tiếng Việt' },
  { value: 'en', label: 'EN', title: 'English' },
]

export async function generateStaticParams() {
  const posts = await getBlogPosts()
  return posts.map((post) => ({ slug: post.slug }))
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params
  const post = (await getBlogPosts()).find((post) => post.slug === resolvedParams.slug)
  if (!post) return

  const { title, publishedAt: publishedTime, summary: description, image } = post.metadata
  const ogImage = image ? image : `${baseUrl}/og?title=${encodeURIComponent(title)}`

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
  const allPosts = await getBlogPosts()
  const post = allPosts.find((p) => p.slug === resolvedParams.slug)

  if (!post) notFound()

  const currentLang = resolvePostLanguage(post)
  const translation = findTranslationPost(post, allPosts)
  const relevantPosts = getRelevantPosts(post, allPosts, 3)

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

      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="title min-w-0 flex-1 font-semibold text-2xl tracking-tighter">
          {post.metadata.title}
        </h1>

        {/* Language switcher (VI / EN) on the top-right */}
        <nav
          aria-label="Switch post language"
          className="inline-flex shrink-0 items-center rounded-lg border border-neutral-200 bg-white/80 p-0.5 text-xs dark:border-neutral-800 dark:bg-neutral-950/80"
        >
          {LANG_OPTIONS.map((option) => {
            const isActive = option.value === currentLang
            if (isActive) {
              return (
                <span
                  key={option.value}
                  aria-current="true"
                  title={option.title}
                  className="rounded-md bg-neutral-900 px-2.5 py-1 font-mono font-semibold text-white dark:bg-neutral-100 dark:text-neutral-950"
                >
                  {option.label}
                </span>
              )
            }

            if (translation && resolvePostLanguage(translation) === option.value) {
              return (
                <Link
                  key={option.value}
                  href={`/blog/${translation.slug}`}
                  title={`Switch to ${option.title}`}
                  className="rounded-md px-2.5 py-1 font-mono font-medium text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                >
                  {option.label}
                </Link>
              )
            }

            return (
              <span
                key={option.value}
                title={`${option.title} translation not available yet`}
                className="cursor-not-allowed rounded-md px-2.5 py-1 font-mono text-neutral-300 dark:text-neutral-700"
              >
                {option.label}
              </span>
            )
          })}
        </nav>
      </div>

      <div className="mt-2 mb-8 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {formatDate(post.metadata.publishedAt)}
        </p>
        {post.metadata.category && (
          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
            {post.metadata.category}
          </span>
        )}
      </div>

      <div className="flex flex-col items-start gap-8 xl:flex-row xl:gap-10">
        <div className="w-full min-w-0 flex-1">
          <article className="prose max-w-none">
            <CustomMDX source={post.content} />
          </article>
        </div>

        {(tocTree.length > 0 || relevantPosts.length > 0) && (
          <div className="w-full flex-shrink-0 space-y-8 xl:sticky xl:top-24 xl:max-h-[calc(100vh-8rem)] xl:w-56 xl:overflow-y-auto">
            {tocTree.length > 0 && <TableOfContents tree={tocTree} />}

            {relevantPosts.length > 0 && (
              <aside className="border-t border-neutral-200 pt-6 dark:border-neutral-800">
                <div className="mb-3 text-[11px] font-black uppercase tracking-[0.2em] text-neutral-400 dark:text-neutral-500">
                  Relevant blogs
                </div>
                <ul className="space-y-3">
                  {relevantPosts.map((related) => {
                    const relatedLang = resolvePostLanguage(related)
                    return (
                      <li key={related.slug}>
                        <Link
                          href={`/blog/${related.slug}`}
                          className="group block rounded-lg border border-neutral-200/80 bg-white/60 p-2.5 transition hover:border-blue-500/60 hover:bg-white dark:border-neutral-800 dark:bg-neutral-950/60 dark:hover:border-blue-400/60"
                        >
                          <p className="line-clamp-2 text-xs font-medium leading-4 text-neutral-800 transition-colors group-hover:text-blue-600 dark:text-neutral-200 dark:group-hover:text-blue-400">
                            {related.metadata.title}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-neutral-400 dark:text-neutral-500">
                            <span className="truncate font-mono">
                              {formatDate(related.metadata.publishedAt)}
                            </span>
                            <span className="shrink-0 rounded bg-blue-500/10 px-1.5 py-0.5 font-mono font-semibold uppercase text-blue-600 dark:text-blue-300">
                              {relatedLang}
                            </span>
                          </div>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </aside>
            )}
          </div>
        )}
      </div>

      {/* Comments section - Observer pattern connects comments to GitHub Issues */}
      <Comments slug={post.slug} />
    </section>
  )
}
