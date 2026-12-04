// The last good copy of the CV, kept in Workers KV and served when GitHub
// Pages is unavailable.
//
// Two keys: PDF_KEY holds the PDF with its headers as metadata, and
// VERSION_KEY holds just its version, so checking whether the copy is current
// doesn't download the PDF. PDF_KEY is written first, so VERSION_KEY never
// claims a copy that isn't there yet.

const PDF_KEY = 'cv.pdf'
const VERSION_KEY = 'cv.version'

export type FallbackMetadata = {
  etag: string | null
  lastModified: string | null
  contentLength: string | null
  // When this copy was saved, as an ISO 8601 timestamp.
  savedAt: string
}

/**
 * Saves `body` as the fallback copy if `upstream` is a version the store
 * doesn't have yet. Consumes or cancels `body` either way. Never throws.
 */
export async function saveIfNew(
  kv: KVNamespace,
  upstream: Response,
  body: ReadableStream,
): Promise<void> {
  try {
    const version = versionOf(upstream.headers)
    if (!version) {
      // Without a version every request would rewrite the copy, which would
      // exhaust KV's daily write limit.
      console.warn('CV fallback not saved: upstream sent no ETag or Last-Modified')
      await body.cancel()
      return
    }

    // KV reads are cached at the edge for 60s, so a new CV version can take a
    // minute to be noticed, and a just-saved copy may be saved again. Both
    // are harmless.
    if ((await kv.get(VERSION_KEY, { cacheTtl: 60 })) === version) {
      await body.cancel()
      return
    }

    const metadata: FallbackMetadata = {
      etag: upstream.headers.get('ETag'),
      lastModified: upstream.headers.get('Last-Modified'),
      contentLength: upstream.headers.get('Content-Length'),
      savedAt: new Date().toISOString(),
    }
    await kv.put(PDF_KEY, body, { metadata })
    await kv.put(VERSION_KEY, version)
  } catch (err) {
    console.error('Failed to save the CV fallback copy', err)
    await body.cancel().catch(() => {})
  }
}

/** The fallback copy, or null if none was saved yet or KV is unreachable. */
export async function loadFallback(
  kv: KVNamespace,
): Promise<{ body: ReadableStream; metadata: FallbackMetadata } | null> {
  try {
    const { value, metadata } = await kv.getWithMetadata<FallbackMetadata>(
      PDF_KEY,
      { type: 'stream' },
    )
    if (!value || !metadata) return null
    return { body: value, metadata }
  } catch (err) {
    console.error('Failed to load the CV fallback copy', err)
    return null
  }
}

function versionOf(headers: Headers): string | null {
  return headers.get('ETag') ?? headers.get('Last-Modified')
}
