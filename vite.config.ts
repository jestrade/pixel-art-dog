import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // Three pages: the home page, the 2D pixel-art game and the 3D version. The games share src/game, and all
  // three share the navigation in src/shell.
  build: {
    rollupOptions: { input: { home: 'index.html', twoD: 'index-2d.html', threeD: 'index-3d.html' } },
  },
  test: { environment: 'node' },
})
