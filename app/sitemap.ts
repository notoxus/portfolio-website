import { getBlogPosts } from 'lib/blog-utils'
import { baseUrl } from 'lib/constants'

export default async function sitemap() {
  let blogs = (await getBlogPosts()).map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: post.metadata.publishedAt,
  }))
  let routes = ['', '/blog', '/projects', '/books'].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date().toISOString().split('T')[0],
  }))
  return [...routes, ...blogs]
}
