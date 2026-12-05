import { defineConfig } from 'vite';

// Phase B2 UI bundle: Preact panels behind the AuraUI seam, built as one
// IIFE attaching window.AuraUIPreact (classic script, no import maps needed).
// The built bundle IS committed (tools/ui/dist/ui-bundle.js) so the C++
// server route works without npm; CI keeps the committed bundle honest with
// `git diff --exit-code tools/ui/dist` after a fresh build.
export default defineConfig({
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  build: {
    lib: {
      entry: 'tools/ui/src/main.ts',
      name: 'AuraUIPreact',
      fileName: () => 'ui-bundle.js',
      formats: ['iife']
    },
    outDir: 'tools/ui/dist',
    emptyOutDir: true,
    target: 'es2019',
    minify: true,
    sourcemap: false
  }
});
