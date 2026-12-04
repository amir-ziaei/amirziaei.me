// Bindings available on the Worker's `env`.
//
// CV_FALLBACK is the KV namespace in wrangler.toml holding the last good copy
// of the CV.
//
// CHAPAR_API_URL is a var in wrangler.toml. The two CHAPAR_AUTH_* values are
// the Cloudflare Access service token that lets this Worker call Chapar; set
// them as secrets with `wrangler secret put`.
interface Env {
  CV_FALLBACK: KVNamespace
  CHAPAR_API_URL: string
  CHAPAR_AUTH_CLIENT_ID: string
  CHAPAR_AUTH_CLIENT_SECRET: string
}
