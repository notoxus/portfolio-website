import { auth } from '@/auth'
import { NextResponse } from 'next/server'
import { getBlogPosts } from 'lib/blog-utils'
import { resolvePostLanguage } from 'lib/blog-relations'

/** Lists blog posts for the admin translation linker. */
export async function GET() {
  const session = await auth()
  if ((session as any)?.login !== process.env.ADMIN_GITHUB_USERNAME) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const posts = (await getBlogPosts()).map((post) => ({
    slug: post.slug,
    title: post.metadata.title,
    language: resolvePostLanguage(post),
  }))

  return NextResponse.json({ posts })
}
