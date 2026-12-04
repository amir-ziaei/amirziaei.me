import type { Route } from './+types/cv'
import { alert } from '~/lib/alert.server'
import { loadFallback, saveIfNew } from '~/lib/cv-fallback.server'

// Built and published by the CV repo's CI/CD on every push to main.
const CV_PDF_URL = 'https://amir-ziaei.github.io/cv/Amir_Ziaei_CV.pdf'

// Serves the CV at /cv without redirecting, so the address bar stays on this
// domain. The PDF is streamed through, never buffered.
//
// Caching: Cloudflare keeps the PDF for 1 minute; browsers revalidate on every
// visit (no-cache) and get a 304 while the ETag is unchanged.
//
// Availability: every new version is also saved to KV, and that copy is served
// when GitHub Pages is down (see ~/lib/cv-fallback.server). Failures are
// reported to Telegram via Chapar (see ~/lib/alert.server).
export async function loader({ request, context }: Route.LoaderArgs) {
  const { env, ctx } = context.cloudflare

  let upstream: Response
  try {
    upstream = await fetch(CV_PDF_URL, {
      cf: { cacheEverything: true, cacheTtl: 60 },
    })
  } catch (err) {
    return serveFallback(
      request,
      context,
      `the request to GitHub Pages failed: ${err}`,
    )
  }

  if (!upstream.ok || !upstream.body) {
    // Release the error body, if any; it isn't forwarded.
    await upstream.body?.cancel()
    return serveFallback(
      request,
      context,
      upstream.ok
        ? 'GitHub Pages returned an empty body'
        : `GitHub Pages returned HTTP ${upstream.status} ${upstream.statusText}`.trimEnd(),
    )
  }

  // One branch goes to the visitor, the other to the fallback store, which
  // reads it only when this is a version it doesn't have yet.
  const [body, copy] = upstream.body.tee()
  ctx.waitUntil(saveIfNew(env.CV_FALLBACK, upstream, copy))

  return respond(request, body, {
    etag: upstream.headers.get('ETag'),
    lastModified: upstream.headers.get('Last-Modified'),
    contentLength: upstream.headers.get('Content-Length'),
    source: 'origin',
  })
}

async function serveFallback(
  request: Request,
  context: Route.LoaderArgs['context'],
  reason: string,
) {
  const { env, ctx } = context.cloudflare
  const fallback = await loadFallback(env.CV_FALLBACK)

  const status = fallback
    ? `serving the saved copy from ${fallback.metadata.savedAt}`
    : 'no saved copy to serve, visitors get a 502'
  ctx.waitUntil(
    alert(
      env,
      'cv-unavailable',
      `⚠️ amirziaei.me/cv: ${reason}; ${status}.`,
    ),
  )

  if (!fallback) {
    return new Response('The CV is temporarily unavailable.', {
      status: 502,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }
  return respond(request, fallback.body, {
    ...fallback.metadata,
    source: 'fallback',
  })
}

async function respond(
  request: Request,
  body: ReadableStream,
  pdf: {
    etag: string | null
    lastModified: string | null
    contentLength: string | null
    // Where the PDF came from, for debugging: GitHub Pages or the KV copy.
    source: 'origin' | 'fallback'
  },
) {
  const headers = new Headers({
    'Content-Type': 'application/pdf',
    'Content-Disposition': 'inline; filename="Amir_Ziaei_CV.pdf"',
    'Cache-Control': 'no-cache',
    // PDFs can't carry <link rel="canonical">, so it goes in a header. It tells
    // search engines to index this URL rather than the GitHub Pages copy.
    Link: '<https://amirziaei.me/cv>; rel="canonical"',
    'X-CV-Source': pdf.source,
  })
  if (pdf.etag) headers.set('ETag', pdf.etag)
  if (pdf.lastModified) headers.set('Last-Modified', pdf.lastModified)

  if (pdf.etag && request.headers.get('If-None-Match') === pdf.etag) {
    // The body isn't needed; cancel it so its stream is released. With the
    // origin, this cancels only the visitor's branch: the copy can still be
    // saved.
    await body.cancel()
    return new Response(null, { status: 304, headers })
  }

  if (pdf.contentLength) headers.set('Content-Length', pdf.contentLength)
  return new Response(body, { headers })
}
