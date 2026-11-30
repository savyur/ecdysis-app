import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base — путь на GitHub Pages: https://savyur.github.io/ecdysis-app/
export default defineConfig({
  base: '/ecdysis-app/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon-32.png', 'apple-touch-icon.png', 'logo.svg'],
      manifest: {
        name: 'Экдизис — лист персонажа',
        short_name: 'Экдизис',
        lang: 'ru',
        display: 'standalone',
        background_color: '#E2D8BF',
        theme_color: '#E2D8BF',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
} as any);
