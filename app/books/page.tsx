'use client'

import { useState, useEffect } from 'react'

function sortEntries(entries: any[]) {
  return [...entries].sort((a, b) => Number(b.type === 'dir') - Number(a.type === 'dir'))
}

function FileNode({ item, fileSize }: { item: any; fileSize: number }) {
  const [isOpen, setIsOpen] = useState(false)
  const [children, setChildren] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(false)

  const toggleFolder = async () => {
    if (item.type !== 'dir') return

    const nextState = !isOpen
    setIsOpen(nextState)

    // Only fetch data when opening and nothing is cached yet
    if (nextState && children.length === 0) {
      setIsLoading(true)
      setError(false)
      try {
        const res = await fetch(`/api/books?path=${encodeURIComponent(item.path)}`)

        if (!res.ok) throw new Error('API Error')

        const data = await res.json()

        // GitHub API returns an array for a folder, an object for a file
        setChildren(Array.isArray(data) ? sortEntries(data) : [])
      } catch (err) {
        console.error('Fetch books error:', err)
        setError(true)
      } finally {
        setIsLoading(false)
      }
    }
  }

  const extension = item.type === 'file' ? item.name.split('.').pop()?.toUpperCase() : ''
  const rawUrl = item.download_url || item.html_url

  return (
    <div className="flex flex-col">
      <div
        className="group flex cursor-pointer items-center justify-between border-b border-neutral-100 px-4 py-2 transition-colors hover:bg-neutral-100 dark:border-neutral-800 dark:hover:bg-neutral-900"
        onClick={toggleFolder}
      >
        <div className="flex items-center gap-3">
          <span className="select-none text-lg">
            {item.type === 'dir' ? (isOpen ? '\u{1F4C2}' : '\u{1F4C1}') : '\u{1F4C4}'}
          </span>
          <span
            style={{ fontSize: `${fileSize}px` }}
            className="max-w-[200px] truncate font-mono text-neutral-700 dark:text-neutral-300 md:max-w-xs"
          >
            {item.name}
          </span>
        </div>

        {item.type === 'file' && (
          <div className="flex items-center gap-2 opacity-100 transition-all sm:opacity-0 sm:group-hover:opacity-100">
            <span className="hidden rounded border border-neutral-200 bg-neutral-100 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-neutral-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400 md:block">
              {extension}
            </span>

            <a
              href={rawUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1 rounded bg-neutral-200 px-3 py-1 text-[10px] font-bold uppercase shadow-sm transition-all hover:bg-blue-600 hover:text-white dark:bg-neutral-800"
            >
              DOWNLOAD RAW &#11015;
            </a>
          </div>
        )}
      </div>

      {isOpen && (
        <div className="ml-6 border-l border-neutral-200 bg-neutral-50/30 dark:border-neutral-800 dark:bg-neutral-900/10">
          {isLoading && <div className="animate-pulse px-4 py-2 text-xs text-neutral-400">Loading...</div>}
          {error && <div className="px-4 py-2 text-xs text-red-500">Failed to load. Limit reached?</div>}
          {!isLoading &&
            !error &&
            children.map((child: any) => (
              <FileNode key={child.sha} item={child} fileSize={fileSize} />
            ))}
        </div>
      )}
    </div>
  )
}

export default function BooksPage() {
  const [rootFiles, setRootFiles] = useState<any[]>([])
  const [hasMounted, setHasMounted] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [books, setBooks] = useState({
    title: 'Books Collection',
    description: 'Interactive explorer with direct raw access to my GitHub assets.',
    owner: 'notoxus',
    repo: 'docs',
    branch: 'main',
    path: 'book',
  })
  const [fontSizes, setFontSizes] = useState({ title: 24, description: 16, file: 14 })

  useEffect(() => {
    setHasMounted(true)
    fetch('/api/books')
      .then((res) => {
        if (!res.ok) throw new Error(`GitHub API returned ${res.status}`)
        return res.json()
      })
      .then((data) => {
        if (Array.isArray(data.items)) {
          setRootFiles(sortEntries(data.items))
          setBooks(data.books)
          setFontSizes(data.fontSizes)
        }
      })
      .catch(() => {
        setRootFiles([])
        setLoadError(true)
      })
      .finally(() => setIsLoading(false))
  }, [])

  // Prevent Next.js hydration mismatch
  if (!hasMounted) return null

  const githubTreeUrl = `https://github.com/${books.owner}/${books.repo}/tree/${books.branch}${
    books.path ? `/${books.path}` : ''
  }`

  return (
    <section>
      <h1 style={{ fontSize: `${fontSizes.title}px` }} className="mb-8 font-semibold tracking-tighter">
        {books.title}
      </h1>
      <p style={{ fontSize: `${fontSizes.description}px` }} className="mb-6 text-neutral-600 dark:text-neutral-400">
        {books.description}
      </p>

      <div className="overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-black">
        {isLoading ? (
          <div className="animate-pulse p-8 text-center font-mono text-sm text-neutral-500">
            Connecting to GitHub API...
          </div>
        ) : loadError ? (
          <div className="p-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
            The books collection could not be loaded from GitHub right now. You can still browse the source directly on{' '}
            <a
              href={githubTreeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              GitHub
            </a>
            .
          </div>
        ) : rootFiles.length === 0 ? (
          <div className="p-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
            No public books are available yet.
          </div>
        ) : (
          rootFiles.map((file: any) => (
            <FileNode key={file.sha} item={file} fileSize={fontSizes.file} />
          ))
        )}
      </div>
    </section>
  )
}
