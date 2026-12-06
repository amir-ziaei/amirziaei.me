import { expect, test } from '@playwright/test'
import { collectProblems } from './console'

test('an Article hydrates without changing what the server rendered', async ({
  page,
}) => {
  const problems = collectProblems(page)
  // Snapshot the Article as the server sent it, before any script runs.
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const article = document.querySelector('article')
      Object.assign(window, { serverArticle: article?.innerHTML })
    })
  })

  await page.goto('/blog/hello-world')
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(document.querySelector('article') ?? {}).some(key =>
          key.startsWith('__react'),
        ),
      ),
    )
    .toBe(true)

  const [server, hydrated] = await page.evaluate(() => [
    (window as unknown as { serverArticle?: string }).serverArticle,
    document.querySelector('article')?.innerHTML,
  ])
  expect(server).toContain('first Article')
  expect(hydrated).toBe(server)
  expect(problems).toEqual([])
})

test('navigating from the Blog loads the Article in the browser', async ({
  page,
}) => {
  const problems = collectProblems(page)
  await page.goto('/blog')
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => Object.assign(window, { sameDocument: true }))

  await page.getByRole('link', { name: 'Hello world!' }).click()

  await expect(page).toHaveURL('/blog/hello-world')
  await expect(page.getByText('This is my first Article')).toBeVisible()
  await expect(page).toHaveTitle('Hello world!')
  // A client-side navigation, not a full page load.
  expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true)
  expect(problems).toEqual([])
})
