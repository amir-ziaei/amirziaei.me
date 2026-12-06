import {
  type RouteConfig,
  index,
  prefix,
  route,
} from '@react-router/dev/routes'

export default [
  index('routes/home.tsx'),
  route('cv', 'routes/cv.ts'),
  route('sitemap.xml', 'routes/sitemap.ts'),
  ...prefix('blog', [
    index('routes/blog.tsx'),
    route('rss.xml', 'routes/rss.ts'),
    route(':slug', 'routes/article.tsx'),
  ]),
] satisfies RouteConfig
