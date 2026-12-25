import { getBlogPosts } from 'lib/blog-utils'
import { groupPostsByTranslation } from 'lib/blog-relations'
import { BlogMenuBuilder } from 'lib/composite/menu-node'
import CompositeMenu from 'app/components/CompositeMenu'

export default async function BlogPostLayout({ children }: { children: React.ReactNode }) {
  const allPosts = await getBlogPosts()
  const groupedPosts = groupPostsByTranslation(allPosts).map((group) => group.primary)
  // Composite pattern: builds a category tree from deduplicated post list
  const menuTree = BlogMenuBuilder.fromPosts(groupedPosts)

  return (
    <div className="flex flex-col md:flex-row gap-10">
      <CompositeMenu tree={menuTree} title="Blog" />

      <main className="flex-1 min-w-0 pb-20">
        {children}
      </main>
    </div>
  )
}
