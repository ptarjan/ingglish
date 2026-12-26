import { randomUUID } from 'node:crypto';

import react from '@vitejs/plugin-react-swc';
import { defineConfig, type Plugin } from 'vite';

import { afterBuild } from './scripts/after-build.ts';
import markdown from './vite-plugin-md.ts';

const BUILD_ID = randomUUID();
const define = { __BUILD_ID__: JSON.stringify(BUILD_ID) };

/** Drops the sourcemaps of the data and vendor chunks: they are huge and nobody debugs them. */
function dropBulkySourcemaps(): Plugin {
  const bulky = ['cmudict', 'word-frequencies', 'vendor'];
  return {
    name: 'drop-bulky-sourcemaps',
    generateBundle(_, bundle) {
      for (const [name, asset] of Object.entries(bundle)) {
        if (!bulky.some((chunk) => name.includes(chunk))) continue;
        if (name.endsWith('.map')) {
          delete bundle[name];
        } else if (asset.type === 'chunk') {
          asset.code = asset.code.replace(/\n\/\/# sourceMappingURL=.*$/, '');
          asset.map = null;
        }
      }
    },
  };
}

export default defineConfig({
  resolve: { conditions: ['source'] },
  ssr: { resolve: { conditions: ['source'] } },
  test: {
    exclude: ['e2e/**', 'node_modules/**'],
  },
  define,
  // Use BASE_URL env var for GitHub Pages, otherwise default to '/'
  base: process.env.BASE_URL ?? '/',
  plugins: [
    // Converts .md imports to HTML at build time, so no markdown renderer ships
    markdown(),
    react(),
    dropBulkySourcemaps(),
    {
      name: 'after-build',
      apply: 'build',
      closeBundle: () => afterBuild(import.meta.dirname, BUILD_ID, define),
    },
  ],
  build: {
    // Enable sourcemaps in CI for debugging, skip locally for speed
    sourcemap: !!process.env.CI,
    // Skip gzip size reporting in CI (saves ~2s)
    reportCompressedSize: !process.env.CI,
    // Dictionary chunk is ~6.6MB, suppress warning for it
    chunkSizeWarningLimit: 7000,
    rolldownOptions: {
      // node:fs and node:url are dynamically imported in @ingglish/dictionary's
      // load-json.ts with a runtime guard; suppress Vite's externalization warning
      onwarn(warning, warn) {
        if (warning.message?.includes('has been externalized for browser compatibility')) return;
        warn(warning);
      },
      output: {
        // A module goes to the first group it matches, so the order matters:
        // 'reverse-cmudict' also contains 'cmudict'.
        codeSplitting: {
          groups: [
            // Data files: large, and they rarely change
            { name: 'reverse-cmudict', test: /reverse-cmudict/ },
            { name: 'cmudict', test: /cmudict/ },
            { name: 'word-frequencies', test: /word-frequencies/ },
            { name: 'ingglish', test: /packages\/(?:core|dom|normalize|phonemes|fallback)/ },
            { name: 'vendor', test: /node_modules\/(?:react-dom|react\/|react-router)/ },
          ],
        },
      },
    },
  },
  server: { port: 3000 },
  preview: { port: 3000 },
});
