'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Project, ProjectDemoImage } from 'lib/projects'
import { getYouTubeEmbedUrl, isSafeMediaUrl } from 'lib/project-media'
import { uploadMediaFile } from 'app/components/editor/mediaUpload'
import {
  PROJECT_ACCENTS,
  PROJECT_ACCENT_LABELS,
  PROJECT_ACCENT_STYLES,
} from 'lib/project-accents'

const emptyProject: Project = {
  id: '',
  title: '',
  kind: '',
  accent: 'green',
  tech: '',
  description: '',
  link: '',
  featured: false,
  youtubeUrl: '',
  demoImages: [],
}

function autoId(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

async function readJsonResponse(res: Response) {
  const text = await res.text()
  if (!text) return {}

  try {
    return JSON.parse(text)
  } catch {
    return { error: text }
  }
}

export default function ProjectForm({ projectId }: { projectId?: string }) {
  const router = useRouter()
  const [project, setProject] = useState<Project>(emptyProject)
  const [loaded, setLoaded] = useState(!projectId)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [newImageUrl, setNewImageUrl] = useState('')
  const [newImageCaption, setNewImageCaption] = useState('')
  const [uploadingImage, setUploadingImage] = useState(false)
  const [mediaError, setMediaError] = useState('')

  useEffect(() => {
    if (!projectId) return

    fetch(`/api/projects/${projectId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.project) throw new Error(data.error ?? 'Project not found')
        setProject({
          ...emptyProject,
          ...data.project,
          youtubeUrl: data.project.youtubeUrl ?? '',
          demoImages: Array.isArray(data.project.demoImages) ? data.project.demoImages : [],
        })
        setLoaded(true)
      })
      .catch((err: any) => setError(err.message ?? 'Failed to load project'))
  }, [projectId])

  const update = <K extends keyof Project>(key: K, value: Project[K]) => {
    setProject((current) => ({ ...current, [key]: value }))
  }

  const handleTitle = (value: string) => {
    setProject((current) => ({
      ...current,
      title: value,
      id: projectId ? current.id : current.id && current.id !== autoId(current.title) ? current.id : autoId(value),
    }))
  }

  const updateDemoImages = (next: ProjectDemoImage[]) => {
    setProject((current) => ({ ...current, demoImages: next }))
  }

  const addDemoImageByUrl = () => {
    setMediaError('')
    const url = newImageUrl.trim()
    if (!isSafeMediaUrl(url)) {
      setMediaError('Enter a valid http(s) or local /path image URL.')
      return
    }
    const caption = newImageCaption.trim()
    updateDemoImages([
      ...(project.demoImages ?? []),
      caption ? { url, caption } : { url },
    ])
    setNewImageUrl('')
    setNewImageCaption('')
  }

  const uploadDemoImage = async (file: File | null) => {
    if (!file) return
    setMediaError('')
    setUploadingImage(true)
    try {
      const result = await uploadMediaFile(file)
      if (result.kind !== 'image') {
        throw new Error('Demo gallery currently accepts image files only.')
      }
      const caption = newImageCaption.trim()
      updateDemoImages([
        ...(project.demoImages ?? []),
        caption ? { url: result.url, caption } : { url: result.url },
      ])
      setNewImageCaption('')
    } catch (err: any) {
      setMediaError(err?.message ?? 'Upload failed')
    } finally {
      setUploadingImage(false)
    }
  }

  const moveDemoImage = (index: number, delta: -1 | 1) => {
    const items = [...(project.demoImages ?? [])]
    const target = index + delta
    if (target < 0 || target >= items.length) return
    const [moved] = items.splice(index, 1)
    items.splice(target, 0, moved)
    updateDemoImages(items)
  }

  const save = async () => {
    if (!project.title || !project.kind || !project.tech || !project.description || !project.link) {
      setError('All project fields are required.')
      return
    }
    if (project.youtubeUrl?.trim() && !getYouTubeEmbedUrl(project.youtubeUrl)) {
      setError('Please enter a valid YouTube URL (watch, youtu.be, embed, or shorts).')
      return
    }

    setSaving(true)
    setError('')

    try {
      const res = await fetch(projectId ? `/api/projects/${projectId}` : '/api/projects', {
        method: projectId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project }),
      })
      const data = await readJsonResponse(res)
      if (!res.ok) throw new Error(data.error ?? 'Save failed')
      router.push('/admin/projects')
      router.refresh()
    } catch (err: any) {
      setError(err.message)
    }

    setSaving(false)
  }

  if (!loaded && !error) {
    return <p className="text-sm text-neutral-400">Loading...</p>
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-base font-semibold">{projectId ? 'Edit project' : 'New project'}</h2>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="text-sm text-neutral-400 transition-colors hover:text-neutral-700 dark:hover:text-neutral-300"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="rounded-md bg-neutral-900 px-5 py-1.5 text-sm font-medium text-white transition-opacity hover:opacity-80 disabled:opacity-40 dark:bg-neutral-100 dark:text-black"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {error && (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-500 dark:bg-red-950/40">
          {error}
        </p>
      )}

      <div className="grid gap-4">
        {!projectId && (
          <label className="block">
            <span className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
              Project id
            </span>
            <input
              value={project.id}
              onChange={(event) => update('id', event.target.value)}
              placeholder="my-project"
              className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
            />
          </label>
        )}

        <label className="block">
          <span className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
            Title
          </span>
          <input
            value={project.title}
            onChange={(event) => handleTitle(event.target.value)}
            className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
              Kind label
            </span>
            <input
            value={project.kind}
            onChange={(event) => update('kind', event.target.value)}
              placeholder="Desktop app"
              className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
              Accent
            </span>
            <select
              value={project.accent ?? 'green'}
              onChange={(event) => update('accent', event.target.value as Project['accent'])}
              className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
            >
              {PROJECT_ACCENTS.map((accent) => (
                <option key={accent} value={accent}>
                  {PROJECT_ACCENT_LABELS[accent]}
                </option>
              ))}
            </select>
            <span
              className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${
                PROJECT_ACCENT_STYLES[project.accent ?? 'green']
              }`}
            >
              {project.kind || 'Label preview'}
            </span>
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
            Tech stack
          </span>
          <input
            value={project.tech}
            onChange={(event) => update('tech', event.target.value)}
            placeholder="Next.js / TypeScript"
            className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
            Description
          </span>
          <textarea
            value={project.description}
            onChange={(event) => update('description', event.target.value)}
            rows={4}
            className="mt-1 w-full resize-y rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
            Link
          </span>
          <input
            value={project.link}
            onChange={(event) => update('link', event.target.value)}
            placeholder="https://github.com/notoxus/project"
            className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
          />
        </label>

        {/* Showcase media: YouTube + infinite demo images */}
        <div className="space-y-4 rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 dark:border-neutral-800 dark:bg-neutral-950/50">
          <div>
            <h3 className="text-sm font-semibold">Showcase media</h3>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              Add a YouTube presentation video and feature demo screenshots shown in an infinite horizontal scroll.
            </p>
          </div>

          <label className="block">
            <span className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
              YouTube video URL
            </span>
            <input
              value={project.youtubeUrl ?? ''}
              onChange={(event) => update('youtubeUrl', event.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
              className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
            />
            {project.youtubeUrl?.trim() && !getYouTubeEmbedUrl(project.youtubeUrl) && (
              <span className="mt-1 block text-xs text-red-500">
                Invalid YouTube URL. Supported: youtube.com/watch?v=..., youtu.be/..., /embed/..., /shorts/...
              </span>
            )}
          </label>

          {getYouTubeEmbedUrl(project.youtubeUrl) && (
            <div className="aspect-video w-full overflow-hidden rounded-lg border border-neutral-200 bg-black dark:border-neutral-700">
              <iframe
                src={getYouTubeEmbedUrl(project.youtubeUrl)!}
                title="YouTube preview"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
          )}

          <div className="space-y-3 border-t border-neutral-200 pt-4 dark:border-neutral-800">
            <span className="block text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
              Feature demo images ({project.demoImages?.length ?? 0})
            </span>

            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <input
                value={newImageUrl}
                onChange={(event) => setNewImageUrl(event.target.value)}
                placeholder="Paste image URL (https://... or /uploads/...)"
                className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
              />
              <button
                type="button"
                onClick={addDemoImageByUrl}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:bg-neutral-800"
              >
                + Add URL
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <input
                value={newImageCaption}
                onChange={(event) => setNewImageCaption(event.target.value)}
                placeholder="Optional caption for next image"
                className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
              />
              <label className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-neutral-900 px-3 py-2 text-xs font-medium text-white hover:opacity-85 dark:bg-neutral-100 dark:text-black">
                <span>{uploadingImage ? 'Uploading...' : 'Upload image'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
                  disabled={uploadingImage}
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null
                    event.target.value = ''
                    void uploadDemoImage(file)
                  }}
                  className="hidden"
                />
              </label>
            </div>

            {mediaError && <p className="text-xs text-red-500">{mediaError}</p>}

            {(project.demoImages?.length ?? 0) > 0 && (
              <div className="space-y-2 pt-1">
                {project.demoImages!.map((img, idx) => (
                  <div
                    key={`${img.url}-${idx}`}
                    className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-2 dark:border-neutral-800 dark:bg-neutral-950"
                  >
                    <img
                      src={img.url}
                      alt={img.caption || `Demo ${idx + 1}`}
                      className="h-12 w-20 shrink-0 rounded object-cover bg-neutral-100 dark:bg-neutral-900"
                    />
                    <input
                      value={img.caption ?? ''}
                      onChange={(event) => {
                        const next = [...(project.demoImages ?? [])]
                        next[idx] = { ...next[idx], caption: event.target.value }
                        updateDemoImages(next)
                      }}
                      placeholder="Caption (optional)"
                      className="min-w-0 flex-1 rounded border border-neutral-200 bg-transparent px-2 py-1 text-xs focus:outline-none focus:border-blue-500 dark:border-neutral-700"
                    />
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveDemoImage(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move image up"
                        className="rounded px-1.5 py-1 text-xs text-neutral-500 hover:bg-neutral-100 disabled:opacity-30 dark:hover:bg-neutral-800"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveDemoImage(idx, 1)}
                        disabled={idx === project.demoImages!.length - 1}
                        aria-label="Move image down"
                        className="rounded px-1.5 py-1 text-xs text-neutral-500 hover:bg-neutral-100 disabled:opacity-30 dark:hover:bg-neutral-800"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDemoImages(
                            (project.demoImages ?? []).filter((_, itemIdx) => itemIdx !== idx),
                          )
                        }
                        aria-label="Remove image"
                        className="rounded px-1.5 py-1 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-3 text-sm dark:border-neutral-800 dark:bg-neutral-950/60">
          <input
            type="checkbox"
            checked={project.featured === true}
            onChange={(event) => update('featured', event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-blue-600 focus:ring-blue-500 dark:border-neutral-700"
          />
          <span>
            <span className="block font-medium">Pin to Featured work</span>
            <span className="mt-1 block text-xs leading-5 text-neutral-500 dark:text-neutral-400">
              Featured work shows pinned projects first, up to three items.
            </span>
          </span>
        </label>
      </div>
    </div>
  )
}
