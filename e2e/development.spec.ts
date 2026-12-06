import { expect, test } from '@playwright/test'

// The development server runs on the fixture Articles, which include a Draft.

test('the Blog marks Drafts with a badge', async ({ page }) => {
  await page.goto('/blog')
  const draft = page.locator('article').filter({ hasText: 'A Draft' })
  const published = page
    .locator('article')
    .filter({ hasText: 'A Published Article' })

  await expect(draft.getByText('Draft', { exact: true })).toBeVisible()
  await expect(published.getByText('Draft', { exact: true })).toHaveCount(0)
})

test('a Draft is readable, with a badge on its page', async ({ page }) => {
  await page.goto('/blog/a-draft')
  await expect(
    page.getByRole('heading').getByText('Draft', { exact: true }),
  ).toBeVisible()
})
