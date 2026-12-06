# amirziaei.me

Source for [amirziaei.me](https://amirziaei.me): a small personal site and blog built with [React Router](https://reactrouter.com/) (framework mode, server-rendered) and [Tailwind CSS](https://tailwindcss.com/), running as a [Cloudflare Worker](https://developers.cloudflare.com/workers/).

## Pages

| Path          | Source                   | What it is                                           |
| ------------- | ------------------------ | ---------------------------------------------------- |
| `/`           | `app/routes/home.tsx`    | Home page                                            |
| `/blog`       | `app/routes/blog.tsx`    | List of articles                                     |
| `/blog/:slug` | `app/routes/article.tsx` | One article                                          |
| `/cv`         | `app/routes/cv.ts`       | The CV as a PDF (see [How /cv works](#how-cv-works)) |

Articles live in `app/db.ts`. To publish one, add an entry to the `articles` array.

## Development

Requires Node.js 22.

```bash
npm install
```

```bash
npm run dev
```

The dev server runs at http://localhost:5173 inside `workerd`, the same runtime as production, through the Cloudflare Vite plugin. In development, `/cv` alerts are logged to the console instead of being sent.

| Script              | What it does                                                               |
| ------------------- | -------------------------------------------------------------------------- |
| `npm run dev`       | Dev server with HMR                                                        |
| `npm run build`     | Production build into `build/`                                             |
| `npm run preview`   | Build, then serve the build locally                                        |
| `npm run typegen`   | Regenerate `worker-configuration.d.ts` from `wrangler.toml`                |
| `npm run typecheck` | Check the binding types are current, generate route types, type-check      |
| `npm run lint`      | Lint with Oxlint and check formatting with Prettier                        |
| `npm run format`    | Format with Prettier and apply Oxlint fixes                                |
| `npm test`          | Build, then run the tests in `test/` against the built Worker in Miniflare |

The tests (`test/site.ts`) run the real Worker bundle and fake its outside services: GitHub Pages and the Chapar alert API. Before the tests run, `test/global-setup.ts` also builds the site from the fixture Articles in `test/fixtures/articles` into a temporary directory, to check what a build actually ships (Drafts, for one, must leave no trace). That build never touches `build/` or what `wrangler deploy` picks up.

Two environment variables exist for that: `ARTICLES_ROOT` (default `content/articles`) and `BUILD_DIRECTORY` (default `build`). `ARTICLES_ROOT` works with `npm run dev` too; to see Drafts with their "Draft" badge locally: `ARTICLES_ROOT=test/fixtures/articles npm run dev`.

## How `/cv` works

The CV PDF is built and published to GitHub Pages by the separate CV repository. `/cv` serves it from this domain without redirecting:

1. The Worker keeps a copy of the PDF in the `CV` KV namespace and serves it straight away.
2. After responding, it asks GitHub Pages whether the PDF changed (`If-None-Match`) and saves the new version if so.
3. If there is no saved copy yet, it fetches from GitHub Pages directly, or responds with 502 if that fails.
4. When GitHub Pages fails, it sends an alert through [Chapar](https://www.npmjs.com/package/@amirstack/chapar), at most once every 10 minutes.

## Configuration

`wrangler.toml` holds the Worker's name, compatibility settings, the `CV` KV namespace, the `CHAPAR_API_URL` variable and the names of two required secrets. Set the secrets once with Wrangler:

```bash
npx wrangler secret put CHAPAR_AUTH_CLIENT_ID
```

```bash
npx wrangler secret put CHAPAR_AUTH_CLIENT_SECRET
```

Binding types in `worker-configuration.d.ts` are generated from `wrangler.toml`: run `npm run typegen` after changing it. Typecheck, and so CI, fails if the file is out of date.

## Deployment

`.github/workflows/ci-cd.yml` runs on every push and pull request:

- **CI**: typecheck, build, `wrangler deploy --dry-run`, tests. The build is uploaded as an artifact.
- **Preview** (pull requests from this repository): uploads the build as a new Worker version without routing traffic to it.
- **Production** (pushes to `main`): deploys exactly the build that passed CI, then smoke-tests the deployment URL.

Both deploy jobs need the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets.
