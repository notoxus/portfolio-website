import { NextRequest, NextResponse } from 'next/server'
import { Octokit } from '@octokit/rest'
import { getSiteSettings } from 'lib/site-settings'

/** Normalizes a repository-relative path and strips traversal segments. */
function normalizeRepoPath(input: string) {
  return input
    .split('/')
    .map((segment) => segment.trim())
    .filter((segment) => segment && segment !== '.' && segment !== '..')
    .join('/')
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const rawSubPath = searchParams.get('path') || ''

  try {
    const settings = await getSiteSettings()
    const books = settings.bookPage
    const basePath = normalizeRepoPath(books.path || '')
    const cleanSubPath = normalizeRepoPath(rawSubPath)

    // Keep subfolder browsing restricted inside the configured book directory.
    let targetPath = basePath
    if (cleanSubPath) {
      if (basePath && cleanSubPath !== basePath && !cleanSubPath.startsWith(`${basePath}/`)) {
        return NextResponse.json({ error: 'Invalid directory path' }, { status: 400 })
      }
      targetPath = cleanSubPath
    }

    const token = process.env.GITHUB_TOKEN
    const octokit = new Octokit(token ? { auth: token } : {})

    const { data } = await octokit.repos.getContent({
      owner: books.owner,
      repo: books.repo,
      path: targetPath,
      ref: books.branch,
    })

    const isRootRequest = !cleanSubPath || cleanSubPath === basePath

    return NextResponse.json(
      isRootRequest
        ? {
            items: data,
            books,
            fontSizes: {
              title: settings.fontSizes.booksTitle,
              description: settings.fontSizes.booksDescription,
              file: settings.fontSizes.booksFile,
            },
          }
        : data,
      {
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
      },
    )
  } catch (error: any) {
    console.error('[books proxy error]', error)
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch books directory' },
      { status: error?.status || 500 },
    )
  }
}
