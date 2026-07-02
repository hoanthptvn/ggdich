import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node', // Cấu hình mặc định cho Main Process
    environmentMatchGlobs: [
      ['tests/ui/**', 'jsdom'],
    ],
    setupFiles: ['./tests/ui/setup.ts'],
    globals: true,
    include: ['tests/**/*.{test,spec}.?(c|m)[jt]s?(x)'],
  },
});
