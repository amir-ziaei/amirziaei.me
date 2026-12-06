import type { TestProject } from 'vitest/node'
import { buildSite, removeBuild } from './build'

// Builds the site once from the fixture content in test/fixtures/articles.
// Tests reach it with `inject('fixtureBuild')`. The production build of real
// content is still `npm run build`, into build/.

declare module 'vitest' {
  export interface ProvidedContext {
    fixtureBuild: string
  }
}

export default async function setup(project: TestProject) {
  const build = await buildSite('test/fixtures/articles')
  if (!build.ok) {
    throw new Error(`The fixture build failed:\n${build.output}`)
  }
  project.provide('fixtureBuild', build.directory)
  return () => removeBuild(build)
}
