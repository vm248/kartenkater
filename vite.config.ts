import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        // Rarely changing libraries stay cached when only app code is updated.
        // firebase/auth is left out so it is still only loaded by the dashboard.
        codeSplitting: {
          groups: [
            { name: 'firestore', test: /node_modules[\\/]@firebase[\\/](firestore|app|util|component|logger|webchannel-wrapper)[\\/]/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Registration happens in src/registerSW.ts (with periodic update checks)
      injectRegister: false,
      workbox: {
        // Needed because injectRegister is false: otherwise an update waits until every window is closed.
        // The page itself only reloads in the main menu (see registerSW.ts / App.tsx).
        skipWaiting: true,
        clientsClaim: true,
        importScripts: ['notification-click.js'],
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
      },
      manifest: {
        name: 'Kartenkater',
        short_name: 'Kartenkater',
        description: 'Multiplayer Trinkkartenspiele',
        lang: 'de',
        theme_color: '#111111',
        background_color: '#111111',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
});
