import { PROJECT_ACCENTS, type ProjectAccent } from './project-accents'

export type ProjectDemoImage = {
  url: string
  caption?: string
}

export type Project = {
  id: string
  title: string
  kind: string
  accent?: ProjectAccent
  tech: string
  description: string
  link: string
  featured?: boolean
  youtubeUrl?: string
  demoImages?: ProjectDemoImage[]
}

const YOUTUBE_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/

/** Extracts a valid 11-character YouTube video ID from common YouTube URL formats. */
export function extractYouTubeVideoId(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null

  if (YOUTUBE_ID_PATTERN.test(trimmed)) return trimmed

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    return null
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  let candidate: string | null = null

  if (host === 'youtu.be') {
    candidate = url.pathname.split('/').filter(Boolean)[0] ?? null
  } else if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    if (url.pathname === '/watch') {
      candidate = url.searchParams.get('v')
    } else {
      const segments = url.pathname.split('/').filter(Boolean)
      if (
        segments.length >= 2 &&
        (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live')
      ) {
        candidate = segments[1]
      }
    }
  }

  return candidate && YOUTUBE_ID_PATTERN.test(candidate) ? candidate : null
}

/** Converts a YouTube URL into a privacy-enhanced embed URL, or null when invalid. */
export function getYouTubeEmbedUrl(raw?: string): string | null {
  const id = extractYouTubeVideoId(raw)
  return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : null
}

/** Checks whether a string is a safe local path or http(s) image URL. */
export function isSafeMediaUrl(raw?: string): boolean {
  if (!raw || typeof raw !== 'string') return false
  const trimmed = raw.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true

  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

export function isProjectDemoImage(value: any): value is ProjectDemoImage {
  return (
    Boolean(value) &&
    typeof value.url === 'string' &&
    isSafeMediaUrl(value.url) &&
    (typeof value.caption === 'undefined' || typeof value.caption === 'string')
  )
}

export function normalizeDemoImages(raw: unknown): ProjectDemoImage[] {
  if (!Array.isArray(raw)) return []

  return raw
    .map((item): ProjectDemoImage | null => {
      if (!item || typeof item !== 'object') return null
      const url = typeof (item as any).url === 'string' ? (item as any).url.trim() : ''
      if (!isSafeMediaUrl(url)) return null
      const caption =
        typeof (item as any).caption === 'string' ? (item as any).caption.trim() : ''
      return caption ? { url, caption } : { url }
    })
    .filter((item): item is ProjectDemoImage => item !== null)
}

export function slugifyProjectId(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

export function normalizeProject(value: any, fallbackId = ''): Project {
  const title = typeof value?.title === 'string' ? value.title.trim() : ''
  const id = fallbackId || slugifyProjectId(typeof value?.id === 'string' ? value.id : title)
  const youtubeUrl = typeof value?.youtubeUrl === 'string' ? value.youtubeUrl.trim() : ''
  const demoImages = normalizeDemoImages(value?.demoImages)

  const project: Project = {
    id,
    title,
    kind: typeof value?.kind === 'string' ? value.kind.trim() : '',
    accent: PROJECT_ACCENTS.includes(value?.accent as ProjectAccent) ? value.accent : 'green',
    tech: typeof value?.tech === 'string' ? value.tech.trim() : '',
    description: typeof value?.description === 'string' ? value.description.trim() : '',
    link: typeof value?.link === 'string' ? value.link.trim() : '',
    featured: value?.featured === true,
  }

  if (youtubeUrl) project.youtubeUrl = youtubeUrl
  if (demoImages.length > 0) project.demoImages = demoImages

  return project
}

export function validateProject(project: Project): boolean {
  return Boolean(
    project.id &&
      project.title &&
      project.kind &&
      project.tech &&
      project.description &&
      project.link &&
      (!project.youtubeUrl || getYouTubeEmbedUrl(project.youtubeUrl)),
  )
}
