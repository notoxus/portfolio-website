'use client'

import { Component, useCallback, useEffect, useRef, useState } from 'react'
import { MDXRemote, type MDXRemoteSerializeResult } from 'next-mdx-remote'
import { mdxComponents } from '../mdx-components'
import { isHlsSource, isVideoSource, normalizeMediaSource } from '../EmbeddedMedia'
import { uploadMediaFile } from './mediaUpload'

type ViewMode = 'write' | 'split' | 'preview'
type MediaType = 'auto' | 'image' | 'video' | 'hls'
type MediaSourceMode = 'url' | 'upload'

type StatusBanner = {
  kind: 'info' | 'error'
  message: string
}

interface Props {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

const PREVIEW_DEBOUNCE_MS = 350

const DIAGRAM_TEMPLATES = {
  flowchart: [
    '```mermaid',
    'flowchart TD',
    '  A[Start] --> B{Decision}',
    '  B -->|Yes| C[Done]',
    '  B -->|No| A',
    '```',
  ].join('\n'),
  sequence: [
    '```mermaid',
    'sequenceDiagram',
    '  User->>App: Request',
    '  App-->>User: Response',
    '```',
  ].join('\n'),
  class: [
    '```mermaid',
    'classDiagram',
    '  class User {',
    '    +String name',
    '    +login()',
    '  }',
    '```',
  ].join('\n'),
  state: [
    '```mermaid',
    'stateDiagram-v2',
    '  [*] --> Active',
    '  Active --> [*]',
    '```',
  ].join('\n'),
}

type DiagramKind = keyof typeof DIAGRAM_TEMPLATES

function buildMarkdownTable(cols: number, rows: number) {
  const safeCols = Math.max(1, Math.min(8, Math.floor(cols) || 1))
  const safeRows = Math.max(1, Math.min(12, Math.floor(rows) || 1))

  const header = `| ${Array.from({ length: safeCols }, (_, i) => `Column ${i + 1}`).join(' | ')} |`
  const divider = `| ${Array.from({ length: safeCols }, () => '---').join(' | ')} |`
  const body = Array.from(
    { length: safeRows },
    () => `| ${Array.from({ length: safeCols }, () => 'Cell').join(' | ')} |`,
  )

  return `\n${[header, divider, ...body].join('\n')}\n`
}

/** Catches runtime errors from draft MDX expressions during live preview. */
class PreviewErrorBoundary extends Component<
  { resetKey: string; children: React.ReactNode },
  { error: string | null }
> {
  state: { error: string | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error: error.message }
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null })
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <p className="font-semibold">Preview render error</p>
          <pre className="mt-1 whitespace-pre-wrap font-mono">{this.state.error}</pre>
        </div>
      )
    }
    return this.props.children
  }
}

/** Returns the first image file copied into the clipboard. */
function getClipboardImage(event: React.ClipboardEvent<HTMLTextAreaElement>) {
  const imageItem = Array.from(event.clipboardData?.items ?? []).find(
    item => item.kind === 'file' && item.type.startsWith('image/'),
  )
  const imageFile = Array.from(event.clipboardData?.files ?? []).find(file =>
    file.type.startsWith('image/'),
  )
  return imageItem?.getAsFile() ?? imageFile ?? null
}

function useOutsideClose(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handleMouseDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [open, onClose])

  return ref
}

function ToolbarBtn({
  onClick,
  title,
  children,
}: {
  onClick: () => void
  title: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className="inline-grid h-8 min-w-8 place-items-center rounded px-2 text-xs text-neutral-600 transition-colors hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
    >
      {children}
    </button>
  )
}

