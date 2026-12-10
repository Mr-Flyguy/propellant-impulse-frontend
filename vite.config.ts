import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import mkcert from 'vite-plugin-mkcert';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command, mode }) => {
  const desktop = mode === 'desktop';
  const apiTarget = process.env.PROPELLANT_API_TARGET || 'http://127.0.0.1:3002';
  const base = desktop ? '/' : process.env.PROPELLANT_BASE || '/';
  const rootDir = import.meta.dirname ?? path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  const certDir = process.env.PROPELLANT_CERT_DIR || rootDir;
  const certKeyPath = path.resolve(certDir, 'cert.key');
  const certCrtPath = path.resolve(certDir, 'cert.crt');
  const hasLocalCerts = fs.existsSync(certKeyPath) && fs.existsSync(certCrtPath);

  const httpsConfig =
    !desktop && command === 'serve' && hasLocalCerts
      ? {
          key: fs.readFileSync(certKeyPath),
          cert: fs.readFileSync(certCrtPath),
        }
      : undefined;

  return {
    base,
    publicDir: desktop ? 'desktop-public' : 'public',
    build: desktop ? { outDir: 'dist-desktop', target: 'esnext' } : {},
    worker: { format: 'es' },
    plugins: [
      react(),
      ...(command !== 'serve' || desktop || hasLocalCerts || process.env.PROPELLANT_MKCERT !== '1'
        ? []
        : [
            mkcert({
              hosts: ['localhost', '127.0.0.1', '192.168.1.7', '192.168.1.8'],
            }),
          ]),
      VitePWA({
        disable: desktop,
        registerType: 'autoUpdate',
        devOptions: {
          enabled: true,
        },
        includeAssets: [
          'favicon.svg',
          'logo192.png',
          'logo512.png',
          'img/default_propellant.jpg',
          'video/default_exhaust.mp4',
        ],
        workbox: {
          navigateFallbackDenylist: [/^\/api(?:\/|$)/, /^\/propellants(?:\/|$)/],
          globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,mp4,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        },
        manifest: {
          name: 'Расчет удельного импульса ЯРД',
          short_name: 'ЯРД Импульс',
          description: 'Моделирование и расчёт удельного импульса ядерных ракетных двигателей',
          lang: 'ru',
          start_url: base,
          scope: base,
          display: 'standalone',
          background_color: '#070913',
          theme_color: '#c93146',
          orientation: 'portrait-primary',
          icons: [
            {
              src: `${base}logo192.png`,
              type: 'image/png',
              sizes: '192x192',
            },
            {
              src: `${base}logo512.png`,
              type: 'image/png',
              sizes: '512x512',
            },
          ],
        },
      }),
    ],
    server: {
      host: true,
      port: 5174,
      strictPort: true,
      https: httpsConfig,
      proxy: {
        '/catalog-images': {
          target: apiTarget,
        },
        '/api': {
          target: apiTarget,
          xfwd: true,
          changeOrigin: true,
          secure: false,
          timeout: 5000,
          proxyTimeout: 5000,
          configure: (proxy) => {
            proxy.on('error', (_err, _req, res) => {
              const httpRes = res as any;
              if (httpRes && !httpRes.headersSent && typeof httpRes.writeHead === 'function') {
                httpRes.writeHead(503, { 'Content-Type': 'application/json' });
                httpRes.end(JSON.stringify({ message: 'Backend service offline' }));
              }
            });
          },
        },
        '/propellants': {
          target: process.env.PROPELLANT_MINIO_TARGET || 'http://127.0.0.1:9002',
          changeOrigin: true,
          secure: false,
          timeout: 5000,
          proxyTimeout: 5000,
          configure: (proxy) => {
            proxy.on('error', (_err, _req, res) => {
              const httpRes = res as any;
              if (httpRes && !httpRes.headersSent && typeof httpRes.writeHead === 'function') {
                httpRes.writeHead(503, { 'Content-Type': 'application/json' });
                httpRes.end(JSON.stringify({ message: 'MinIO storage offline' }));
              }
            });
          },
        },
      },
    },
  };
});
