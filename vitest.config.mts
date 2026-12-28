import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts: tests need no PWA build, and must never reach the real database.
export default defineConfig({
  resolve: {
    alias: [
      { find: 'firebase/firestore', replacement: fileURLToPath(new URL('./tests/fakeFirestore.ts', import.meta.url)) },
      { find: 'firebase/app', replacement: fileURLToPath(new URL('./tests/fakeFirestore.ts', import.meta.url)) },
    ],
  },
  test: { include: ['tests/**/*.test.{ts,tsx}'], testTimeout: 30000 },
});
