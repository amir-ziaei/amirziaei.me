import { Miniflare, Response, type Request } from 'miniflare'
import { unstable_getMiniflareWorkerOptions } from 'wrangler'

export async function startSite() {
  const githubPages = new FakeGitHubPages()
  const chapar = new FakeChapar()
  const { workerOptions } = unstable_getMiniflareWorkerOptions('wrangler.toml')

  const miniflare = new Miniflare({
    ...workerOptions,
    modules: [{ type: 'ESModule', path: 'dist/index.js' }],
    bindings: {
      ...workerOptions.bindings,
      CHAPAR_AUTH_CLIENT_ID: 'client-id',
      CHAPAR_AUTH_CLIENT_SECRET: 'client-secret',
    },
    outboundService: async (request) => {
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
