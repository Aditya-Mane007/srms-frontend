import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Service worker: keeps the app shell (HTML, JS, CSS, icons) so the app opens offline and shows its own
    // offline screen. Only build files are precached; /api is never cached, so no data is stored on the device.
    VitePWA({
      registerType: 'autoUpdate', // a new deploy installs in the background and takes over on the next open
      manifest: {
        name: 'SRMS',
        short_name: 'SRMS',
        description: 'Statutory registers, generated every month.',
        theme_color: '#2f3fae',
        icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        navigateFallback: '/index.html', // any page address opens the cached app
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  server: {
    // Dev only: the API is served under /api on the app's own origin, so the
    // refresh cookie (path /auth on the API) becomes /api/auth here.
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        rewrite: (p) => p.replace(/^\/api/, ''),
        cookiePathRewrite: { '/auth': '/api/auth' },
      },
    },
  },
})
