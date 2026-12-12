import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Відносні шляхи: сайт працює з будь-якої адреси (github.io/назва-репозиторію/ тощо)
  base: './',
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'NEXOS — особистий планер',
        short_name: 'NEXOS',
        description: 'Особистий планер: задачі, звички, фінанси та цілі',
        lang: 'uk',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0f172a',
        theme_color: '#0f172a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Нове завдання', short_name: 'Завдання', url: './#/planner', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'Фінанси', short_name: 'Фінанси', url: './#/finance', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'Стратегічні цілі', short_name: 'Цілі', url: './#/strategy', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        navigateFallback: 'index.html',
        // Сторінки входу Firebase та серверні API-маршрути не можна підміняти службовим скриптом
        navigateFallbackDenylist: [/^\/__\//, /^\/api\//],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router'],
          'firebase-vendor': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          'charts-vendor': ['recharts'],
        },
      },
    },
  },
  assetsInclude: ['**/*.svg', '**/*.csv'],
})
