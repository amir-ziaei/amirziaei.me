import type { Page } from '@playwright/test'

// Collects errors and warnings the page logs, which is where React reports
// hydration mismatches.
export function collectProblems(page: Page) {
  const problems: Array<string> = []
  page.on('pageerror', error => problems.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error' || message.type() === 'warning') {
      problems.push(message.text())
    }
  })
  return problems
}
