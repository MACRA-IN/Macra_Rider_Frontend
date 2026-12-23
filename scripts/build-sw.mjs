import { generateSW } from 'workbox-build';
import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
if (!fs.existsSync(distDir)) {
  console.error('dist/ directory not found. Run expo export first.');
  process.exit(1);
}

const hasFcm = fs.existsSync(path.join(distDir, 'firebase-messaging-sw.js'));
const importScripts = ['/sw-extra.js'];
if (hasFcm) {
  importScripts.push('/firebase-messaging-sw.js');
}

const result = await generateSW({
  swDest: path.join(distDir, 'sw.js'),
  globDirectory: distDir,
  globPatterns: ['**/*.{html,js,css,png,jpg,jpeg,svg,ico,woff,woff2,json}'],
  globIgnores: ['sw.js', 'sw-extra.js', 'workbox-*.js', 'firebase-messaging-sw.js', 'metadata.json'],
  maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
  skipWaiting: false,
  clientsClaim: true,
  cleanupOutdatedCaches: true,
  navigateFallback: '/index.html',
  navigateFallbackDenylist: [
    /^\/api\//,
    /^\/socket\.io/,
    /^\/kitchen\//,
    /^\/auth\//,
    /^\/manifest\.json$/,
    /^\/sw\.js$/,
    /^\/sw-extra\.js$/,
    /^\/firebase-messaging-sw\.js$/,
  ],
  importScripts,
  runtimeCaching: [
    {
      // Never cache API, auth, Socket.IO, order, delivery, tracking or payment requests
      urlPattern: ({ url }) =>
        url.pathname.startsWith('/api/') ||
        url.pathname.startsWith('/socket.io') ||
        url.pathname.startsWith('/kitchen/') ||
        url.pathname.startsWith('/auth/') ||
        url.pathname.includes('/orders') ||
        url.pathname.includes('/deliveries') ||
        url.pathname.includes('/payments') ||
        url.pathname.includes('/tracking') ||
        url.hostname.endsWith('.sslip.io'),
      handler: 'NetworkOnly',
    },
  ],
});

console.log(`Generated sw.js precaching ${result.count} files (${(result.size / 1024).toFixed(1)} KB).`);
