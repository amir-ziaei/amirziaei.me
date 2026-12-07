import type { Route } from './+types/cv'
import { cloudflareContext } from '~/context'
import { sendAlert } from '~/lib/alert.server'

// Built and published by the CV repo's CI/CD on every push to main.
const CV_PDF_URL = 'https://amir-ziaei.github.io/cv/Amir_Ziaei_CV.pdf'
const CV_KEY = 'cv'
const ALERT_SENT_KEY = 'cv-alert-sent'
const ALERT_INTERVAL_SECONDS = 10 * 60

type PdfInfo = {
  etag: string | null
  lastModified: string | null
  contentLength: string | null
}
type SavedCopyInfo = PdfInfo & { savedAt: string }
type Pdf = { body: ReadableStream; info: PdfInfo }

// Serves the CV at /cv without redirecting, so the address bar stays on this
// domain. Visitors get the copy saved in KV right away; it's refreshed from
// GitHub Pages after the response is sent.
export async function loader({ request, context }: Route.LoaderArgs) {
  const { env, ctx } = context.get(cloudflareContext)
  const saved = await env.CV.getWithMetadata<SavedCopyInfo>(CV_KEY, 'stream')

  if (saved.value && saved.metadata) {
    ctx.waitUntil(refresh(env, saved.metadata))
    return pdfResponse(request, saved.value, saved.metadata)
  }

  let pdf: Pdf
  try {
    pdf = await fetchFromGitHubPages()
  } catch (err) {
    ctx.waitUntil(alertOnce(env, `${err}; no saved copy, responding with 502`))
    return new Response('The CV is temporarily unavailable.', {
      status: 502,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }
  const [body, copy] = pdf.body.tee()
  ctx.waitUntil(save(env, copy, pdf.info))
  return pdfResponse(request, body, pdf.info)
}

async function refresh(env: Env, current: SavedCopyInfo) {
  let pdf: Pdf | null
  try {
    pdf = await fetchFromGitHubPages(current.etag)
  } catch (err) {
    await alertOnce(env, `${err}; serving the copy saved at ${current.savedAt}`)
    return
  }
  if (pdf) await save(env, pdf.body, pdf.info)
}

async function fetchFromGitHubPages(): Promise<Pdf>
async function fetchFromGitHubPages(
  ifChangedFrom: string | null,
): Promise<Pdf | null>
async function fetchFromGitHubPages(ifChangedFrom?: string | null) {
  const response = await fetch(CV_PDF_URL, {
    // Otherwise Cloudflare may answer from its cache and keep serving an old CV
    // for minutes after a new one is published.
    cache: 'no-store',
    headers: ifChangedFrom ? { 'If-None-Match': ifChangedFrom } : {},
  })
  if (response.status === 304) return null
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

async function save(env: Env, pdf: ReadableStream, info: PdfInfo) {
  const metadata: SavedCopyInfo = { ...info, savedAt: new Date().toISOString() }
  await env.CV.put(CV_KEY, pdf, { metadata })
}

async function alertOnce(env: Env, problem: string) {
  if (await env.CV.get(ALERT_SENT_KEY)) return
  await sendAlert(env, `⚠️ amirziaei.me/cv: ${problem}.`)
  await env.CV.put(ALERT_SENT_KEY, 'true', {
    expirationTtl: ALERT_INTERVAL_SECONDS,
  })
}

async function pdfResponse(
  request: Request,
  body: ReadableStream,
  info: PdfInfo,
) {
  const headers = new Headers({
    'Content-Type': 'application/pdf',
    'Content-Disposition': 'inline; filename="Amir_Ziaei_CV.pdf"',
    // Browsers revalidate on every visit and get a 304 while the ETag matches.
    'Cache-Control': 'no-cache',
    // PDFs can't carry <link rel="canonical">, so it goes in a header. It tells
    // search engines to index this URL rather than the GitHub Pages copy.
    Link: '<https://amirziaei.me/cv>; rel="canonical"',
  })
  if (info.etag) headers.set('ETag', info.etag)
  if (info.lastModified) headers.set('Last-Modified', info.lastModified)

  const ifNoneMatch = request.headers.get('If-None-Match')
  if (info.etag && matchesETag(ifNoneMatch, info.etag)) {
    await body.cancel()
    return new Response(null, { status: 304, headers })
  }
  if (info.contentLength) headers.set('Content-Length', info.contentLength)
  return new Response(body, { headers })
}

// If-None-Match uses weak comparison and may list several ETags or be "*"
// (RFC 9110, section 13.1.2). Cloudflare also weakens ETags when it
// compresses a response, so browsers often send back W/"…".
function matchesETag(ifNoneMatch: string | null, etag: string) {
  if (!ifNoneMatch) return false
  if (ifNoneMatch.trim() === '*') return true
  const opaque = (tag: string) => tag.replace(/^W\//, '')
  const sent = ifNoneMatch.match(/(?:W\/)?"[^"]*"/g) ?? []
  return sent.some(tag => opaque(tag) === opaque(etag))
}
