import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          environment: 'node',
          setupFiles: ['tests/support/node.ts'],
        },
      },
      {
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          environment: 'jsdom',
          environmentOptions: { jsdom: { url: 'http://localhost:8001/' } },
          setupFiles: ['tests/support/setup.ts'],
          // Tone's own modules import each other without file extensions, which Node cannot load: Vite loads it.
          server: { deps: { inline: ['tone'] } },
        },
      },
    ],
  },
});
