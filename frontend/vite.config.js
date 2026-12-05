import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

const BACKEND = path.resolve(__dirname, '../backend');
const LEGACY_UPLOADS = path.resolve(__dirname, '../upload');

/**
 * Dev-only helper so `npm run dev` works without PHP installed:
 *  - serves /api/content.php from backend/data/content.json
 *  - accepts /api/contact.php posts (logs them)
 *  - serves /uploads/* from the original ../upload folder
 * If you have PHP locally, set PHP_URL=http://localhost:8000 to proxy /api to it instead.
 */
function devBackend() {
  return {
    name: 'tmsg-dev-backend',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url.split('?')[0];
        if (url.startsWith('/uploads/')) {
          const file = path.join(LEGACY_UPLOADS, decodeURIComponent(url.slice('/uploads/'.length)));
          if (file.startsWith(LEGACY_UPLOADS) && fs.existsSync(file)) {
            return fs.createReadStream(file).pipe(res);
          }
        }
        if (process.env.PHP_URL) return next();
        if (url === '/api/content.php') {
          res.setHeader('Content-Type', 'application/json');
          return res.end(fs.readFileSync(fs.existsSync(path.join(BACKEND, 'data/content.json')) ? path.join(BACKEND, 'data/content.json') : path.join(BACKEND, 'data/content.default.json')));
        }
        if (url === '/api/contact.php') {
          let body = '';
          req.on('data', (c) => (body += c));
          req.on('end', () => {
            console.log('[dev] inquiry', body);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, id: 'dev' }));
          });
          return;
        }
        if (url === '/api/admin.php') {
          res.setHeader('Content-Type', 'application/json');
          res.statusCode = 503;
          return res.end(JSON.stringify({ ok: false, error: 'Admin needs PHP. Run with PHP_URL set, or test on the server.' }));
        }
        next();
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), devBackend()],
  // Build version shown in the admin sidebar (UTC timestamp), so a deploy can be confirmed.
  define: { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC') },
  server: {
    proxy: process.env.PHP_URL ? { '/api': process.env.PHP_URL } : undefined,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
  },
});
