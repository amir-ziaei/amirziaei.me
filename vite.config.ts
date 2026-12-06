import { cloudflare } from '@cloudflare/vite-plugin'
import mdx from '@mdx-js/rollup'
import { reactRouter } from '@react-router/dev/vite'
import tailwindcss from '@tailwindcss/vite'
import remarkFrontmatter from 'remark-frontmatter'
import { defineConfig } from 'vite'
import { articles } from './vite/articles.ts'

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    tailwindcss(),
    // ARTICLES_ROOT builds the site from other content, e.g. test fixtures.
    articles({ root: process.env.ARTICLES_ROOT }),
    {
      enforce: 'pre',
      ...mdx({
        remarkPlugins: [remarkFrontmatter],
      }),
    },
    reactRouter(),
  ],
})
