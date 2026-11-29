import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Every Docker suite here rebuilds the shared image contexts in dist/ (scripts/build.ts)
// and starts memory-hungry containers: run the files one at a time, not in parallel.
export default defineConfig({
  resolve: {
    alias: [
      // The browser probe imports the mock API as the file its image build writes;
      // in tests it is the package itself.
      {
        find: /^\.\/mock-api\.mjs$/,
        replacement: fileURLToPath(
          new URL('../../packages/mock-api/src/index.ts', import.meta.url),
        ),
      },
    ],
  },
  test: {
    fileParallelism: false,
  },
});
