/** Escapes text for use in XML element content or attribute values. */
export function escapeXml(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

/** An XML document response, with the declaration prepended. */
export function xmlResponse(body: string, contentType: string) {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`, {
    headers: { 'Content-Type': `${contentType}; charset=utf-8` },
  })
}
