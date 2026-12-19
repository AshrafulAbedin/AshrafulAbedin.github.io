import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { blogApi } from './blog-api.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), blogApi()],
  server: {
    // uploads land in public/blog; don't reload the editor when they do
    watch: { ignored: ['**/public/blog/**'] },
  },
})
