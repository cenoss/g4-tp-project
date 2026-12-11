import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base './' so the built site works from any static host path (e.g. GitHub Pages project sites).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  // Review mode (dev only): the page reaches the local review server through this proxy. The built site never calls it.
  server: { proxy: { '/review-api': { target: `http://127.0.0.1:${process.env.REVIEW_PORT ?? 39217}`, rewrite: (p) => p.replace(/^\/review-api/, '/api') } } },
});
