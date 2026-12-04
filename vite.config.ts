import { cloudflare } from '@cloudflare/vite-plugin'
import { reactRouter } from '@react-router/dev/vite'
import autoprefixer from 'autoprefixer'
import cssnano from 'cssnano'
import tailwindcss from 'tailwindcss'
import { defineConfig } from 'vite'

export default defineConfig({
  css: {
    postcss: {
      plugins: [
        tailwindcss,
        autoprefixer,
        ...(process.env.NODE_ENV === 'production' ? [cssnano] : []),
      ],
    },
  },
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [cloudflare({ viteEnvironment: { name: 'ssr' } }), reactRouter()],
})
