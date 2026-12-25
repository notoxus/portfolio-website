import { auth } from '@/auth'
import { NextRequest, NextResponse } from 'next/server'
import { serialize } from 'next-mdx-remote/serialize'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'

/** Compiles draft MDX content for the admin editor preview pane. */
export async function POST(req: NextRequest) {
  const session = await auth()
  if ((session as any)?.login !== process.env.ADMIN_GITHUB_USERNAME) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  let source = ''
  try {
    const body = await req.json()
    if (typeof body?.source === 'string') {
      source = body.source
    }
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body' }, { status: 400 })
  }

  if (!source.trim()) {
    return NextResponse.json({ ok: true, compiled: null })
  }

  try {
    const compiled = await serialize(source, {
      mdxOptions: {
        remarkPlugins: [remarkGfm, remarkMath],
        rehypePlugins: [rehypeKatex],
      },
    })
    return NextResponse.json({ ok: true, compiled })
  } catch (error: any) {
    return NextResponse.json({
      ok: false,
      error: error?.message ?? 'Could not compile MDX preview',
    })
  }
}
