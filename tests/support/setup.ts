// Runs before every integration test file: the matchers and jsdom's gaps, and leaving the page, forgetting the
// visit, after each test.
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { fillGaps } from './browser.ts';
import { leavePage } from './mount.ts';

fillGaps();

afterEach(() => {
  leavePage();
  localStorage.clear();
});
