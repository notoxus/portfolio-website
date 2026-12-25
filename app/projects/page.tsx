import ProjectShowcase from 'app/components/ProjectShowcase'
import { getProjects } from 'lib/projects'
import { getSiteSettings } from 'lib/site-settings'
import { fontSizeStyle, responsiveFontSizeStyle } from 'lib/font-sizes'
import SearchInput from 'app/components/SearchInput'

export const metadata = {
  title: 'Showcase',
  description:
    'Interactive project showcase by Phuoc Thinh with video walkthroughs and feature demos.',
  openGraph: {
    title: 'Showcase — Phuoc Thinh',
    description:
      'Interactive project showcase by Phuoc Thinh with video walkthroughs and feature demos.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Showcase — Phuoc Thinh',
    description:
      'Interactive project showcase by Phuoc Thinh with video walkthroughs and feature demos.',
  },
}

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; project?: string }>
}) {
  const [settings, projects, params] = await Promise.all([
    getSiteSettings(),
    getProjects(),
    searchParams,
  ])
  const q = params.q
  const initialProjectId = params.project

  return (
    <section>
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p style={fontSizeStyle(settings.fontSizes.projectsEyebrow)} className="mb-2 text-neutral-500 dark:text-neutral-500">
            {settings.projectsPage.eyebrow}
          </p>
          <div>
            <h1 style={responsiveFontSizeStyle(settings.fontSizes.projectsTitle)} className="font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
              {settings.projectsPage.title}
            </h1>
          </div>
        </div>
        <div className="max-w-md sm:text-right">
          <p style={fontSizeStyle(settings.fontSizes.projectsDescription)} className="leading-6 text-neutral-600 dark:text-neutral-400">
            {settings.projectsPage.description}
          </p>
        </div>
      </div>

      <div className="mb-8">
        <SearchInput placeholder="Search projects by title, tech, or kind..." />
      </div>

      <ProjectShowcase
        projects={projects}
        initialProjectId={initialProjectId}
        searchQuery={q}
        fontSizes={{
          projectTitle: settings.fontSizes.projectTitle,
          projectKind: settings.fontSizes.projectKind,
          projectDescription: settings.fontSizes.projectDescription,
          projectTech: settings.fontSizes.projectTech,
        }}
      />
    </section>
  )
}
