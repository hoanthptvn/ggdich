import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node', // Cấu hình cho Electron Main Process
    globals: true,
    include: ['tests/**/*.{test,spec}.?(c|m)[jt]s?(x)'],
  },
});
