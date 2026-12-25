'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import type { Project, ProjectDemoImage } from 'lib/project-media'
import { getYouTubeEmbedUrl } from 'lib/project-media'
import { PROJECT_ACCENT_STYLES } from 'lib/project-accents'
import { fontSizeStyle, responsiveFontSizeStyle, type FontSizeSettings } from 'lib/font-sizes'

type Props = {
  projects: Project[]
  initialProjectId?: string
  searchQuery?: string
  fontSizes: Pick<
    FontSizeSettings,
    'projectTitle' | 'projectKind' | 'projectDescription' | 'projectTech'
  >
}

function isExternalLink(href: string) {
  return href.startsWith('http://') || href.startsWith('https://')
}

function buildMarqueeItems(images: ProjectDemoImage[]) {
  const indexed = images.map((image, originalIndex) => ({ image, originalIndex }))
  if (indexed.length === 0) return []

  // Ensure each half of the loop is wide enough for large screens without blank gaps.
  const half: typeof indexed = []
  while (half.length < Math.max(4, indexed.length)) {
    half.push(...indexed)
  }

  return [...half, ...half]
}

function DemoLightbox({
  images,
  activeIndex,
  projectTitle,
  onClose,
  onNavigate,
}: {
  images: ProjectDemoImage[]
  activeIndex: number
  projectTitle: string
  onClose: () => void
  onNavigate: (nextIndex: number) => void
}) {
  const current = images[activeIndex]

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowRight') onNavigate((activeIndex + 1) % images.length)
      if (event.key === 'ArrowLeft') onNavigate((activeIndex - 1 + images.length) % images.length)
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [activeIndex, images.length, onClose, onNavigate])

  if (!current) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${projectTitle} screenshot ${activeIndex + 1}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="relative flex max-h-[90vh] w-full max-w-5xl flex-col items-center gap-3"
      >
        <div className="flex w-full items-center justify-between text-xs text-neutral-300">
          <span className="font-mono">
            {projectTitle} · {activeIndex + 1} / {images.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-md border border-white/20 bg-white/10 px-2.5 py-1 font-medium text-white transition hover:bg-white/20"
          >
            Close (Esc)
          </button>
        </div>

        <div className="relative flex max-h-[75vh] w-full items-center justify-center">
          {images.length > 1 && (
            <button
              type="button"
              onClick={() => onNavigate((activeIndex - 1 + images.length) % images.length)}
              aria-label="Previous screenshot"
              className="absolute left-2 z-10 grid h-10 w-10 place-items-center rounded-full border border-white/20 bg-black/60 text-lg text-white transition hover:bg-black/80"
            >
              ‹
            </button>
          )}

          <img
            src={current.url}
            alt={current.caption || `${projectTitle} demo ${activeIndex + 1}`}
            className="max-h-[75vh] w-auto max-w-full rounded-xl border border-white/15 bg-neutral-950 object-contain shadow-2xl"
          />

          {images.length > 1 && (
            <button
              type="button"
              onClick={() => onNavigate((activeIndex + 1) % images.length)}
              aria-label="Next screenshot"
              className="absolute right-2 z-10 grid h-10 w-10 place-items-center rounded-full border border-white/20 bg-black/60 text-lg text-white transition hover:bg-black/80"
            >
              ›
            </button>
          )}
        </div>

        {current.caption && (
          <p className="max-w-2xl text-center text-sm text-neutral-200">{current.caption}</p>
        )}
      </div>
    </div>
  )
}

