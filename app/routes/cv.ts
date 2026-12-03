import type { Route } from './+types/cv'

// Built and published by the CV repo's CI/CD on every push to main.
const CV_PDF_URL = 'https://amir-ziaei.github.io/cv/Amir_Ziaei_CV.pdf'

// Serves the CV at /cv without redirecting, so the address bar stays on this
// domain. The PDF is streamed through, never buffered.
//
// Caching: Cloudflare keeps the PDF for 1 minute; browsers revalidate on every
// visit (no-cache) and get a 304 while the ETag is unchanged.
export async function loader({ request }: Route.LoaderArgs) {
  const upstream = await fetch(CV_PDF_URL, {
    cf: { cacheEverything: true, cacheTtl: 60 },
  })

  if (!upstream.ok || !upstream.body) {
    return new Response('The CV is temporarily unavailable.', {
      status: 502,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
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
