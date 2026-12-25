import { BlogPosts } from 'app/components/posts'
import { getSiteSettings } from 'lib/site-settings'
import { fontSizeStyle, responsiveFontSizeStyle } from 'lib/font-sizes'
import SearchInput from 'app/components/SearchInput'

export const metadata = {
  title: 'Blog',
  description:
    'Technical blog posts by Phuoc Thinh on networking, Linux, security fundamentals, and software design (Vietnamese & English).',
  openGraph: {
    title: 'Blog — Phuoc Thinh',
    description:
      'Technical blog posts by Phuoc Thinh on networking, Linux, security fundamentals, and software design (Vietnamese & English).',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Blog — Phuoc Thinh',
    description:
      'Technical blog posts by Phuoc Thinh on networking, Linux, security fundamentals, and software design (Vietnamese & English).',
  },
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const settings = await getSiteSettings()
  const params = await searchParams
  const q = params.q

  return (
    <section>
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p
            style={fontSizeStyle(settings.fontSizes.blogEyebrow)}
            className="mb-2 text-neutral-500 dark:text-neutral-500"
          >
            {settings.blogPage.eyebrow}
          </p>
          <div>
            <h1
              style={responsiveFontSizeStyle(settings.fontSizes.blogTitle)}
              className="font-semibold tracking-tight text-neutral-950 dark:text-neutral-50"
            >
              {settings.blogPage.title}
            </h1>
          </div>
        </div>
        <p
          style={fontSizeStyle(settings.fontSizes.blogDescription)}
          className="max-w-md leading-6 text-neutral-600 dark:text-neutral-400 sm:text-right"
        >
          {settings.blogPage.description}
        </p>
      </div>

      <div className="mb-7 max-w-md">
        <SearchInput placeholder="Search posts by title, summary, or category..." />
      </div>

      <BlogPosts searchQuery={q} />
    </section>
  )
}
