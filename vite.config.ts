import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Served from the root of naseebodds.com (a GitHub Pages custom domain), so no base path.
// Two pages: the marriage calculator, and "How rare am I" at /how-rare-am-i/. Paths are
// relative to the project root, which keeps this file free of Node types.
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        rare: 'how-rare-am-i/index.html',
      },
    },
  },
  test: {
    // Vitest blanks out CSS by default, which also empties `?raw` on a stylesheet. The style
    // tests read src/styles.css as text, so let it through.
    css: true,
  },
})