/** Interactive tabbed showcase with embedded YouTube walkthrough and infinite demo marquee. */
export default function ProjectShowcase({
  projects,
  initialProjectId,
  searchQuery = '',
  fontSizes,
}: Props) {
  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return projects
    return projects.filter(
      (project) =>
        project.title.toLowerCase().includes(q) ||
        project.description.toLowerCase().includes(q) ||
        project.tech.toLowerCase().includes(q) ||
        project.kind.toLowerCase().includes(q),
    )
  }, [projects, searchQuery])

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (initialProjectId && filteredProjects.some((p) => p.id === initialProjectId)) {
      return initialProjectId
    }
    return filteredProjects[0]?.id ?? ''
  })
  const [marqueePaused, setMarqueePaused] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  // Keep active tab valid when search filter changes or URL param points to a valid project.
  useEffect(() => {
    if (filteredProjects.length === 0) {
      setSelectedId('')
      return
    }
    if (!filteredProjects.some((project) => project.id === selectedId)) {
      setSelectedId(filteredProjects[0].id)
    }
  }, [filteredProjects, selectedId])

  useEffect(() => {
    setLightboxIndex(null)
  }, [selectedId])

  const handleSelectProject = (id: string) => {
    setSelectedId(id)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.set('project', id)
      window.history.replaceState(null, '', url.toString())
    }
  }

  if (filteredProjects.length === 0) {
    return (
      <div className="surface-panel rounded-2xl px-5 py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
        No projects found matching &ldquo;{searchQuery}&rdquo;.
      </div>
    )
  }

  const activeIndex = Math.max(
    0,
    filteredProjects.findIndex((project) => project.id === selectedId),
  )
  const activeProject = filteredProjects[activeIndex]
  const embedUrl = getYouTubeEmbedUrl(activeProject.youtubeUrl)
  const demoImages = activeProject.demoImages ?? []
  const marqueeItems = buildMarqueeItems(demoImages)
  const marqueeDurationSec = Math.max(20, (marqueeItems.length / 2) * 6.5)
  const techTags = activeProject.tech
    .split('/')
    .map((item) => item.trim())
    .filter(Boolean)

  return (
    <div className="space-y-6">
      {/* Project Tabs */}
      <div
        role="tablist"
        aria-label="Project showcase tabs"
        className="showcase-tabs-scroll flex gap-2 overflow-x-auto pb-1"
      >
        {filteredProjects.map((project, index) => {
          const isActive = project.id === activeProject.id
          const hasVideo = Boolean(getYouTubeEmbedUrl(project.youtubeUrl))
          const demoCount = project.demoImages?.length ?? 0

          return (
            <button
              key={project.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`showcase-panel-${project.id}`}
              id={`showcase-tab-${project.id}`}
              onClick={() => handleSelectProject(project.id)}
              className={`group flex shrink-0 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                isActive
                  ? 'border-neutral-900 bg-neutral-900 text-white shadow-sm dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                  : 'border-neutral-200/90 bg-white/70 text-neutral-700 hover:border-blue-500/60 hover:bg-white dark:border-neutral-800 dark:bg-neutral-950/60 dark:text-neutral-300 dark:hover:border-blue-400/60'
              }`}
            >
              <span
                className={`inline-grid h-5 min-w-[26px] place-items-center rounded-full font-mono text-[10px] font-semibold ${
                  isActive
                    ? 'bg-white/15 text-white dark:bg-black/15 dark:text-neutral-950'
                    : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400'
                }`}
              >
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="max-w-[200px] truncate text-sm font-medium">{project.title}</span>
              {(hasVideo || demoCount > 0) && (
                <span
                  className={`flex items-center gap-1 text-[10px] font-mono ${
                    isActive
                      ? 'text-white/75 dark:text-neutral-950/70'
                      : 'text-neutral-400 dark:text-neutral-500'
                  }`}
                >
                  {hasVideo && <span title="Includes video">▶</span>}
                  {demoCount > 0 && <span title={`${demoCount} demo screenshots`}>{demoCount} img</span>}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Active Showcase Panel */}
      <article
        key={activeProject.id}
        id={`showcase-panel-${activeProject.id}`}
        role="tabpanel"
        aria-labelledby={`showcase-tab-${activeProject.id}`}
        className="surface-panel overflow-hidden rounded-2xl p-5 sm:p-7"
      >
        {/* Header & Info */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="index-pill">{String(activeIndex + 1).padStart(2, '0')}</span>
              <h2
                style={responsiveFontSizeStyle(fontSizes.projectTitle)}
                className="font-semibold tracking-tight text-neutral-950 dark:text-neutral-50"
              >
                {activeProject.title}
              </h2>
              <span
                style={fontSizeStyle(fontSizes.projectKind)}
                className={`rounded-full px-2.5 py-1 font-bold ${
                  PROJECT_ACCENT_STYLES[activeProject.accent ?? 'green']
                }`}
              >
                {activeProject.kind}
              </span>
            </div>

            <p
              style={fontSizeStyle(fontSizes.projectDescription)}
              className="max-w-3xl leading-6 text-neutral-600 dark:text-neutral-300"
            >
              {activeProject.description}
            </p>

            {techTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {techTags.map((tag) => (
                  <span
                    key={tag}
                    style={fontSizeStyle(fontSizes.projectTech)}
                    className="rounded-md border border-neutral-200/80 bg-neutral-100/80 px-2 py-0.5 font-mono text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isExternalLink(activeProject.link) ? (
              <a
                href={activeProject.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:opacity-85 dark:border-neutral-700 dark:bg-neutral-100 dark:text-neutral-950"
              >
                <span>View source</span>
                <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <Link
                href={activeProject.link}
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:opacity-85 dark:border-neutral-700 dark:bg-neutral-100 dark:text-neutral-950"
              >
                <span>Open project</span>
                <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
        </div>

        {/* YouTube Video Presentation */}
        {embedUrl && (
          <div className="mt-7 space-y-2.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
              <span>Video walkthrough</span>
            </div>
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-neutral-200 bg-black shadow-sm dark:border-neutral-800">
              <iframe
                src={embedUrl}
                title={`${activeProject.title} video walkthrough`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                loading="lazy"
                className="h-full w-full"
              />
            </div>
          </div>
        )}

        {/* Feature Demo Infinite Horizontal Scroll */}
        {demoImages.length > 0 && (
          <div className="mt-8 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                <span>Feature demos ({demoImages.length})</span>
              </div>
              <button
                type="button"
                onClick={() => setMarqueePaused((paused) => !paused)}
                aria-pressed={marqueePaused}
                className="rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-600 transition hover:border-neutral-400 hover:text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-neutral-500"
              >
                {marqueePaused ? '▶ Resume' : '⏸ Pause'}
              </button>
            </div>

            <div className="showcase-marquee-viewport -mx-5 px-0 sm:-mx-7">
              <div
                className="showcase-marquee-track"
                data-paused={marqueePaused ? 'true' : 'false'}
                style={
                  { '--marquee-duration': `${marqueeDurationSec}s` } as React.CSSProperties
                }
              >
                {marqueeItems.map(({ image, originalIndex }, idx) => (
                  <button
                    key={`${originalIndex}-${idx}`}
                    type="button"
                    onClick={() => setLightboxIndex(originalIndex)}
                    className="group/card relative w-[280px] shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100/80 text-left transition hover:border-blue-500/70 sm:w-[360px] dark:border-neutral-800 dark:bg-neutral-900/70"
                    title="Click to enlarge"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-neutral-200/50 dark:bg-neutral-950">
                      <img
                        src={image.url}
                        alt={image.caption || `${activeProject.title} demo ${originalIndex + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover/card:scale-[1.03]"
                      />
                    </div>
                    {image.caption && (
                      <div className="border-t border-neutral-200/80 px-3 py-2 text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-300">
                        <p className="truncate">{image.caption}</p>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
              Hover to pause · Click any screenshot to enlarge
            </p>
          </div>
        )}

        {/* Fallback when no video or screenshots have been added yet */}
        {!embedUrl && demoImages.length === 0 && (
          <div className="mt-7 flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300/90 bg-neutral-50/50 px-6 py-10 text-center dark:border-neutral-700/80 dark:bg-neutral-900/30">
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
              Video walkthrough &amp; feature demos coming soon
            </p>
            <p className="mt-1 text-xs text-neutral-400 dark:text-neutral-500">
              Check out the source repository while showcase media is being prepared.
            </p>
          </div>
        )}
      </article>

      {lightboxIndex !== null && demoImages.length > 0 && (
        <DemoLightbox
          images={demoImages}
          activeIndex={lightboxIndex}
          projectTitle={activeProject.title}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
        />
      )}
    </div>
  )
}
