import type { Route } from './+types/cv'
import { sendAlert } from '~/lib/alert.server'

// Built and published by the CV repo's CI/CD on every push to main.
const CV_PDF_URL = 'https://amir-ziaei.github.io/cv/Amir_Ziaei_CV.pdf'
const SAVED_COPY_KEY = 'cv'

type PdfInfo = {
  etag: string | null
  lastModified: string | null
  contentLength: string | null
}
type SavedCopyInfo = PdfInfo & { savedAt: string }

// Serves the CV at /cv without redirecting, so the address bar stays on this
// domain. The PDF is streamed through, never buffered. Every new version is
// saved to KV and served from there when GitHub Pages is unavailable.
export async function loader({ request, context }: Route.LoaderArgs) {
  const { env, ctx } = context.cloudflare

  let pdf: Awaited<ReturnType<typeof fetchFromGitHubPages>>
  try {
    pdf = await fetchFromGitHubPages()
  } catch (err) {
    return serveSavedCopy(request, context, String(err))
  }

  const [body, copy] = pdf.body.tee()
  ctx.waitUntil(saveIfNew(env.CV_FALLBACK, copy, pdf.info))
  return pdfResponse(request, body, pdf.info, 'github-pages')
}

async function fetchFromGitHubPages() {
  const response = await fetch(CV_PDF_URL, {
    cf: { cacheEverything: true, cacheTtl: 60 },
  })
  if (!response.ok || !response.body) {
    await response.body?.cancel()
    throw new Error(`GitHub Pages responded with HTTP ${response.status}`)
  }
  const info: PdfInfo = {
    etag: response.headers.get('ETag'),
    lastModified: response.headers.get('Last-Modified'),
    contentLength: response.headers.get('Content-Length'),
  }
  return { body: response.body, info }
}

async function saveIfNew(kv: KVNamespace, pdf: ReadableStream, info: PdfInfo) {
  const saved = await kv.getWithMetadata<SavedCopyInfo>(SAVED_COPY_KEY, 'stream')
  await saved.value?.cancel()
  if (!info.etag || saved.metadata?.etag === info.etag) {
    await pdf.cancel()
    return
  }
  const metadata: SavedCopyInfo = { ...info, savedAt: new Date().toISOString() }
  await kv.put(SAVED_COPY_KEY, pdf, { metadata })
}

async function serveSavedCopy(
  request: Request,
  context: Route.LoaderArgs['context'],
  reason: string,
) {
  const { env, ctx } = context.cloudflare
  const { value: pdf, metadata: info } =
    await env.CV_FALLBACK.getWithMetadata<SavedCopyInfo>(SAVED_COPY_KEY, 'stream')

  const outcome = info
    ? `serving the copy saved at ${info.savedAt}`
    : 'no saved copy, responding with 502'
  ctx.waitUntil(
    sendAlert(env, 'cv-unavailable', `⚠️ amirziaei.me/cv: ${reason}; ${outcome}.`),
  )

  if (!pdf || !info) {
    return new Response('The CV is temporarily unavailable.', {
      status: 502,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }
  return pdfResponse(request, pdf, info, 'saved-copy')
}

async function pdfResponse(
  request: Request,
  body: ReadableStream,
  info: PdfInfo,
  source: 'github-pages' | 'saved-copy',
) {
  const headers = new Headers({
    'Content-Type': 'application/pdf',
    'Content-Disposition': 'inline; filename="Amir_Ziaei_CV.pdf"',
    // Browsers revalidate on every visit and get a 304 while the ETag matches.
    'Cache-Control': 'no-cache',
    // PDFs can't carry <link rel="canonical">, so it goes in a header. It tells
    // search engines to index this URL rather than the GitHub Pages copy.
    Link: '<https://amirziaei.me/cv>; rel="canonical"',
    'X-CV-Source': source,
  })
  if (info.etag) headers.set('ETag', info.etag)
  if (info.lastModified) headers.set('Last-Modified', info.lastModified)

  if (info.etag && request.headers.get('If-None-Match') === info.etag) {
    await body.cancel()
    return new Response(null, { status: 304, headers })
  }
  if (info.contentLength) headers.set('Content-Length', info.contentLength)
  return new Response(body, { headers })
}
