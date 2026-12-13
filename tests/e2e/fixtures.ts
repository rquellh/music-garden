import { test as base, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

interface SiteFixtures {
  /** Patterns for the errors a test causes on purpose. A spec that blocks something sets this with test.use(). */
  allowedErrors: Array<RegExp>;
  /** A page that shows but logs an error is still broken, so the page every test gets is watched. */
  sitePage: Page;
}

export const test = base.extend<SiteFixtures>({
  allowedErrors: [[], { option: true }],

  sitePage: async ({ page, allowedErrors }, provide) => {
    const problems: Array<string> = [];
    page.on('console', (message) => {
      if (message.type() === 'error') {
        problems.push(`console error: ${message.text()} (${message.location().url})`);
      }
    });
    page.on('pageerror', (error) => {
      problems.push(`uncaught error: ${error.message}`);
    });

    await provide(page);

    const unexpected = problems.filter(
      (problem) => !allowedErrors.some((allowed) => allowed.test(problem)),
    );
    expect(unexpected, 'The page logged errors').toEqual([]);
  },
});

export { expect };
