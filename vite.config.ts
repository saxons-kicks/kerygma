import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon-192.svg', 'icon-512.svg', 'bible/blivre.json'],
      manifest: {
        name: 'Kerygma — Sermões, Slides & Púlpito',
        short_name: 'Kerygma',
        description:
          'Prepare sermões em blocos, gere slides à prova de falhas, controle onde já pregou e leve o Modo Púlpito offline para qualquer igreja.',
        theme_color: '#1e293b',
        background_color: '#f8f7f4',
        display: 'standalone',
        orientation: 'any',
        lang: 'pt-BR',
        start_url: '/',
        icons: [
          {
            src: 'icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
          {
            src: 'icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
      },
    }),
  ],
});
