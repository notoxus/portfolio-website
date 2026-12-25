import { describe, expect, it } from 'vitest'
import {
  extractYouTubeVideoId,
  getYouTubeEmbedUrl,
  isSafeMediaUrl,
  normalizeDemoImages,
  normalizeProject,
  validateProject,
} from './project-media'

describe('YouTube helpers', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ?t=42',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
    'dQw4w9WgXcQ',
  ])('parses valid YouTube source: %s', (input) => {
    expect(extractYouTubeVideoId(input)).toBe('dQw4w9WgXcQ')
    expect(getYouTubeEmbedUrl(input)).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
    )
  })

  it.each([
    '',
    'https://vimeo.com/123456789',
    'javascript:alert(1)',
    'https://youtube.com/watch?v=short',
  ])('rejects invalid YouTube source: %s', (input) => {
    expect(extractYouTubeVideoId(input)).toBeNull()
    expect(getYouTubeEmbedUrl(input)).toBeNull()
  })
})

describe('isSafeMediaUrl', () => {
  it('accepts local paths and http(s) URLs', () => {
    expect(isSafeMediaUrl('/uploads/blog/demo.png')).toBe(true)
    expect(isSafeMediaUrl('https://example.com/demo.png')).toBe(true)
  })

  it('rejects protocol-relative and unsafe schemes', () => {
    expect(isSafeMediaUrl('//evil.com/x.png')).toBe(false)
    expect(isSafeMediaUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeMediaUrl('data:image/png;base64,abc')).toBe(false)
  })
})

describe('normalizeDemoImages and normalizeProject', () => {
  it('filters invalid demo images and trims captions', () => {
    expect(
      normalizeDemoImages([
        { url: ' /uploads/a.png ', caption: ' Main screen ' },
        { url: 'javascript:alert(1)', caption: 'bad' },
        { url: 'https://example.com/b.png' },
      ]),
    ).toEqual([
      { url: '/uploads/a.png', caption: 'Main screen' },
      { url: 'https://example.com/b.png' },
    ])
  })

  it('normalizes and validates a showcase project', () => {
    const project = normalizeProject({
      title: 'My Showcase App',
      kind: 'Desktop app',
      accent: 'amber',
      tech: 'Electron / SQLite',
      description: 'Demo app',
      link: 'https://github.com/notoxus/app',
      featured: true,
      youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ',
      demoImages: [{ url: '/uploads/shot.png', caption: 'Home' }],
    })

    expect(project.id).toBe('my-showcase-app')
    expect(project.youtubeUrl).toBe('https://youtu.be/dQw4w9WgXcQ')
    expect(project.demoImages).toEqual([{ url: '/uploads/shot.png', caption: 'Home' }])
    expect(validateProject(project)).toBe(true)

    const badVideo = { ...project, youtubeUrl: 'https://example.com/not-youtube' }
    expect(validateProject(badVideo)).toBe(false)
  })
})
