import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the built site works from any static host path (e.g. GitHub Pages project sites).
// lighthouse.html is a second, tiny page: it sends the plain address /lighthouse to the app's #/lighthouse.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { rolldownOptions: { input: ['index.html', 'lighthouse.html'] } },
});
