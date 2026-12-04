import { Miniflare, Response, type Request } from 'miniflare'
import { unstable_getMiniflareWorkerOptions } from 'wrangler'

export async function startSite() {
  const githubPages = new FakeGitHubPages()
  const telegram = new FakeTelegram()
  const { workerOptions } = unstable_getMiniflareWorkerOptions('wrangler.toml')

  const miniflare = new Miniflare({
    ...workerOptions,
    modules: [{ type: 'ESModule', path: 'dist-dry-run/index.js' }],
    bindings: {
      ...workerOptions.bindings,
      CHAPAR_AUTH_CLIENT_ID: 'client-id',
      CHAPAR_AUTH_CLIENT_SECRET: 'client-secret',
    },
    outboundService: async (request) => {
      const { hostname } = new URL(request.url)
      if (hostname === 'amir-ziaei.github.io') return githubPages.serve()
      if (hostname === 'api.amirziaei.me') return telegram.receive(request)
      return new Response(null, { status: 404 })
    },
  })

  return {
    githubPages,
    telegram,
    get: (path: string, headers?: Record<string, string>) =>
      miniflare.dispatchFetch(`https://amirziaei.me${path}`, { headers }),
    stop: () => miniflare.dispose(),
  }
}

class FakeGitHubPages {
  #cv: string | null = null

  publish(cv: string) {
    this.#cv = cv
  }

  goDown() {
    this.#cv = null
  }

  serve() {
    if (this.#cv === null) return new Response('Unavailable', { status: 503 })
    return new Response(this.#cv, {
      headers: {
        'Content-Type': 'application/pdf',
        ETag: `"${this.#cv}"`,
      },
    })
  }
}

class FakeTelegram {
  messages: string[] = []

  async receive(request: Request) {
    const { content } = (await request.json()) as { content: { text: string } }
    this.messages.push(content.text)
    return Response.json({ ok: true, data: null })
  }
}
