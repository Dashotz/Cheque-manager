/**
 * Standalone LAN Sync Server Entry Point
 * Delegates directly to electron/lanServer.cjs so standalone mode and Electron
 * share a single hardened, validated server implementation with zero duplication.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { startLanServer } = require('../electron/lanServer.cjs');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_DIR = path.join(ROOT_DIR, 'data');

const PORT = Number(process.env.PORT) || 3456;
const HOST = process.env.HOST || '0.0.0.0';

startLanServer({
  distDir: DIST_DIR,
  dataDir: DATA_DIR,
  port: PORT,
  bindHost: HOST,
  enableDiscoveryResponder: true
}).then(({ alreadyRunning, port }) => {
  if (alreadyRunning) {
    console.log(`Cheque Manager LAN server already running on port ${port}`);
  } else {
    console.log(`Cheque Manager LAN server listening on http://localhost:${port}`);
  }
});
