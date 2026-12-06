import { execFile } from 'node:child_process'
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

// Builds the site the way `npm run build` does, but from another content
// root and into a fresh temporary directory, so tests can see what a build
// of fixture content ships without touching the production build in build/.

export type Build = {
  /** Where the build went; pass it to `startSite`. */
  directory: string
  ok: boolean
  /** Everything the build printed, for asserting on build errors. */
  output: string
}

// The Cloudflare Vite plugin points `wrangler deploy` at the last build it
// wrote. A fixture build must never become what gets deployed.
const deployConfig = '.wrangler/deploy/config.json'

export async function buildSite(contentRoot: string): Promise<Build> {
  // Real path: Miniflare can't load modules through a symlinked temp dir.
  const directory = await realpath(
    await mkdtemp(path.join(tmpdir(), 'amirziaei-build-')),
  )
  const original = await readFile(deployConfig, 'utf8').catch(() => undefined)
  try {
    const { stdout, stderr } = await promisify(execFile)(
      'node_modules/.bin/react-router',
      ['build'],
      {
        env: {
          ...process.env,
          // Vitest sets NODE_ENV=test, which would make this a dev build.
          NODE_ENV: 'production',
          ARTICLES_ROOT: contentRoot,
          BUILD_DIRECTORY: directory,
        },
      },
    )
    return { directory, ok: true, output: stdout + stderr }
  } catch (error) {
    const { stdout = '', stderr = '' } = error as {
      stdout?: string
      stderr?: string
    }
    return { directory, ok: false, output: stdout + stderr }
  } finally {
    if (original === undefined) await rm(deployConfig, { force: true })
    else await writeFile(deployConfig, original)
  }
}

export async function removeBuild(build: Build) {
  await rm(build.directory, { recursive: true, force: true })
}
