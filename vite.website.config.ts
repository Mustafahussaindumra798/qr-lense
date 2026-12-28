import { defineConfig } from 'vite';
import path from 'node:path';

export default defineConfig({
  root: path.resolve(__dirname, 'docs'),
  publicDir: path.resolve(__dirname, 'public'),
  base: './',
  build: {
    outDir: path.resolve(__dirname, 'dist-website'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'docs/index.html'),
        privacy: path.resolve(__dirname, 'docs/privacy.html'),
        terms: path.resolve(__dirname, 'docs/terms.html'),
        support: path.resolve(__dirname, 'docs/support.html'),
        about: path.resolve(__dirname, 'docs/about.html'),
      },
    },
  },
});
