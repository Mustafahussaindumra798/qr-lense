import { defineConfig } from 'vite';
import path from 'node:path';

export default defineConfig({
  root: path.resolve(__dirname, 'website'),
  publicDir: path.resolve(__dirname, 'public'),
  base: './',
  build: {
    outDir: path.resolve(__dirname, 'dist-website'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'website/index.html'),
        privacy: path.resolve(__dirname, 'website/privacy.html'),
        terms: path.resolve(__dirname, 'website/terms.html'),
        support: path.resolve(__dirname, 'website/support.html'),
        about: path.resolve(__dirname, 'website/about.html'),
      },
    },
  },
});
