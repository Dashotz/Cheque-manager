/**
 * Embedded Localhost / LAN Sync Server for Electron Desktop App
 * Starts automatically when Cheque Manager .exe launches so other PCs on the same
 * Wi-Fi/LAN can open http://<HOST-IP>:3000 and share the exact same Cheque Register.
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { discoverLanHost, startDiscoveryResponder, isPrivateLanIp } = require('./lanDiscovery.cjs');
const {
  VALID_STATUSES,
  clampString,
  sanitizeNewCheque,
  sanitizeChequeUpdate,
  sanitizeBankAccount,
  safeDecodeParam
} = require('./lanValidation.cjs');

const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB limit

const DEFAULT_ACCOUNT = {
  id: 'acc_primary',
  bankName: '[ BANK NAME ]',
  accountName: '[ ACCOUNT HOLDER NAME ]',
  accountNumber: '[ 000000000000 ]',
  branch: '[ BRANCH / ADDRESS ]',
  brstn: '[ ---------- ]',
  isDefault: true
};

const DEFAULT_DB = {
  cheques: [],
  payees: [],
  issuers: [],
  bankAccounts: [DEFAULT_ACCOUNT],
  auditLogs: [],
  updatedAt: new Date().toISOString()
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

function getLanIpAddresses() {
  const interfaces = os.networkInterfaces();
  const realIps = [];
  const virtualIps = [];
  const virtualPattern = /vethernet|wsl|hyper-v|virtual|vmware|vbox|docker|loopback|tailscale|zerotier/i;

  for (const name of Object.keys(interfaces)) {
    const isVirtual = virtualPattern.test(name);
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        if (isVirtual) virtualIps.push(iface.address);
        else realIps.push(iface.address);
      }
    }
  }
  return [...realIps, ...virtualIps];
}

function getAllowedOrigin(req) {
  const origin = req && req.headers ? req.headers.origin : '';
  if (!origin) return null;
  try {
    const u = new URL(origin);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const h = u.hostname;
    if (h === 'localhost' || h === '127.0.0.1' || isPrivateLanIp(h)) {
      return origin;
    }
  } catch {
    return null;
  }
  return null;
}

function buildCorsHeaders(req) {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Vary': 'Origin'
  };
  const allowed = getAllowedOrigin(req);
  if (allowed) {
    headers['Access-Control-Allow-Origin'] = allowed;
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
  }
  return headers;
}

function sendJson(req, res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...buildCorsHeaders(req)
  });
  res.end(body);
}

class HttpPayloadError extends Error {
  constructor(statusCode, publicMessage) {
    super(publicMessage);
    this.statusCode = statusCode;
    this.publicMessage = publicMessage;
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let byteLength = 0;
    const chunks = [];
    let aborted = false;

    req.on('data', chunk => {
      if (aborted) return;
      byteLength += chunk.length;
      if (byteLength > MAX_BODY_BYTES) {
        aborted = true;
        req.destroy();
        reject(new HttpPayloadError(413, 'Request payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      const raw = Buffer.concat(chunks).toString('utf-8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new HttpPayloadError(400, 'Invalid JSON body'));
      }
    });
    req.on('error', () => {
      if (!aborted) reject(new HttpPayloadError(400, 'Request stream error'));
    });
  });
}

function startLanServer({ distDir, dataDir, port = 3456, bindHost = '0.0.0.0', enableDiscoveryResponder = true }) {
  const dbFile = path.join(dataDir, 'cheque-db.json');
  const sseClients = new Set();

  function ensureDataDir() {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }

  function saveDb(dbObj) {
    ensureDataDir();
    dbObj.updatedAt = new Date().toISOString();
    const randomSuffix = crypto.randomBytes(6).toString('hex');
    const tmpFile = path.join(dataDir, `cheque-db.${process.pid}.${randomSuffix}.tmp`);
    try {
      fs.writeFileSync(tmpFile, JSON.stringify(dbObj, null, 2), 'utf-8');
      fs.renameSync(tmpFile, dbFile);
    } catch (err) {
      try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile); } catch {}
      throw err;
    }
  }

  function loadDb() {
    ensureDataDir();
    try {
      if (!fs.existsSync(dbFile)) {
        const fresh = JSON.parse(JSON.stringify(DEFAULT_DB));
        saveDb(fresh);
        return fresh;
      }
      const parsed = JSON.parse(fs.readFileSync(dbFile, 'utf-8'));
      return {
        cheques: Array.isArray(parsed.cheques) ? parsed.cheques : [],
        payees: Array.isArray(parsed.payees) ? parsed.payees : [],
        issuers: Array.isArray(parsed.issuers) ? parsed.issuers : [],
        bankAccounts: Array.isArray(parsed.bankAccounts) && parsed.bankAccounts.length > 0
          ? parsed.bankAccounts
          : [DEFAULT_ACCOUNT],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        updatedAt: parsed.updatedAt || new Date().toISOString()
      };
    } catch {
      return JSON.parse(JSON.stringify(DEFAULT_DB));
    }
  }

  let db = loadDb();

  function broadcastUpdate(eventType = 'sync') {
    const payload = `event: ${eventType}\ndata: ${JSON.stringify({ updatedAt: db.updatedAt })}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(payload);
      } catch {
        sseClients.delete(res);
      }
    }
  }

  function addAuditEntry(userId, action, details) {
    const entry = {
      id: 'log_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5),
      timestamp: new Date().toISOString(),
      userId: userId || 'Operator',
      action,
      details
    };
    db.auditLogs.unshift(entry);
    if (db.auditLogs.length > 1000) db.auditLogs.pop();
    return entry;
  }

  function addPayeeToDb(name) {
    if (!name || typeof name !== 'string') return;
    const clean = name.trim().toUpperCase();
    if (clean.length < 2 || clean === 'PAYEE NAME HERE') return;
    if (!db.payees.includes(clean)) {
      db.payees.unshift(clean);
      if (db.payees.length > 100) db.payees.pop();
    }
  }

  function addIssuerToDb(name) {
    if (!name || typeof name !== 'string') return;
    const clean = name.trim();
    if (clean.length < 2) return;
    if (!db.issuers.some(i => i.toLowerCase() === clean.toLowerCase())) {
      db.issuers.unshift(clean);
      if (db.issuers.length > 50) db.issuers.pop();
    }
  }

  const resolvedDistDir = path.resolve(distDir);

  function serveStaticFile(res, pathname) {
    let decodedPath;
    try {
      decodedPath = decodeURIComponent(pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
      res.end('Bad Request');
      return;
    }

    const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
    let filePath = path.resolve(resolvedDistDir, relPath);
    if (filePath !== resolvedDistDir && !filePath.startsWith(resolvedDistDir + path.sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
      res.end('Forbidden');
      return;
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(resolvedDistDir, 'index.html');
    }
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
      res.end('Frontend build not found.');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY'
    });
    fs.createReadStream(filePath).pipe(res);
  }

  const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    const method = req.method;

    if (method === 'OPTIONS') {
      const corsHeaders = buildCorsHeaders(req);
      if (req.headers.origin && !corsHeaders['Access-Control-Allow-Origin']) {
        res.writeHead(403);
        res.end('Origin not allowed');
        return;
      }
      res.writeHead(204, corsHeaders);
      res.end();
      return;
    }

    // Reject cross-origin API requests from non-LAN public websites
    if (pathname.startsWith('/api/') && req.headers.origin && !getAllowedOrigin(req)) {
      return sendJson(req, res, 403, { error: 'Cross-origin request blocked' });
    }

    try {
      if (pathname === '/api/health' && method === 'GET') {
        return sendJson(req, res, 200, {
          ok: true,
          port,
          lanIps: getLanIpAddresses(),
          chequeCount: db.cheques.length,
          updatedAt: db.updatedAt
        });
      }

      if (pathname === '/api/discover' && method === 'GET') {
        const peer = await discoverLanHost(1000);
        return sendJson(req, res, 200, { found: Boolean(peer), peer });
      }

      if (pathname === '/api/events' && method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
          ...buildCorsHeaders(req)
        });
        res.write(`event: connected\ndata: ${JSON.stringify({ updatedAt: db.updatedAt })}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }

      if (pathname === '/api/data' && method === 'GET') {
        return sendJson(req, res, 200, {
          cheques: db.cheques,
          payees: db.payees,
          issuers: db.issuers,
          bankAccounts: db.bankAccounts,
          auditLogs: db.auditLogs,
          updatedAt: db.updatedAt
        });
      }

      if (pathname === '/api/cheques' && method === 'POST') {
        const body = await readBody(req);
        const cheque = sanitizeNewCheque(body);
        db.cheques.unshift(cheque);
        addPayeeToDb(cheque.payee);
        addIssuerToDb(cheque.issuedBy);
        const amtStr = cheque.amount > 0
          ? ` for ₱${cheque.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
          : '';
        const chkNoStr = cheque.checkNo ? ` [#${cheque.checkNo}]` : '';
        addAuditEntry(cheque.issuedBy, 'CHEQUE_CREATED', `Issued cheque${chkNoStr} to ${cheque.payee || '(No Payee)'}${amtStr} (by ${cheque.issuedBy})`);
        saveDb(db);
        broadcastUpdate('sync');
        return sendJson(req, res, 201, cheque);
      }

      const chequeIdMatch = pathname.match(/^\/api\/cheques\/([^/]+)$/);
      if (chequeIdMatch && method === 'PUT') {
        const id = safeDecodeParam(chequeIdMatch[1]);
        if (!id) return sendJson(req, res, 400, { error: 'Invalid cheque ID' });
        const body = await readBody(req);
        const idx = db.cheques.findIndex(c => c.id === id);
        if (idx < 0) return sendJson(req, res, 404, { error: 'Cheque not found' });
        const updated = sanitizeChequeUpdate(db.cheques[idx], body);
        db.cheques[idx] = updated;
        addPayeeToDb(updated.payee);
        addIssuerToDb(updated.issuedBy);
        const chkNoStr = updated.checkNo ? ` [#${updated.checkNo}]` : '';
        addAuditEntry(updated.issuedBy, 'CHEQUE_EDITED', `Updated cheque${chkNoStr} for ${updated.payee || '(No Payee)'} (by ${updated.issuedBy})`);
        saveDb(db);
        broadcastUpdate('sync');
        return sendJson(req, res, 200, updated);
      }

      const statusMatch = pathname.match(/^\/api\/cheques\/([^/]+)\/status$/);
      if (statusMatch && method === 'PATCH') {
        const id = safeDecodeParam(statusMatch[1]);
        if (!id) return sendJson(req, res, 400, { error: 'Invalid cheque ID' });
        const body = await readBody(req);
        if (!body || !VALID_STATUSES.has(body.status)) {
          return sendJson(req, res, 400, { error: 'Invalid cheque status' });
        }
        const chk = db.cheques.find(c => c.id === id);
        if (!chk) return sendJson(req, res, 404, { error: 'Cheque not found' });
        const prevStatus = chk.status;
        const newStatus = body.status;
        const reason = clampString(body.reason, 300);
        const userId = clampString(body.userId || chk.issuedBy, 80) || 'Operator';
        const now = new Date().toISOString();
        chk.status = newStatus;
        chk.updatedAt = now;
        chk.updatedBy = userId;
        if (newStatus === 'void') chk.voidReason = reason;
        if (newStatus === 'printed') chk.printedAt = now;
        addAuditEntry(userId, `CHEQUE_${String(newStatus).toUpperCase()}`, `Changed cheque for ${chk.payee || '(No Payee)'} from ${prevStatus} to ${newStatus}${reason ? ` (Reason: ${reason})` : ''}`);
        saveDb(db);
        broadcastUpdate('sync');
        return sendJson(req, res, 200, chk);
      }

      if (pathname === '/api/cheques' && method === 'DELETE') {
        const body = await readBody(req).catch(() => ({}));
        db.cheques = [];
        addAuditEntry(clampString(body.userId, 80) || 'Operator', 'REGISTER_CLEARED', 'Cleared all cheque records from register');
        saveDb(db);
        broadcastUpdate('sync');
        return sendJson(req, res, 200, { ok: true });
      }

      if (pathname === '/api/payees' && method === 'POST') {
        const body = await readBody(req);
        addPayeeToDb(clampString(body.name, 160));
        saveDb(db);
        broadcastUpdate('sync');
        return sendJson(req, res, 200, { payees: db.payees });
      }

      const payeeMatch = pathname.match(/^\/api\/payees\/(.+)$/);
      if (payeeMatch && method === 'DELETE') {
        const decoded = safeDecodeParam(payeeMatch[1]);
        if (!decoded) return sendJson(req, res, 400, { error: 'Invalid payee name' });
        const name = decoded.trim().toUpperCase();
        db.payees = db.payees.filter(p => p !== name);
        saveDb(db);
        broadcastUpdate('sync');
        return sendJson(req, res, 200, { payees: db.payees });
      }

      if (pathname === '/api/accounts' && method === 'PUT') {
        const rawAccount = await readBody(req);
        const account = sanitizeBankAccount(rawAccount);
        const idx = db.bankAccounts.findIndex(a => a.id === account.id);
        if (idx >= 0) db.bankAccounts[idx] = account;
        else db.bankAccounts.push(account);
        saveDb(db);
        broadcastUpdate('sync');
        return sendJson(req, res, 200, account);
      }

      if (pathname === '/api/audit' && method === 'POST') {
        const body = await readBody(req);
        const entry = addAuditEntry(
          clampString(body.userId, 80),
          clampString(body.action, 60) || 'EVENT',
          clampString(body.details, 500)
        );
        saveDb(db);
        return sendJson(req, res, 201, entry);
      }

      if (pathname === '/api/database' && method === 'DELETE') {
        db.cheques = [];
        db.payees = [];
        db.issuers = [];
        db.auditLogs = [];
        saveDb(db);
        broadcastUpdate('sync');
        return sendJson(req, res, 200, { ok: true });
      }

      if (pathname.startsWith('/api/')) {
        return sendJson(req, res, 404, { error: 'API route not found' });
      }

      serveStaticFile(res, pathname);
    } catch (err) {
      if (err instanceof HttpPayloadError) {
        return sendJson(req, res, err.statusCode, { error: err.publicMessage });
      }
      sendJson(req, res, 500, { error: 'Internal server error' });
    }
  });

  return new Promise((resolve) => {
    server.once('error', () => {
      // Port already in use (e.g. another instance or standalone server is running)
      resolve({ server: null, discoverySocket: null, port, alreadyRunning: true });
    });
    server.listen(port, bindHost, () => {
      const discoverySocket = enableDiscoveryResponder
        ? startDiscoveryResponder({
            port,
            getChequeCount: () => db.cheques.length
          })
        : null;
      resolve({ server, discoverySocket, port, alreadyRunning: false });
    });
  });
}

module.exports = { startLanServer };

