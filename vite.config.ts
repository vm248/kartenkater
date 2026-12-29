import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/** Short commit hash: from Cloudflare Pages, otherwise from git. */
function appVersion(): string {
  try {
    return (process.env.CF_PAGES_COMMIT_SHA || execSync('git rev-parse HEAD').toString()).trim().slice(0, 7);
  } catch {
    return 'lokal';
  }
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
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
        // Players never need the dashboard; it is loaded from the network when opened
        globIgnores: ['**/DevDashboard-*.js'],
      },
      manifest: {
        name: 'Kartenkater',
        short_name: 'Kartenkater',
        description: 'Multiplayer Trinkkartenspiele',
        lang: 'de',
        theme_color: '#111111',
        background_color: '#111111',
        display: 'standalone',
        orientation: 'any',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
});
