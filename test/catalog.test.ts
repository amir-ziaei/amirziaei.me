import { expect, test } from 'vitest'
import { catalog } from '../vite/catalog.ts'

const published = {
  title: 'An Article',
  status: 'published',
  publishedAt: '2025-01-19',
  description: 'A one-line summary.',
}

test('derives the slug from the filename or the folder name', () => {
  const articles = catalog(
    [
      { path: 'simple.mdx', frontmatter: published },
      { path: 'with-files/index.mdx', frontmatter: published },
    ],
    'production',
  )

  expect(articles.map(article => article.slug).sort()).toEqual([
    'simple',
    'with-files',
  ])
})

test('rejects two Articles with the same slug, naming both files', () => {
  expect(() =>
    catalog(
      [
        { path: 'same.mdx', frontmatter: published },
        { path: 'same/index.mdx', frontmatter: published },
      ],
      'production',
    ),
  ).toThrow(/same\.mdx.*same\/index\.mdx/)
})

test.each([
  ['title', { title: undefined }],
  ['title', { title: '' }],
  ['title', { title: 42 }],
  ['status', { status: undefined }],
  ['publishedAt', { publishedAt: undefined }],
  ['publishedAt', { publishedAt: 'last Tuesday' }],
  ['publishedAt', { publishedAt: '2025-02-30' }],
  ['updatedAt', { updatedAt: 'soon' }],
  ['description', { description: 42 }],
  ['description', { description: 'Two\nlines.' }],
])(
  'rejects an invalid or missing %s, naming the file and the field',
  (field, change) => {
    expect(() =>
      catalog(
        [{ path: 'broken.mdx', frontmatter: { ...published, ...change } }],
        'production',
      ),
    ).toThrow(new RegExp(`broken\\.mdx.*${field}`))
  },
)

test('rejects frontmatter that is missing entirely', () => {
  expect(() =>
    catalog([{ path: 'empty.mdx', frontmatter: null }], 'production'),
  ).toThrow(/empty\.mdx.*title/)
})

test('requires a description on a Published Article', () => {
  expect(() =>
    catalog(
      [
        {
          path: 'terse.mdx',
          frontmatter: { ...published, description: undefined },
        },
      ],
      'production',
    ),
  ).toThrow(/terse\.mdx.*description/)
})

test('lets a Draft go without a description', () => {
  const articles = catalog(
    [
      {
        path: 'early.mdx',
        frontmatter: { ...published, status: 'draft', description: undefined },
      },
    ],
    'development',
  )

  expect(articles).toEqual([expect.objectContaining({ slug: 'early' })])
})

test('includes Drafts in development but not in production', () => {
  const sources = [
    { path: 'done.mdx', frontmatter: published },
    { path: 'wip.mdx', frontmatter: { ...published, status: 'draft' } },
  ]

  const slugs = (mode: 'development' | 'production') =>
    catalog(sources, mode)
      .map(article => article.slug)
      .sort()

  expect(slugs('development')).toEqual(['done', 'wip'])
  expect(slugs('production')).toEqual(['done'])
})

test('rejects an invalid Draft even in production', () => {
  expect(() =>
    catalog(
      [{ path: 'wip.mdx', frontmatter: { status: 'draft' } }],
      'production',
    ),
  ).toThrow(/wip\.mdx.*title/)
})

test('orders Articles newest publishedAt first', () => {
  const articles = catalog(
    [
      {
        path: 'middle.mdx',
        frontmatter: { ...published, publishedAt: '2025-03-01' },
      },
      {
        path: 'oldest.mdx',
        frontmatter: { ...published, publishedAt: '2024-12-31' },
      },
      {
        path: 'newest/index.mdx',
        frontmatter: { ...published, publishedAt: '2026-01-02' },
      },
    ],
    'production',
  )

  expect(articles.map(article => article.slug)).toEqual([
    'newest',
    'middle',
    'oldest',
  ])
})

test('rejects an unknown status', () => {
  expect(() =>
    catalog(
      [
        {
          path: 'unlisted.mdx',
          frontmatter: { ...published, status: 'unlisted' },
        },
      ],
      'production',
    ),
  ).toThrow(/unlisted\.mdx.*status/)
})
