import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://vein.stormix.dev',
  trailingSlash: 'always',
  integrations: [react()],
  // The highlighter writes inline styles, which the Content-Security-Policy blocks.
  markdown: { syntaxHighlight: false },
  security: {
    csp: {
      directives: ["default-src 'none'", "img-src 'self'", "media-src 'self'", "font-src 'self'", "base-uri 'none'", "form-action 'none'", "connect-src 'self'"],
    },
  },
  build: { inlineStylesheets: 'never' },
  // Tailwind is for the docs, whose layout is Fumadocs. The other pages don't load it.
  vite: { plugins: [tailwindcss()], build: { assetsInlineLimit: 0 } },
});
