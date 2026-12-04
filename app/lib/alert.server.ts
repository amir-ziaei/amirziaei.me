import { Chapar } from '@amirstack/chapar'

export async function sendAlert(env: Env, text: string) {
  if (import.meta.env.DEV) {
    console.warn(`Alert not sent in development: ${text}`)
    return
  }

  await new Chapar({
    apiUrl: env.CHAPAR_API_URL,
    auth: {
      clientId: env.CHAPAR_AUTH_CLIENT_ID,
      clientSecret: env.CHAPAR_AUTH_CLIENT_SECRET,
    },
  }).send({ content: { text } })
}
