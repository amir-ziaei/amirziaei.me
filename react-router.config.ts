import type { Config } from '@react-router/dev/config'

export default {
  ssr: true,
  // Lets tests build fixture content without replacing the real build.
  buildDirectory: process.env.BUILD_DIRECTORY ?? 'build',
} satisfies Config
