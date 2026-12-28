import { defineConfig } from 'vitest/config';

export default defineConfig({
  cacheDir: './node_modules/.vite',
  oxc: {
    target: 'esnext',
  },
  resolve: {
    conditions: ['source'],
  },
  ssr: {
    resolve: { conditions: ['source'] },
  },
  test: {
    // The export-getter tracker behind this warning halves the speeds it reports
    benchmark: { suppressExportGetterWarnings: true },
    include: ['src/**/*.test.ts'],
    setupFiles: ['./vitest.setup.ts'],
    maxWorkers: 1,
    isolate: false,
    testTimeout: 10000,
    hookTimeout: 30000,
    sequence: { groupOrder: 3 },
    coverage: {
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/*.bench.ts'],
      thresholds: { lines: 100, functions: 100, statements: 100 },
    },
  },
});
