import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import { AppContainer } from './src/server/container.ts';
import { createApp } from './src/server/app.ts';
import { logger } from './src/server/logger.ts';

const _filename = typeof __filename !== 'undefined' ? __filename : fileURLToPath(import.meta.url);
const _dirname = typeof __dirname !== 'undefined' ? __dirname : path.dirname(_filename);

export async function startServer() {
  const PORT = Number(process.env.PORT) || 3001;

  // 1. Initialize Dependency Injection Container & SQLite DB
  const container = new AppContainer();
  await container.init();
  logger.info('SQLite database initialized & verified.');

  // 2. Build Express Application
  const app = createApp(container);

  // Explicitly serve sql-wasm.wasm with correct binary MIME type
  app.get('/sql-wasm.wasm', (_req, res) => {
    const wasmPaths = [
      path.resolve(_dirname, 'public', 'sql-wasm.wasm'),
      path.resolve(_dirname, 'dist', 'sql-wasm.wasm'),
      path.resolve(_dirname, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    ];
    for (const p of wasmPaths) {
      if (fs.existsSync(p)) {
        res.type('application/wasm');
        return res.sendFile(p);
      }
    }
    res.status(404).send('sql-wasm.wasm not found');
  });

  // 3. Mount Static Assets / Vite Middleware
  const distPath = path.resolve(_dirname, 'dist');
  const hasDist = fs.existsSync(path.resolve(distPath, 'index.html'));
  const isViteDev = process.env.VITE_DEV === 'true' || (process.env.NODE_ENV === 'development' && !hasDist);

  if (isViteDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        let template = fs.readFileSync(path.resolve(_dirname, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  // 4. Start HTTP Server
  const server = app.listen(PORT, '0.0.0.0', () => {
    logger.info(`Dairy Farm ERP Desktop backend running at http://localhost:${PORT}`);
  });

  // 5. Graceful shutdown handler for Windows / Desktop
  const shutdown = () => {
    logger.info('Stopping Dairy Farm ERP server...');
    container.db.save();
    server.close(() => {
      logger.info('Server stopped cleanly.');
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return server;
}

// Direct execution entry (when launched as script)
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === _filename;
if (isDirectRun || !process.argv[1]) {
  startServer().catch((err) => {
    logger.error('Fatal error starting Dairy Farm ERP server:', err);
    process.exit(1);
  });
}
