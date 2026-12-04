import type { Route } from './+types/cv'
import { alert } from '~/lib/alert.server'

// Built and published by the CV repo's CI/CD on every push to main.
const CV_PDF_URL = 'https://amir-ziaei.github.io/cv/Amir_Ziaei_CV.pdf'

// Serves the CV at /cv without redirecting, so the address bar stays on this
// domain. The PDF is streamed through, never buffered.
//
// Caching: Cloudflare keeps the PDF for 1 minute; browsers revalidate on every
// visit (no-cache) and get a 304 while the ETag is unchanged.
//
// Failures are reported to Telegram via Chapar (see ~/lib/alert.server).
export async function loader({ request, context }: Route.LoaderArgs) {
  let upstream: Response
  try {
    upstream = await fetch(CV_PDF_URL, {
      cf: { cacheEverything: true, cacheTtl: 60 },
    })
  } catch (err) {
    return unavailable(context, `the request to GitHub Pages failed: ${err}`)
  }

  if (!upstream.ok || !upstream.body) {
    // Release the error body, if any; it isn't forwarded.
    await upstream.body?.cancel()
    return unavailable(
      context,
      upstream.ok
        ? 'GitHub Pages returned an empty body'
        : `GitHub Pages returned HTTP ${upstream.status} ${upstream.statusText}`.trimEnd(),
    )
  }

  const headers = new Headers({
    'Content-Type': 'application/pdf',
    'Content-Disposition': 'inline; filename="Amir_Ziaei_CV.pdf"',
    'Cache-Control': 'no-cache',
    // PDFs can't carry <link rel="canonical">, so it goes in a header. It tells
    // search engines to index this URL rather than the GitHub Pages copy.
    Link: '<https://amirziaei.me/cv>; rel="canonical"',
  })
  for (const name of ['Content-Length', 'ETag', 'Last-Modified']) {
    const value = upstream.headers.get(name)
    if (value) headers.set(name, value)
  }

  const etag = upstream.headers.get('ETag')
  if (etag && request.headers.get('If-None-Match') === etag) {
    // The body isn't needed; cancel it so the upstream stream is released.
    await upstream.body.cancel()
    headers.delete('Content-Length')
    return new Response(null, { status: 304, headers })
  }

  return new Response(upstream.body, { headers })
}

function unavailable(context: Route.LoaderArgs['context'], reason: string) {
  const { env, ctx } = context.cloudflare
  ctx.waitUntil(
    alert(env, 'cv-unavailable', `⚠️ amirziaei.me/cv is down: ${reason}.`),
  )
  return new Response('The CV is temporarily unavailable.', {
    status: 502,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
