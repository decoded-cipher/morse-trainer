import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the same build works at a domain root and under a sub-path.
  base: './',
});
