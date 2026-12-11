import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './', // đường dẫn tương đối: chạy được trên GitHub Pages dù repo tên gì
  test: { environment: 'jsdom' },
});
