import { Chapar } from '@amirstack/chapar'

// At most one alert per key in this window, so an outage that every visitor
// hits doesn't flood Telegram.
const THROTTLE_SECONDS = 10 * 60

type AlertEnv = Pick<
  CloudflareEnvironment,
  'CHAPAR_API_URL' | 'CHAPAR_AUTH_CLIENT_ID' | 'CHAPAR_AUTH_CLIENT_SECRET'
>

/**
 * Sends `text` to Telegram through Chapar, unless an alert with the same `key`
 * was sent in the last THROTTLE_SECONDS.
 *
 * Never throws: a failing alert must not affect the response being served.
 * Call it inside `ctx.waitUntil` so the visitor doesn't wait on it.
 *
 * The throttle lives in the Cache API, which is per data center: during a
 * global outage expect one alert per location that sees traffic, not one in
 * total.
 */
export async function alert(
  env: AlertEnv,
  key: string,
  text: string,
): Promise<void> {
  try {
    const cache = await caches.open('alerts')
    const marker = new Request(`https://alerts.internal/${key}`)
    if (await cache.match(marker)) return

    await new Chapar({
      apiUrl: env.CHAPAR_API_URL,
      auth: {
        clientId: env.CHAPAR_AUTH_CLIENT_ID,
        clientSecret: env.CHAPAR_AUTH_CLIENT_SECRET,
      },
    }).send({ content: { text } })

    // Only mark as sent once delivery succeeded, so a failed alert is retried
    // by the next failing request.
    await cache.put(
      marker,
      new Response(null, {
        headers: { 'Cache-Control': `max-age=${THROTTLE_SECONDS}` },
      }),
    )
  } catch (err) {
    console.error('Failed to send alert', { key, err })
  }
}
