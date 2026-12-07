import { defineConfig } from 'vite';

// base './' = fișierele se încarcă relativ, așa că jocul merge și într-un subfolder (GitHub Pages) și într-un zip pentru portaluri.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 2000 }
});