function MediaInsertPopover({ onInsert }: { onInsert: (snippet: string) => void }) {
  const [open, setOpen] = useState(false)
  const [sourceMode, setSourceMode] = useState<MediaSourceMode>('upload')
  const [url, setUrl] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [type, setType] = useState<MediaType>('auto')
  const [altText, setAltText] = useState('')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const close = useCallback(() => setOpen(false), [])
  const containerRef = useOutsideClose(open, close)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setUploading(true)

    try {
      let src = normalizeMediaSource(url.trim())
      let resolvedType: MediaType = type

      if (sourceMode === 'upload') {
        if (!file) throw new Error('Choose a media file first')
        const result = await uploadMediaFile(file)
        src = result.url
        resolvedType = result.kind
      } else if (!src) {
        throw new Error('Enter a media URL')
      }

      if (resolvedType === 'auto') {
        resolvedType = isHlsSource(src) ? 'hls' : isVideoSource(src) ? 'video' : 'image'
      }

      const alt =
        resolvedType === 'hls'
          ? 'hls'
          : resolvedType === 'video'
            ? 'video'
            : altText.trim()

      onInsert(`\n![${alt}](${src})\n`)
      setUrl('')
      setFile(null)
      setAltText('')
      setType('auto')
      setOpen(false)
    } catch (err: any) {
      setError(err?.message ?? 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <ToolbarBtn onClick={() => setOpen(v => !v)} title="Insert image or video">
        Image / Video
      </ToolbarBtn>

      {open && (
        <form
          onSubmit={submit}
          className="absolute left-0 top-full z-30 mt-2 w-72 rounded-md border border-neutral-200 bg-white p-3 shadow-lg sm:left-auto sm:right-0 dark:border-neutral-700 dark:bg-neutral-900"
        >
          <div className="mb-3 text-xs font-semibold text-neutral-800 dark:text-neutral-100">
            Insert image or video
          </div>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 rounded border border-neutral-200 p-0.5 dark:border-neutral-700">
              {(['upload', 'url'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={sourceMode === mode}
                  onClick={() => {
                    setSourceMode(mode)
                    setError('')
                  }}
                  className={`h-8 rounded text-xs font-medium capitalize ${
                    sourceMode === mode
                      ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-black'
                      : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {sourceMode === 'url' ? (
              <>
                <label className="grid gap-1 text-xs text-neutral-600 dark:text-neutral-300">
                  <span>URL</span>
                  <input
                    type="text"
                    inputMode="url"
                    required
                    value={url}
                    onChange={e => setUrl(e.target.value)}
                    placeholder="https://..."
                    className="h-9 rounded border border-neutral-200 bg-white px-2.5 text-xs outline-none focus:border-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
                  />
                </label>
                <label className="grid gap-1 text-xs text-neutral-600 dark:text-neutral-300">
                  <span>Type</span>
                  <select
                    value={type}
                    onChange={e => setType(e.target.value as MediaType)}
                    className="h-9 rounded border border-neutral-200 bg-white px-2.5 text-xs outline-none focus:border-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
                  >
                    <option value="auto">Auto detect</option>
                    <option value="image">Image / GIF</option>
                    <option value="video">Video</option>
                    <option value="hls">HLS (.m3u8)</option>
                  </select>
                </label>
              </>
            ) : (
              <label className="grid gap-1 text-xs text-neutral-600 dark:text-neutral-300">
                <span>File (max 4 MB)</span>
                <input
                  type="file"
                  required
                  accept="image/jpeg,image/png,image/gif,image/webp,image/avif,video/mp4,video/webm,video/ogg,video/quicktime"
                  onChange={e => setFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs text-neutral-500 file:mr-3 file:rounded file:border-0 file:bg-neutral-100 file:px-3 file:py-2 file:text-xs file:font-medium dark:file:bg-neutral-800"
                />
              </label>
            )}

            <label className="grid gap-1 text-xs text-neutral-600 dark:text-neutral-300">
              <span>Alt text (optional, for images)</span>
              <input
                type="text"
                value={altText}
                onChange={e => setAltText(e.target.value)}
                placeholder="Describe image"
                className="h-9 rounded border border-neutral-200 bg-white px-2.5 text-xs outline-none focus:border-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
              />
            </label>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
            <button
              type="submit"
              disabled={uploading}
              className="h-9 rounded bg-neutral-900 px-3 text-xs font-medium text-white hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-neutral-100 dark:text-black"
            >
              {uploading ? 'Uploading...' : sourceMode === 'upload' ? 'Upload & insert' : 'Insert'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

function DiagramInsertPopover({ onInsert }: { onInsert: (snippet: string) => void }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const containerRef = useOutsideClose(open, close)

  const choose = (kind: DiagramKind) => {
    onInsert(`\n${DIAGRAM_TEMPLATES[kind]}\n`)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className="relative">
      <ToolbarBtn onClick={() => setOpen(v => !v)} title="Insert Mermaid diagram">
        Diagram
      </ToolbarBtn>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-30 mt-2 w-40 rounded-md border border-neutral-200 bg-white p-1 shadow-lg sm:left-auto sm:right-0 dark:border-neutral-700 dark:bg-neutral-900"
        >
          {(
            [
              ['flowchart', 'Flowchart'],
              ['sequence', 'Sequence'],
              ['class', 'Class'],
              ['state', 'State'],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              role="menuitem"
              onClick={() => choose(kind)}
              className="flex w-full items-center rounded px-2.5 py-1.5 text-left text-xs text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function TableInsertPopover({ onInsert }: { onInsert: (snippet: string) => void }) {
  const [open, setOpen] = useState(false)
  const [cols, setCols] = useState(3)
  const [rows, setRows] = useState(3)
  const close = useCallback(() => setOpen(false), [])
  const containerRef = useOutsideClose(open, close)

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    onInsert(buildMarkdownTable(cols, rows))
    setOpen(false)
  }

  return (
    <div ref={containerRef} className="relative">
      <ToolbarBtn onClick={() => setOpen(v => !v)} title="Insert Markdown table">
        Table
      </ToolbarBtn>

      {open && (
        <form
          onSubmit={submit}
          className="absolute left-0 top-full z-30 mt-2 w-56 rounded-md border border-neutral-200 bg-white p-3 shadow-lg sm:left-auto sm:right-0 dark:border-neutral-700 dark:bg-neutral-900"
        >
          <div className="mb-3 text-xs font-semibold text-neutral-800 dark:text-neutral-100">
            Insert table
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="grid gap-1 text-xs text-neutral-600 dark:text-neutral-300">
              <span>Columns</span>
              <input
                type="number"
                min={1}
                max={8}
                value={cols}
                onChange={e => setCols(Number(e.target.value))}
                className="h-8 rounded border border-neutral-200 bg-white px-2 text-xs outline-none focus:border-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
              />
            </label>
            <label className="grid gap-1 text-xs text-neutral-600 dark:text-neutral-300">
              <span>Rows</span>
              <input
                type="number"
                min={1}
                max={12}
                value={rows}
                onChange={e => setRows(Number(e.target.value))}
                className="h-8 rounded border border-neutral-200 bg-white px-2 text-xs outline-none focus:border-blue-500 dark:border-neutral-700 dark:bg-neutral-950"
              />
            </label>
          </div>
          <button
            type="submit"
            className="mt-3 h-8 w-full rounded bg-neutral-900 px-3 text-xs font-medium text-white hover:opacity-80 dark:bg-neutral-100 dark:text-black"
          >
            Insert {cols} × {rows} table
          </button>
        </form>
      )}
    </div>
  )
}

/** Plain MDX text editor with minimal toolbar and live server-compiled preview. */
export default function MdxEditor({
  value,
  onChange,
  placeholder = 'Write your post in MDX...',
}: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const valueRef = useRef(value)
  valueRef.current = value
  const [mode, setMode] = useState<ViewMode>('split')
  const [status, setStatus] = useState<StatusBanner | null>(null)
  const [compiled, setCompiled] = useState<MDXRemoteSerializeResult | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [compiling, setCompiling] = useState(false)

  // Replace current selection with wrapped or inserted raw MDX text.
  const applyEdit = useCallback(
    (
      transform: (selected: string) => {
        text: string
        selectStartOffset?: number
        selectEndOffset?: number
      },
    ) => {
      const el = textareaRef.current
      if (!el) return

      const start = el.selectionStart
      const end = el.selectionEnd
      const selected = value.slice(start, end)
      const { text, selectStartOffset, selectEndOffset } = transform(selected)
      const next = value.slice(0, start) + text + value.slice(end)
      const scrollTop = el.scrollTop

      onChange(next)

      requestAnimationFrame(() => {
        el.focus()
        el.scrollTop = scrollTop
        const nextStart = start + (selectStartOffset ?? text.length)
        const nextEnd = start + (selectEndOffset ?? text.length)
        el.setSelectionRange(nextStart, nextEnd)
      })
    },
    [value, onChange],
  )

  const wrapSelection = (before: string, after: string, fallback: string) => {
    applyEdit(selected => {
      const inner = selected || fallback
      return {
        text: `${before}${inner}${after}`,
        selectStartOffset: before.length,
        selectEndOffset: before.length + inner.length,
      }
    })
  }

  const insertAtCursor = (snippet: string) => {
    applyEdit(() => ({ text: snippet }))
  }

  const insertHeading = (level: string) => {
    if (!level) return
    const hashes = '#'.repeat(Number(level))
    applyEdit(selected => {
      const inner = selected || 'Heading'
      const prefix = `\n${hashes} `
      return {
        text: `${prefix}${inner}\n`,
        selectStartOffset: prefix.length,
        selectEndOffset: prefix.length + inner.length,
      }
    })
  }

  // Upload pasted clipboard images directly into the MDX source.
  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const file = getClipboardImage(event)
    if (!file) return

    event.preventDefault()
    const el = event.currentTarget
    const start = el.selectionStart
    const end = el.selectionEnd
    const placeholderText = '![Uploading image...]()'

    onChange(value.slice(0, start) + placeholderText + value.slice(end))
    setStatus({ kind: 'info', message: 'Uploading pasted image...' })

    void uploadMediaFile(file)
      .then(result => {
        const mdImage = `![](${result.url})`
        onChange(valueRef.current.replace(placeholderText, mdImage))
        setStatus(null)
      })
      .catch((error: any) => {
        onChange(valueRef.current.replace(placeholderText, ''))
        setStatus({
          kind: 'error',
          message: error?.message ?? 'Could not paste this image',
        })
      })
  }

  // Compile MDX on the server whenever preview is visible.
  useEffect(() => {
    if (mode === 'write') return

    if (!value.trim()) {
      setCompiled(null)
      setPreviewError(null)
      setCompiling(false)
      return
    }

    const controller = new AbortController()
    setCompiling(true)

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/mdx-preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: value }),
          signal: controller.signal,
        })
        const data = await res.json()
        if (controller.signal.aborted) return

        if (!res.ok || !data.ok) {
          setPreviewError(data.error ?? 'Preview compilation failed')
        } else {
          setPreviewError(null)
          setCompiled(data.compiled ?? null)
        }
      } catch (error: any) {
        if (error?.name === 'AbortError') return
        setPreviewError(error?.message ?? 'Failed to load preview')
      } finally {
        if (!controller.signal.aborted) setCompiling(false)
      }
    }, PREVIEW_DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [value, mode])

  const lineCount = value ? value.split('\n').length : 1
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0

  return (
    <div className="overflow-hidden rounded-lg border border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-950">
      {/* Minimal Toolbar (no custom browser keybinds) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900">
        <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="MDX formatting">
          <select
            aria-label="Heading level"
            value=""
            onChange={e => insertHeading(e.target.value)}
            className="h-8 rounded border border-neutral-200 bg-white px-2 text-xs text-neutral-700 outline-none focus:border-blue-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-200"
          >
            <option value="">Heading</option>
            <option value="1">Heading 1</option>
            <option value="2">Heading 2</option>
            <option value="3">Heading 3</option>
            <option value="4">Heading 4</option>
          </select>

          <span className="mx-1 h-4 w-px bg-neutral-200 dark:bg-neutral-700" />

          <ToolbarBtn onClick={() => wrapSelection('**', '**', 'bold text')} title="Bold">
            <strong>B</strong>
          </ToolbarBtn>
          <ToolbarBtn onClick={() => wrapSelection('*', '*', 'italic text')} title="Italic">
            <em>I</em>
          </ToolbarBtn>

          <span className="mx-1 h-4 w-px bg-neutral-200 dark:bg-neutral-700" />

          <ToolbarBtn onClick={() => insertAtCursor('\n- Item\n')} title="Bullet list">
            <span className="font-mono">-≡</span>
          </ToolbarBtn>
          <ToolbarBtn onClick={() => insertAtCursor('\n1. Item\n')} title="Numbered list">
            <span className="font-mono">1.</span>
          </ToolbarBtn>

          <span className="mx-1 h-4 w-px bg-neutral-200 dark:bg-neutral-700" />

          <MediaInsertPopover onInsert={insertAtCursor} />
          <DiagramInsertPopover onInsert={insertAtCursor} />
          <TableInsertPopover onInsert={insertAtCursor} />
        </div>

        {/* View switcher */}
        <div
          className="inline-flex rounded-md border border-neutral-200 bg-white p-0.5 dark:border-neutral-700 dark:bg-neutral-950"
          role="tablist"
          aria-label="Editor view mode"
        >
          {(['write', 'split', 'preview'] as const).map(item => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={mode === item}
              onClick={() => setMode(item)}
              className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                mode === item
                  ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-black'
                  : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {/* Editor + Preview panes */}
      <div
        className={`grid min-h-[520px] ${
          mode === 'split'
            ? 'grid-cols-1 divide-y divide-neutral-200 lg:grid-cols-2 lg:divide-x lg:divide-y-0 dark:divide-neutral-700'
            : 'grid-cols-1'
        }`}
      >
        {mode !== 'preview' && (
          <textarea
            ref={textareaRef}
            value={value}
            onChange={e => onChange(e.target.value)}
            onPaste={handlePaste}
            placeholder={placeholder}
            spellCheck={false}
            className="min-h-[520px] w-full resize-y bg-white p-4 font-mono text-[13px] leading-relaxed text-neutral-900 outline-none placeholder:text-neutral-400 dark:bg-neutral-950 dark:text-neutral-100 dark:placeholder:text-neutral-600"
          />
        )}

        {mode !== 'write' && (
          <div className="min-h-[520px] overflow-auto bg-neutral-50/40 p-4 dark:bg-neutral-900/20">
            <div className="mb-3 flex items-center justify-between border-b border-neutral-200/80 pb-2 text-[10px] font-medium uppercase tracking-wider text-neutral-400 dark:border-neutral-800 dark:text-neutral-500">
              <span>MDX Preview</span>
              {compiling && <span>Updating...</span>}
            </div>

            {previewError && (
              <div
                role="alert"
                className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              >
                <p className="font-semibold">MDX syntax error</p>
                <pre className="mt-1 whitespace-pre-wrap font-mono">{previewError}</pre>
              </div>
            )}

            {!value.trim() ? (
              <p className="text-sm text-neutral-400 dark:text-neutral-600">
                Nothing to preview yet.
              </p>
            ) : compiled ? (
              <PreviewErrorBoundary resetKey={compiled.compiledSource}>
                <article className="prose max-w-none text-sm">
                  <MDXRemote {...compiled} components={mdxComponents} />
                </article>
              </PreviewErrorBoundary>
            ) : null}
          </div>
        )}
      </div>

      {/* Footer status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[11px] text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400">
        <span>
          {status ? (
            <span className={status.kind === 'error' ? 'text-red-600 dark:text-red-400' : ''}>
              {status.message}
            </span>
          ) : (
            'Plain MDX · Paste image to upload'
          )}
        </span>
        <span className="font-mono">
          {lineCount} {lineCount === 1 ? 'line' : 'lines'} · {wordCount} {wordCount === 1 ? 'word' : 'words'} · {value.length} chars
        </span>
      </div>
    </div>
  )
}
