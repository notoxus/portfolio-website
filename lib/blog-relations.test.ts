import { describe, expect, it } from 'vitest'
import {
  findTranslationPost,
  getRelevantPosts,
  groupPostsByTranslation,
  resolvePostLanguage,
  type PostSummary,
} from './blog-relations'

const posts: PostSummary[] = [
  {
    slug: 'bfs-en',
    metadata: {
      title: 'Uninformed Search BFS DFS',
      publishedAt: '2026-12-25',
      summary: 'Graph theory search algorithms in AI',
      category: 'AI',
      language: 'en',
    },
  },
  {
    slug: 'bfs-vi',
    metadata: {
      title: 'Tìm kiếm không thông tin BFS DFS',
      publishedAt: '2026-12-26',
      summary: 'Lý thuyết đồ thị và thuật toán tìm kiếm trong AI',
      category: 'AI',
      language: 'vi',
      translationSlug: 'bfs-en',
    },
  },
  {
    slug: 'astar-en',
    metadata: {
      title: 'A* Search Algorithm',
      publishedAt: '2026-12-20',
      summary: 'Heuristic search on graphs in AI',
      category: 'AI',
      language: 'en',
    },
  },
  {
    slug: 'linux-links',
    metadata: {
      title: 'Soft Links and Hard Links',
      publishedAt: '2026-10-01',
      summary: 'Understanding Linux filesystem links',
      category: 'Linux',
      language: 'en',
    },
  },
]

describe('resolvePostLanguage', () => {
  it('prefers explicit metadata language and falls back to diacritics', () => {
    expect(resolvePostLanguage(posts[0])).toBe('en')
    expect(resolvePostLanguage(posts[1])).toBe('vi')
    expect(
      resolvePostLanguage({
        slug: 'no-lang',
        metadata: { title: 'Mạng máy tính cơ bản', publishedAt: '2026-01-01', summary: '' },
      }),
    ).toBe('vi')
  })
})

describe('findTranslationPost', () => {
  it('finds paired posts in both directions', () => {
    expect(findTranslationPost(posts[1], posts)?.slug).toBe('bfs-en')
    expect(findTranslationPost(posts[0], posts)?.slug).toBe('bfs-vi')
    expect(findTranslationPost(posts[3], posts)).toBeUndefined()
  })
})

describe('groupPostsByTranslation', () => {
  it('collapses linked VI and EN posts into one entry', () => {
    const groups = groupPostsByTranslation(posts)
    expect(groups).toHaveLength(3)
    expect(groups[0].primary.slug).toBe('bfs-vi')
    expect(groups[0].languages).toEqual(['vi', 'en'])
    expect(groups[1].primary.slug).toBe('astar-en')
    expect(groups[1].languages).toEqual(['en'])
  })
})

describe('getRelevantPosts', () => {
  it('prioritizes same category, excludes self & translation, and deduplicates', () => {
    const relevant = getRelevantPosts(posts[0], posts, 3)
    expect(relevant.map((p) => p.slug)).toEqual(['astar-en', 'linux-links'])
  })
})
