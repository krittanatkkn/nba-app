import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';

import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://evezlunsgsw.com',
  vite: { plugins: [tailwindcss()] },
  integrations: [sitemap()],
  // ...keep adapter and vite lines as they are
});