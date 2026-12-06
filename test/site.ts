import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { Miniflare, Response, type Request } from 'miniflare'

/**
 * Starts the Worker built into `buildDirectory` in Miniflare, with fakes for
 * the outbound services. Defaults to the production build of real content.
 */
export async function startSite(buildDirectory = 'build') {
  const serverDirectory = path.join(buildDirectory, 'server')
  const worker: {
    main: string
    compatibility_date: string
    compatibility_flags: string[]
    vars: Record<string, string>
    assets: { directory: string }
  } = JSON.parse(
    readFileSync(path.join(serverDirectory, 'wrangler.json'), 'utf8'),
  )
  const modules = [
    worker.main,
    ...globSync('**/*.js', { cwd: serverDirectory, exclude: [worker.main] }),
  ].map(file => ({
    type: 'ESModule' as const,
    path: path.resolve(serverDirectory, file),
  }))

  const githubPages = new FakeGitHubPages()
  const chapar = new FakeChapar()

  const miniflare = new Miniflare({
    modules,
    modulesRoot: serverDirectory,
    // Static assets (the client build) are served ahead of the Worker, as on
    // Cloudflare.
    assets: {
      directory: path.resolve(serverDirectory, worker.assets.directory),
      routerConfig: { has_user_worker: true },
    },
    compatibilityDate: worker.compatibility_date,
    compatibilityFlags: worker.compatibility_flags,
    kvNamespaces: ['CV'],
    bindings: {
      ...worker.vars,
      CHAPAR_AUTH_CLIENT_ID: 'client-id',
      CHAPAR_AUTH_CLIENT_SECRET: 'client-secret',
    },
    outboundService: async (request: Request) => {
      const { hostname } = new URL(request.url)
      if (hostname === 'amir-ziaei.github.io') return githubPages.serve(request)
      if (hostname === 'api.amirziaei.me') return chapar.receive(request)
      return new Response(null, { status: 404 })
    },
  })

  return {
    githubPages,
    chapar,
    get: (path: string, headers?: Record<string, string>) =>
      miniflare.dispatchFetch(`https://amirziaei.me${path}`, { headers }),
    stop: async () => {
      githubPages.recover()
      await miniflare.dispose()
    },
  }
}

class FakeGitHubPages {
  #cv: string | null = null
  #stalled = Promise.withResolvers<void>()
  #isStalled = false

  publish(cv: string) {
    this.#cv = cv
  }

  goDown() {
    this.#cv = null
  }

  stall() {
    this.#isStalled = true
  }

  recover() {
    this.#stalled.resolve()
  }

  async serve(request: Request) {
    if (this.#isStalled) await this.#stalled.promise
    if (this.#cv === null) return new Response('Unavailable', { status: 503 })

    const etag = `"${this.#cv}"`
    if (request.headers.get('If-None-Match') === etag) {
      return new Response(null, { status: 304, headers: { ETag: etag } })
    }
    return new Response(this.#cv, {
      headers: { 'Content-Type': 'application/pdf', ETag: etag },
    })
  }
}

class FakeChapar {
  messages: string[] = []

  async receive(request: Request) {
    const { content } = (await request.json()) as { content: { text: string } }
    this.messages.push(content.text)
    return Response.json({ ok: true, data: null })
  }
}
