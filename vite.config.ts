import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// 公開はまだしない（本人指示 2026-12-10）。base は相対にして、どこに置いても開けるようにする。
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'favicon-32.png'],
      manifest: {
        name: '接客ナビ（非公式）',
        short_name: '接客ナビ',
        description: '店頭スタッフ向けの非公式な接客おすすめツール。Anker Japan 公式のサービスではありません。',
        lang: 'ja',
        display: 'standalone',
        background_color: '#FFFFFF',
        theme_color: '#FFFFFF',
        start_url: './',
        scope: './',
        id: './?app=recommend',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,json,png,webp}', '**/figtree-latin-*.woff2'],
        globIgnores: ['**/noto-sans-jp-*', '**/splash/**'],
        runtimeCaching: [
          { urlPattern: ({ url }) => /\.woff2$/.test(url.pathname), handler: 'CacheFirst', options: { cacheName: 'fonts', expiration: { maxEntries: 200 } } },
        ],
      },
    }),
  ],
  build: { target: 'es2022' },
});
