import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const MAP_FILE = 'map.json';
const SAVE_API = '/__save-map';

/**
 * Dev-only endpoint so the browser can write the map into public/map.json.
 */
function mapSavePlugin(): Plugin {
  return {
    name: 'survival-map-save',
    configureServer(server) {
      server.middlewares.use(SAVE_API, (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }

        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => {
          chunks.push(chunk);
        });
        req.on('end', () => {
          try {
            const raw = Buffer.concat(chunks).toString('utf8');
            const parsed = JSON.parse(raw) as unknown;
            if (
              !parsed ||
              typeof parsed !== 'object' ||
              (parsed as { version?: unknown }).version !== 1 ||
              !Array.isArray((parsed as { entities?: unknown }).entities)
            ) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: false, error: 'Invalid map payload' }));
              return;
            }

            const outPath = path.resolve(server.config.root, 'public', MAP_FILE);
            fs.mkdirSync(path.dirname(outPath), { recursive: true });
            fs.writeFileSync(outPath, `${JSON.stringify(parsed, null, 2)}\n`, 'utf8');
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, path: `public/${MAP_FILE}` }));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: false,
                error: err instanceof Error ? err.message : 'Save failed',
              }),
            );
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [mapSavePlugin()],
  server: {
    port: 5173,
    open: true,
  },
});
