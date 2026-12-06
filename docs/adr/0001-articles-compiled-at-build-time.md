# Articles are MDX compiled at build time, not delivered at runtime

Articles are MDX files in the repo, compiled into the site by the Vite build, so publishing an Article means deploying the site. We accept that cost because the site runs on Cloudflare Workers, which forbid `eval` and `new Function`: compiling MDX to JavaScript at request time is possible, but running the result is not, so "fetch MDX and render it" is not a cheap option here.

## Considered Options

- **Database with an admin panel.** Rejected: accounts, auth and an editor are far more than a personal blog needs.
- **Runtime delivery.** CI compiles Articles into self-contained code, publishes it to storage (R2/KV), and the Worker loads it as modules of a dynamically created Worker (Worker Loader) whose identity changes with each content version. This removes the redeploy, but adds a publish endpoint, storage, a parent/child Worker setup, slower cold starts, and a beta, paid-plan feature. Deferred until redeploys become a real pain.
- **A separate compile step producing artifacts consumed by the build.** Rejected for now: it has the cost of runtime delivery's pipeline with none of its benefit until something loads the artifacts at runtime.

## Consequences

The way out stays open on purpose. Article sources are plain MDX with frontmatter under `content/articles/`, and routes reach Articles only through one async interface, so moving to runtime delivery later means adding a compile-and-publish pipeline and replacing that interface, without touching Articles, routes or components. Because Articles may import their own files, that pipeline would need a bundler (esbuild or similar), not just an MDX compiler.
