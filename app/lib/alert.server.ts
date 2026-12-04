import { Chapar } from '@amirstack/chapar'

const THROTTLE_SECONDS = 10 * 60

export async function sendAlert(env: Env, key: string, text: string) {
  if (import.meta.env.DEV) {
    console.warn(`Alert not sent in development: ${text}`)
    return
  }

  const sentAlerts = await caches.open('sent-alerts')
  const marker = new Request(`https://sent-alerts/${key}`)
  if (await sentAlerts.match(marker)) return

  await new Chapar({
    apiUrl: env.CHAPAR_API_URL,
    auth: {
      clientId: env.CHAPAR_AUTH_CLIENT_ID,
      clientSecret: env.CHAPAR_AUTH_CLIENT_SECRET,
    },
  }).send({ content: { text } })

  await sentAlerts.put(
    marker,
    new Response(null, {
      headers: { 'Cache-Control': `max-age=${THROTTLE_SECONDS}` },
    }),
  )
}
