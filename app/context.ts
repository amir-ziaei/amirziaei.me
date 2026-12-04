import { createContext } from 'react-router'

// The Worker's bindings and execution context, set for every request in
// workers/app.ts and read in loaders with context.get(cloudflareContext).
export const cloudflareContext = createContext<{
  env: Env
  ctx: ExecutionContext
}>()
