import { defineConfig } from 'vite';

// Absolute site URL for Open Graph / Twitter / JSON-LD image links.
// Set SITE_URL (e.g. https://chosen-youth.vercel.app) when building; on Vercel the
// production domain is picked up automatically. Falls back to relative URLs.
function siteUrl() {
  const raw = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
  return raw.replace(/\/+$/, '');
}

export default defineConfig({
  plugins: [
    {
      name: 'site-url',
      transformIndexHtml(html) {
        return html.replaceAll('__SITE_URL__', siteUrl());
      }
    }
  ],
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 700
  }
});
