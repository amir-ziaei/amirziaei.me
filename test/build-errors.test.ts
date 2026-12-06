import { expect, test } from 'vitest'
import { buildSite, removeBuild } from './build'

// Content the catalog rejects must fail the real build, not just the catalog.

test('fails the build when two Articles share a slug, naming both files', async () => {
  const build = await buildSite('test/fixtures/duplicate-slug')
  await removeBuild(build)

  expect(build.ok).toBe(false)
  expect(build.output).toContain(
    'twice.mdx and twice/index.mdx: both are the Article "twice"',
  )
}, 30_000)
