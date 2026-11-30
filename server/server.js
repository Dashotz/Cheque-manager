/**
 * Cheque Manager — Localhost / LAN Sync Server
 * Zero-dependency Node.js HTTP server with JSON file persistence and real-time SSE sync.
 * Allows multiple PCs on the same local network to share the Cheque Register & Audit History.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_FILE = path.join(DATA_DIR, 'cheque-db.json');

const PORT = Number(process.env.PORT) || 3456;
const HOST = process.env.HOST || '0.0.0.0';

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

// Connected SSE clients for real-time updates across PCs
const sseClients = new Set();

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDb() {
  ensureDataDir();
  try {
    if (!fs.existsSync(DB_FILE)) {
      saveDb(structuredClone(DEFAULT_DB));
      return structuredClone(DEFAULT_DB);
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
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
  } catch (err) {
    console.error('[DB] Failed to load database, using defaults:', err.message);
    return structuredClone(DEFAULT_DB);
  }
}

function saveDb(db) {
  ensureDataDir();
  db.updatedAt = new Date().toISOString();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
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
  const exists = db.issuers.some(i => i.toLowerCase() === clean.toLowerCase());
  if (!exists) {
    db.issuers.unshift(clean);
    if (db.issuers.length > 50) db.issuers.pop();
  }
}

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

function isPrivateLanIp(ip) {
  if (typeof ip !== 'string') return false;
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(n => isNaN(n) || n < 0 || n > 255)) return false;
  if (parts[0] === 10) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  if (parts[0] === 192 && parts[1] === 168) return true;
  return false;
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

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

const RESOLVED_DIST_DIR = path.resolve(DIST_DIR);

function serveStaticFile(req, res, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    res.end('Bad Request');
    return;
  }

  const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
  let filePath = path.resolve(RESOLVED_DIST_DIR, relPath);
  if (filePath !== RESOLVED_DIST_DIR && !filePath.startsWith(RESOLVED_DIST_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(RESOLVED_DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    res.end('Frontend build not found. Run "npm run build" first.');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY'
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // CORS preflight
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

  if (pathname.startsWith('/api/') && req.headers.origin && !getAllowedOrigin(req)) {
    return sendJson(req, res, 403, { error: 'Cross-origin request blocked' });
  }

  // ----------------- API ROUTES -----------------
  try {
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(req, res, 200, {
        ok: true,
        port: PORT,
        lanIps: getLanIpAddresses(),
        chequeCount: db.cheques.length,
        updatedAt: db.updatedAt
      });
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
      req.on('close', () => {
        sseClients.delete(res);
      });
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

    // Create Cheque
    if (pathname === '/api/cheques' && method === 'POST') {
      const body = await readBody(req);
      const now = new Date().toISOString();
      const issuer = (body.issuedBy || body.createdBy || 'Operator').trim() || 'Operator';
      const cheque = {
        id: body.id || ('chk_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7)),
        accountId: body.accountId || 'acc_primary',
        checkNo: (body.checkNo || '').trim(),
        date: body.date || '',
        payee: (body.payee || '').trim().toUpperCase(),
        amount: Number(body.amount) || 0,
        amountInWords: (body.amountInWords || '').trim(),
        issuedBy: issuer,
        printFields: {
          checkNo: body.printFields?.checkNo !== false,
          date: body.printFields?.date !== false,
          payee: body.printFields?.payee !== false,
          amount: body.printFields?.amount !== false
        },
        isCrossed: !!body.isCrossed,
        crossStyle: body.crossStyle || (body.isCrossed ? 'account-payee' : ''),
        status: body.status || 'issued',
        remarks: (body.remarks || '').trim(),
        voidReason: '',
        createdAt: body.createdAt || now,
        updatedAt: now,
        createdBy: issuer,
        updatedBy: issuer,
        printedAt: body.status === 'printed' ? now : (body.printedAt || null)
      };

      db.cheques.unshift(cheque);
      addPayeeToDb(cheque.payee);
      addIssuerToDb(issuer);
      const amtStr = cheque.amount > 0
        ? ` for ₱${cheque.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
        : '';
      const chkNoStr = cheque.checkNo ? ` [#${cheque.checkNo}]` : '';
      addAuditEntry(issuer, 'CHEQUE_CREATED', `Issued cheque${chkNoStr} to ${cheque.payee || '(No Payee)'}${amtStr} (by ${issuer})`);
      saveDb(db);
      broadcastUpdate('sync');
      return sendJson(req, res, 201, cheque);
    }

    // Update Cheque
    const chequeIdMatch = pathname.match(/^\/api\/cheques\/([^/]+)$/);
    if (chequeIdMatch && method === 'PUT') {
      const id = decodeURIComponent(chequeIdMatch[1]);
      const body = await readBody(req);
      const idx = db.cheques.findIndex(c => c.id === id);
      if (idx < 0) {
        return sendJson(req, res, 404, { error: 'Cheque not found' });
      }
      const now = new Date().toISOString();
      const existing = db.cheques[idx];
      const issuer = (body.issuedBy || existing.issuedBy || body.updatedBy || 'Operator').trim() || 'Operator';
      const updated = {
        ...existing,
        ...body,
        id: existing.id,
        checkNo: body.checkNo !== undefined ? String(body.checkNo).trim() : (existing.checkNo || ''),
        payee: body.payee !== undefined ? String(body.payee).trim().toUpperCase() : existing.payee,
        amount: body.amount !== undefined ? (Number(body.amount) || 0) : existing.amount,
        issuedBy: issuer,
        updatedAt: now,
        updatedBy: issuer,
        printedAt: body.status === 'printed' ? now : (body.printedAt !== undefined ? body.printedAt : existing.printedAt)
      };
      db.cheques[idx] = updated;
      addPayeeToDb(updated.payee);
      addIssuerToDb(issuer);
      const chkNoStr = updated.checkNo ? ` [#${updated.checkNo}]` : '';
      addAuditEntry(issuer, 'CHEQUE_EDITED', `Updated cheque${chkNoStr} for ${updated.payee || '(No Payee)'} (by ${issuer})`);
      saveDb(db);
      broadcastUpdate('sync');
      return sendJson(req, res, 200, updated);
    }

    // Update Cheque Status
    const statusMatch = pathname.match(/^\/api\/cheques\/([^/]+)\/status$/);
    if (statusMatch && method === 'PATCH') {
      const id = decodeURIComponent(statusMatch[1]);
      const body = await readBody(req);
      const chk = db.cheques.find(c => c.id === id);
      if (!chk) {
        return sendJson(req, res, 404, { error: 'Cheque not found' });
      }
      const prevStatus = chk.status;
      const newStatus = body.status;
      const reason = body.reason || '';
      const userId = body.userId || chk.issuedBy || 'Operator';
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

    // Clear All Cheques
    if (pathname === '/api/cheques' && method === 'DELETE') {
      const body = await readBody(req).catch(() => ({}));
      const userId = body.userId || 'Operator';
      db.cheques = [];
      addAuditEntry(userId, 'REGISTER_CLEARED', 'Cleared all cheque records from register');
      saveDb(db);
      broadcastUpdate('sync');
      return sendJson(req, res, 200, { ok: true });
    }

    // Add Payee
    if (pathname === '/api/payees' && method === 'POST') {
      const body = await readBody(req);
      addPayeeToDb(body.name);
      saveDb(db);
      broadcastUpdate('sync');
      return sendJson(req, res, 200, { payees: db.payees });
    }

    // Delete Payee
    const payeeMatch = pathname.match(/^\/api\/payees\/(.+)$/);
    if (payeeMatch && method === 'DELETE') {
      const name = decodeURIComponent(payeeMatch[1]).trim().toUpperCase();
      db.payees = db.payees.filter(p => p !== name);
      saveDb(db);
      broadcastUpdate('sync');
      return sendJson(req, res, 200, { payees: db.payees });
    }

    // Save Bank Account
    if (pathname === '/api/accounts' && method === 'PUT') {
      const account = await readBody(req);
      const idx = db.bankAccounts.findIndex(a => a.id === account.id);
      if (idx >= 0) {
        db.bankAccounts[idx] = account;
      } else {
        db.bankAccounts.push(account);
      }
      saveDb(db);
      broadcastUpdate('sync');
      return sendJson(req, res, 200, account);
    }

    // Add Audit Log
    if (pathname === '/api/audit' && method === 'POST') {
      const body = await readBody(req);
      const entry = addAuditEntry(body.userId, body.action, body.details);
      saveDb(db);
      return sendJson(req, res, 201, entry);
    }

    // Purge Database
    if (pathname === '/api/database' && method === 'DELETE') {
      db.cheques = [];
      db.payees = [];
      db.issuers = [];
      db.auditLogs = [];
      saveDb(db);
      broadcastUpdate('sync');
      return sendJson(req, res, 200, { ok: true });
    }

    // Unknown API route
    if (pathname.startsWith('/api/')) {
      return sendJson(req, res, 404, { error: 'API route not found' });
    }

    // Static frontend serving
    serveStaticFile(req, res, pathname);
  } catch (err) {
    console.error('[SERVER ERROR]', err);
    sendJson(req, res, 500, { error: err.message || 'Internal server error' });
  }
});

server.listen(PORT, HOST, () => {
  const lanIps = getLanIpAddresses();
  console.log('\n==============================================================');
  console.log('  CHEQUE MANAGER — SHARED LOCALHOST / LAN SERVER');
  console.log('==============================================================');
  console.log(`  This PC (Host):   http://localhost:${PORT}`);
  if (lanIps.length > 0) {
    lanIps.forEach(ip => {
      console.log(`  Other PCs (LAN):  http://${ip}:${PORT}`);
    });
  } else {
    console.log('  Other PCs (LAN):  Connect to Wi-Fi / Ethernet to share on LAN');
  }
  console.log(`  Shared Database:  ${DB_FILE}`);
  console.log('==============================================================\n');
});

