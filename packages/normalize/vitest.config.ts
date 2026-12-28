import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The export-getter tracker behind this warning halves the speeds it reports
    benchmark: { suppressExportGetterWarnings: true },
    include: ['src/**/*.test.ts'],
    coverage: {
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/*.bench.ts'],
      thresholds: { lines: 100, functions: 100, statements: 100 },
    },
  },
});
