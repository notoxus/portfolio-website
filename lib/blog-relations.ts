export type BlogLanguage = 'vi' | 'en'

export type PostSummary = {
  slug: string
  metadata: {
    title: string
    publishedAt: string
    summary: string
    image?: string
    category?: string
    language?: BlogLanguage
    translationSlug?: string
  }
}

export type GroupedPost<T extends PostSummary = PostSummary> = {
  primary: T
  languages: BlogLanguage[]
  translation?: T
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'about',
  'what', 'when', 'where', 'how', 'why', 'are', 'you', 'will', 'can', 'not',
  'cua', 'cho', 'voi', 'cac', 'nhung', 'nay', 'trong', 'khi', 'nhu', 'mot',
  'của', 'cho', 'với', 'các', 'những', 'này', 'trong', 'khi', 'như', 'một',
  'là', 'và', 'đã', 'được', 'bạn', 'tôi', 'mình', 'về', 'từ', 'thì', 'để',
  'part', 'bai', 'bài', 'phần',
])

/** Determines a post's language from frontmatter, falling back to Vietnamese diacritic check. */
export function resolvePostLanguage(post: PostSummary): BlogLanguage {
  if (post.metadata.language === 'vi' || post.metadata.language === 'en') {
    return post.metadata.language
  }
  return /[À-ỹ]/.test(`${post.metadata.title} ${post.metadata.summary}`) ? 'vi' : 'en'
}

/** Finds the paired translation post in either direction via `translationSlug`. */
export function findTranslationPost<T extends PostSummary>(
  post: T,
  allPosts: T[],
): T | undefined {
  const directSlug = post.metadata.translationSlug?.trim()
  if (directSlug && directSlug !== post.slug) {
    const direct = allPosts.find((candidate) => candidate.slug === directSlug)
    if (direct && resolvePostLanguage(direct) !== resolvePostLanguage(post)) {
      return direct
    }
  }

  return allPosts.find(
    (candidate) =>
      candidate.slug !== post.slug &&
      candidate.metadata.translationSlug?.trim() === post.slug &&
      resolvePostLanguage(candidate) !== resolvePostLanguage(post),
  )
}

/** Collapses linked VI/EN translation pairs into a single listing entry. */
export function groupPostsByTranslation<T extends PostSummary>(posts: T[]): GroupedPost<T>[] {
  const sorted = [...posts].sort(
    (a, b) =>
      new Date(b.metadata.publishedAt).getTime() - new Date(a.metadata.publishedAt).getTime(),
  )
  const visited = new Set<string>()
  const groups: GroupedPost<T>[] = []

  for (const post of sorted) {
    if (visited.has(post.slug)) continue

    const translation = findTranslationPost(post, sorted)
    const primaryLang = resolvePostLanguage(post)

    visited.add(post.slug)
    if (translation && !visited.has(translation.slug)) {
      visited.add(translation.slug)
      const translationLang = resolvePostLanguage(translation)
      const languages = (['vi', 'en'] as BlogLanguage[]).filter(
        (lang) => lang === primaryLang || lang === translationLang,
      )
      groups.push({ primary: post, translation, languages })
    } else {
      groups.push({ primary: post, languages: [primaryLang] })
    }
  }

  return groups
}

function tokenize(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word))

  return new Set(tokens)
}

/** Scores and returns the most relevant posts, excluding the current post and its translation. */
export function getRelevantPosts<T extends PostSummary>(
  current: T,
  allPosts: T[],
  limit = 3,
): T[] {
  const translation = findTranslationPost(current, allPosts)
  const excluded = new Set<string>([current.slug])
  if (translation) excluded.add(translation.slug)

  const currentLang = resolvePostLanguage(current)
  const currentCategory = current.metadata.category?.trim().toLowerCase() ?? ''
  const currentTokens = tokenize(`${current.metadata.title} ${current.metadata.summary}`)

  const candidates = groupPostsByTranslation(
    allPosts.filter((post) => !excluded.has(post.slug)),
  ).map((group) => {
    // Prefer the variant matching the reader's current language when recommending a paired post.
    const preferred =
      group.translation && resolvePostLanguage(group.translation) === currentLang
        ? group.translation
        : group.primary

    const candidateCategory = preferred.metadata.category?.trim().toLowerCase() ?? ''
    const candidateTokens = tokenize(`${preferred.metadata.title} ${preferred.metadata.summary}`)

    let score = 0
    if (currentCategory && candidateCategory && currentCategory === candidateCategory) {
      score += 10
    }
    if (resolvePostLanguage(preferred) === currentLang) {
      score += 2
    }
    currentTokens.forEach((token) => {
      if (candidateTokens.has(token)) score += 1
    })

    return { post: preferred, score }
  })

  return candidates
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return (
        new Date(b.post.metadata.publishedAt).getTime() -
        new Date(a.post.metadata.publishedAt).getTime()
      )
    })
    .slice(0, limit)
    .map((entry) => entry.post)
}
