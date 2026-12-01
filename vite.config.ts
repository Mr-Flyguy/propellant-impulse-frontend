import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import mkcert from 'vite-plugin-mkcert';
import { VitePWA } from 'vite-plugin-pwa';

// Конфигурация Vite: GitHub Pages (base), PWA (manifest + SW), HTTPS proxy (mkcert)
export default defineConfig(({ command }) => {
  const base = command === 'build' ? '/propellant-impulse-frontend/' : '/';
  const rootDir = import.meta.dirname ?? path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  const certKeyPath = path.resolve(rootDir, 'cert.key');
  const certCrtPath = path.resolve(rootDir, 'cert.crt');
  const hasLocalCerts = fs.existsSync(certKeyPath) && fs.existsSync(certCrtPath);

  const httpsConfig =
    command === 'serve' && hasLocalCerts
      ? {
          key: fs.readFileSync(certKeyPath),
          cert: fs.readFileSync(certCrtPath),
        }
      : undefined;

  return {
    base,
    plugins: [
      react(),
      // Используем уже сгенерированные через mkcert локальные сертификаты, чтобы избежать повторного скачивания бинарника
      ...(hasLocalCerts
        ? []
        : [
            mkcert({
              hosts: ['localhost', '127.0.0.1', '192.168.1.7', '192.168.1.8'],
            }),
          ]),
      VitePWA({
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
      port: 5173,
      https: httpsConfig,
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
          secure: false,
          timeout: 2000,
          proxyTimeout: 2000,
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
          target: 'http://localhost:9000',
          changeOrigin: true,
          secure: false,
          timeout: 2000,
          proxyTimeout: 2000,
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
