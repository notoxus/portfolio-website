import Link from 'next/link'
import { formatDate, getBlogPosts } from 'lib/blog-utils'
import { groupPostsByTranslation, type BlogLanguage } from 'lib/blog-relations'
import { StaggerContainer, StaggerItem } from 'app/components/FadeIn'
import { getSiteSettings } from 'lib/site-settings'
import { fontSizeStyle, responsiveFontSizeStyle } from 'lib/font-sizes'

const languageLabels: Record<BlogLanguage, string> = {
  vi: 'VI',
  en: 'EN',
}

export async function BlogPosts({
  limit,
  showSummaries = true,
  searchQuery = '',
}: {
  limit?: number
  showSummaries?: boolean
  searchQuery?: string
}) {
  const [allBlogs, settings] = await Promise.all([getBlogPosts(), getSiteSettings()])
  let groups = groupPostsByTranslation(allBlogs)

  if (searchQuery) {
    const q = searchQuery.toLowerCase()
    groups = groups.filter(({ primary, translation }) => {
      const matches = (item: typeof primary) =>
        item.metadata.title.toLowerCase().includes(q) ||
        Boolean(item.metadata.summary && item.metadata.summary.toLowerCase().includes(q)) ||
        Boolean(item.metadata.category && item.metadata.category.toLowerCase().includes(q))

      return matches(primary) || Boolean(translation && matches(translation))
    })
  }

  groups = groups.slice(0, limit ?? groups.length)

  if (groups.length === 0) {
    return (
      <div className="surface-panel rounded-2xl px-5 py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
        No blog posts found.
      </div>
    )
  }

  return (
    <StaggerContainer className="glass-list">
      {groups.map(({ primary: post, languages }) => {
        const badgeText = languages.map((lang) => languageLabels[lang]).join(' · ')
        const badgeTitle =
          languages.length > 1
            ? 'Available in Vietnamese & English'
            : languages[0] === 'vi'
              ? 'Tiếng Việt'
              : 'English'

        return (
          <StaggerItem
            key={post.slug}
            className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-neutral-200/80 px-4 py-4 transition-colors hover:border-blue-500/50 dark:border-neutral-800/80 sm:gap-5 sm:px-5 sm:py-6"
          >
            <Link href={`/blog/${post.slug}`} className="min-w-0">
              <p
                style={fontSizeStyle(settings.fontSizes.postMeta)}
                className="mb-1.5 font-mono text-neutral-500 dark:text-neutral-500 sm:mb-2"
              >
                {formatDate(post.metadata.publishedAt, false)}
              </p>
              <h3
                style={responsiveFontSizeStyle(settings.fontSizes.postTitle)}
                className="font-semibold tracking-tight text-neutral-950 transition-colors group-hover:text-blue-600 dark:text-neutral-50 dark:group-hover:text-blue-400"
              >
                {post.metadata.title}
              </h3>
              {showSummaries && post.metadata.summary && (
                <p
                  style={fontSizeStyle(settings.fontSizes.postSummary)}
                  className="mt-2 max-w-3xl leading-6 text-neutral-600 dark:text-neutral-400"
                >
                  {post.metadata.summary}
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span
                  style={fontSizeStyle(settings.fontSizes.postBadge)}
                  className="inline-flex rounded-full bg-blue-500/10 px-2.5 py-1 font-mono font-bold text-blue-700 dark:text-blue-300"
                  title={badgeTitle}
                >
                  {badgeText}
                </span>
                {post.metadata.category && (
                  <span
                    style={fontSizeStyle(settings.fontSizes.postBadge)}
                    className="inline-flex rounded-full bg-neutral-200/70 px-2.5 py-1 font-bold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                  >
                    {post.metadata.category}
                  </span>
                )}
              </div>
            </Link>
            <div className="flex items-center gap-2">
              <span className="arrow-box hidden sm:grid">-&gt;</span>
            </div>
          </StaggerItem>
        )
      })}
    </StaggerContainer>
  )
}
