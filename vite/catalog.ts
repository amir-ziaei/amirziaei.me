import { z } from 'zod'

// The Article catalog: every rule about which Articles exist and what they
// say. It sees only paths (relative to the content root) and parsed
// frontmatter, never Vite or the file system, so the build decides what to
// import from its result and the rules can be tested in memory.

export type ArticleSource = {
  /** Relative to the content root: `<slug>.mdx` or `<slug>/index.mdx`. */
  path: string
  frontmatter: unknown
}

export type Mode = 'development' | 'production'

const statuses = ['draft', 'published'] as const

/** Where an Article stands: a Draft or Published. */
export type Status = (typeof statuses)[number]

const date = z.iso.date({ error: 'must be a date like 2025-01-19' })
const oneLine = z
  .string()
  .min(1, 'must not be empty')
  .regex(/^[^\r\n]*$/, 'must be one line')

const frontmatterSchema = z
  .strictObject({
    title: oneLine,
    status: z.enum(statuses, {
      error: 'must be "draft" or "published"',
    }),
    publishedAt: date,
    updatedAt: date.optional(),
    description: oneLine.optional(),
  })
  // A Draft may not know its summary yet; a Published Article must.
  .refine(
    frontmatter =>
      frontmatter.status !== 'published' || frontmatter.description,
    { path: ['description'], message: 'is required on a Published Article' },
  )

export type Frontmatter = z.infer<typeof frontmatterSchema>

/** What the site knows about an Article without its body. */
export type ArticleMetadata = Frontmatter & { slug: string }

export type CatalogEntry = ArticleMetadata & {
  /** The Article's source, as given. */
  path: string
}

/**
 * The Articles the build ships in this mode, newest `publishedAt` first.
 * Throws one error listing every content problem when any source is invalid,
 * Drafts included, whatever the mode.
 */
export function catalog(
  sources: Array<ArticleSource>,
  mode: Mode,
): Array<CatalogEntry> {
  const problems: Array<string> = []
  const pathsBySlug = new Map<string, string>()
  const entries: Array<CatalogEntry> = []

  for (const source of sources) {
    const slug = slugOf(source.path)
    if (slug === undefined) {
      problems.push(
        `${source.path}: is not <slug>.mdx or <slug>/index.mdx under the content root`,
      )
      continue
    }
    const other = pathsBySlug.get(slug)
    if (other !== undefined) {
      problems.push(
        `${other} and ${source.path}: both are the Article "${slug}"`,
      )
    }
    pathsBySlug.set(slug, source.path)

    const result = frontmatterSchema.safeParse(source.frontmatter ?? {})
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path.join('.') || 'frontmatter'
        problems.push(`${source.path}: "${field}" ${issue.message}`)
      }
      continue
    }
    entries.push({ ...result.data, slug, path: source.path })
  }

  if (problems.length > 0) {
    throw new Error(`Invalid Article content:\n  ${problems.join('\n  ')}`)
  }

  return entries
    .filter(entry => mode === 'development' || entry.status === 'published')
    .sort(
      // ISO dates sort as strings; the slug keeps same-day Articles stable.
      (a, b) =>
        b.publishedAt.localeCompare(a.publishedAt) ||
        a.slug.localeCompare(b.slug),
    )
}

function slugOf(path: string): string | undefined {
  return /^([^/]+)(?:\.mdx|\/index\.mdx)$/.exec(path)?.[1]
}
