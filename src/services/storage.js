/**
 * Data Storage & Shared LAN Repository Layer
 * Syncs cheques, payees, issuers, bank accounts, and audit logs with the localhost/LAN server
 * when connected, with automatic real-time SSE updates and seamless localStorage fallback.
 * Printer calibration remains per-PC in localStorage.
 */

const STORAGE_KEYS = {
  CHEQUES: 'cheque_manager_cheques',
  ACCOUNTS: 'cheque_manager_bank_accounts',
  PAYEES: 'cheque_manager_payees',
  ISSUERS: 'cheque_manager_issuers',
  LAST_ISSUED_BY: 'cheque_manager_last_issued_by',
  SERVER_URL: 'cheque_manager_server_url',
  CALIBRATION: 'cheque_manager_calibration',
  SETTINGS: 'cheque_manager_settings',
  AUDIT_LOGS: 'cheque_manager_audit_logs'
};

// Default Account configuration with clean placeholders (blank physical cheques already have bank/account details pre-printed)
const DEFAULT_ACCOUNT = {
  id: 'acc_primary',
  bankName: '[ BANK NAME ]',
  accountName: '[ ACCOUNT HOLDER NAME ]',
  accountNumber: '[ 000000000000 ]',
  branch: '[ BRANCH / ADDRESS ]',
  brstn: '[ ---------- ]',
  isDefault: true
};

// Known legacy default seed payees to filter out so user starts with clean history
const OLD_DEFAULT_PAYEES = [
  'MANILA ELECTRIC COMPANY (MERALCO)',
  'MAYNILAD WATER SERVICES',
  'PLDT INC.',
  'SM PRIME HOLDINGS',
  'AYALA LAND INC.',
  'BDO UNIBANK, INC.',
  'ACME LOGISTICS PHILS INC',
  'MEGAWORLD CORPORATION',
  'SAN MIGUEL BREWERY INC.',
  'BUREAU OF INTERNAL REVENUE (BIR)',
  'ACME SUPPLIES & HARDWARE'
];

// Default Millimeter Calibration for Philippine PCHC Cheques (203.2mm x 76.2mm)
// Calibrated to real BDO Cheque scan (203.2mm x 76.2mm)
const DEFAULT_CALIBRATION = {
  bankKey: 'standard',
  offsetXmm: 0.0,
  offsetYmm: 0.0,
  scale: 1.0,
  paperMode: 'carrier-short-bond',
  feedOrientation: 'carrier-short-bond',
  fields: {
    date: { xMm: 155.2, yMm: 0.1, fontSizePt: 9.5 },
    payee: { xMm: 34.0, yMm: 7.8, fontSizePt: 13.0 },
    amountWords: { xMm: 28.0, yMm: 15.0, fontSizePt: 9.6 },
    amountFigures: { xMm: 153.5, yMm: 6.5, fontSizePt: 13.5 },
    crossCheque: { xMm: 6.0, yMm: -12.0, angleDeg: -45 }
  }
};

const DEFAULT_SETTINGS = {
  autoLockMinutes: 5,
  autoLockDisabled: false,
  currencySymbol: '₱',
  requirePasswordForIssuance: true,
  requirePasswordForEdit: true,
  requirePasswordForVoid: true,
  requirePasswordForCalibration: true
};

// ----------------- SHARED SERVER SYNC STATE -----------------
let serverState = {
  connected: false,
  isRemote: false,
  serverUrl: '',
  lanIps: [],
  port: 3456,
  error: ''
};
let eventSource = null;
let syncCallback = null;

export function normalizeServerUrl(input) {
  let clean = (input || '').trim();
  if (!clean) return '';
  if (!/^https?:\/\//i.test(clean)) {
    clean = 'http://' + clean;
  }
  clean = clean.replace(/\/+$/, '');
  try {
    const u = new URL(clean);
    if (!u.port) {
      u.port = '3456';
    }
    return u.origin;
  } catch {
    return clean;
  }
}

export function getConfiguredServerUrl() {
  try {
    return localStorage.getItem(STORAGE_KEYS.SERVER_URL) || '';
  } catch {
    return '';
  }
}

export function setConfiguredServerUrl(url) {
  const normalized = normalizeServerUrl(url);
  try {
    if (normalized) {
      localStorage.setItem(STORAGE_KEYS.SERVER_URL, normalized);
    } else {
      localStorage.removeItem(STORAGE_KEYS.SERVER_URL);
    }
  } catch {
    // ignore
  }
  return normalized;
}

function getApiBase() {
  return serverState.serverUrl || '';
}

function getLocal(key, defaultVal) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : defaultVal;
  } catch {
    return defaultVal;
  }
}

function setLocal(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

export function getServerStatus() {
  return { ...serverState };
}

async function apiRequest(url, options = {}) {
  if (!serverState.connected) return null;
  try {
    const res = await fetch(`${getApiBase()}${url}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function syncFromServer() {
  try {
    const res = await fetch(`${getApiBase()}/api/data`, { cache: 'no-store' });
    if (!res.ok) return false;
    const data = await res.json();
    if (Array.isArray(data.cheques)) setLocal(STORAGE_KEYS.CHEQUES, data.cheques);
    if (Array.isArray(data.payees)) setLocal(STORAGE_KEYS.PAYEES, data.payees);
    if (Array.isArray(data.issuers)) setLocal(STORAGE_KEYS.ISSUERS, data.issuers);
    if (Array.isArray(data.bankAccounts) && data.bankAccounts.length > 0) {
      setLocal(STORAGE_KEYS.ACCOUNTS, data.bankAccounts);
    }
    if (Array.isArray(data.auditLogs)) setLocal(STORAGE_KEYS.AUDIT_LOGS, data.auditLogs);
    return true;
  } catch {
    return false;
  }
}

function disconnectEventStream() {
  if (eventSource) {
    try { eventSource.close(); } catch {}
    eventSource = null;
  }
}

function connectEventStream() {
  if (typeof EventSource === 'undefined') return;
  disconnectEventStream();
  try {
    eventSource = new EventSource(`${getApiBase()}/api/events`);
    eventSource.addEventListener('sync', async () => {
      const ok = await syncFromServer();
      if (ok && typeof syncCallback === 'function') {
        syncCallback();
      }
    });
    eventSource.onerror = () => {
      // EventSource automatically reconnects
    };
  } catch {
    // Fallback if SSE unavailable
  }
}

/**
 * Initialize or reconnect to the shared localhost/LAN server (either This PC or a remote Host PC URL).
 */
export async function initSharedStorage(onRemoteSync) {
  if (onRemoteSync) syncCallback = onRemoteSync;
  disconnectEventStream();

  let configuredUrl = getConfiguredServerUrl();
  if (!configuredUrl && typeof window !== 'undefined' && window.electronAPI?.getDiscoveredHostUrl) {
    try {
      const autoUrl = await window.electronAPI.getDiscoveredHostUrl();
      if (autoUrl) configuredUrl = normalizeServerUrl(autoUrl);
    } catch {
      // ignore
    }
  }
  const pageHost = (typeof window !== 'undefined' && window.location && window.location.hostname) || '';
  const isLoadedFromRemoteHost = Boolean(pageHost && pageHost !== 'localhost' && pageHost !== '127.0.0.1');
  const isRemote = Boolean(configuredUrl) || isLoadedFromRemoteHost;
  const targetBase = configuredUrl || '';
  const displayUrl = configuredUrl || (isLoadedFromRemoteHost ? window.location.origin : '');

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${targetBase}/api/health`, {
      cache: 'no-store',
      signal: controller.signal
    });
    clearTimeout(timer);

    if (res.ok) {
      const health = await res.json();
      if (health && health.ok) {
        serverState = {
          connected: true,
          isRemote,
          serverUrl: targetBase,
          displayUrl,
          lanIps: Array.isArray(health.lanIps) ? health.lanIps : [],
          port: health.port || Number(window.location.port) || 3456,
          error: ''
        };
        await syncFromServer();
        connectEventStream();
        if (typeof syncCallback === 'function') syncCallback();
        return getServerStatus();
      }
    }
    serverState = {
      connected: false,
      isRemote,
      serverUrl: targetBase,
      lanIps: [],
      port: 3456,
      error: `Server responded with HTTP ${res.status}`
    };
  } catch (err) {
    serverState = {
      connected: false,
      isRemote,
      serverUrl: targetBase,
      lanIps: [],
      port: 3456,
      error: isRemote
        ? `Cannot reach Host PC at ${targetBase}. Check Wi-Fi/LAN & Windows Firewall.`
        : 'Local sync server not running'
    };
  }
  return getServerStatus();
}

// ----------------- OPERATOR / ISSUED BY PREFERENCE -----------------
export function getLastIssuedBy() {
  try {
    return localStorage.getItem(STORAGE_KEYS.LAST_ISSUED_BY) || '';
  } catch {
    return '';
  }
}

export function setLastIssuedBy(name) {
  const clean = (name || '').trim();
  try {
    localStorage.setItem(STORAGE_KEYS.LAST_ISSUED_BY, clean);
  } catch {
    // ignore
  }
  if (clean.length >= 2) {
    addIssuerIfNotExists(clean);
  }
}

export function getIssuers() {
  const raw = getLocal(STORAGE_KEYS.ISSUERS, []);
  const list = Array.isArray(raw) ? [...raw] : [];
  const cheques = getCheques();
  cheques.forEach(c => {
    const name = (c.issuedBy || c.createdBy || '').trim();
    if (name && name.toLowerCase() !== 'system' && !list.some(i => i.toLowerCase() === name.toLowerCase())) {
      list.push(name);
    }
  });
  return list;
}

export function addIssuerIfNotExists(name) {
  if (!name || typeof name !== 'string') return getIssuers();
  const clean = name.trim();
  if (clean.length < 2) return getIssuers();
  const list = getIssuers();
  if (!list.some(i => i.toLowerCase() === clean.toLowerCase())) {
    list.unshift(clean);
    if (list.length > 50) list.pop();
    setLocal(STORAGE_KEYS.ISSUERS, list);
  }
  return list;
}

// ----------------- BANK ACCOUNTS REPOSITORY -----------------
export function getBankAccounts() {
  const accounts = getLocal(STORAGE_KEYS.ACCOUNTS, null);
  if (!accounts || accounts.length === 0) {
    setLocal(STORAGE_KEYS.ACCOUNTS, [DEFAULT_ACCOUNT]);
    return [DEFAULT_ACCOUNT];
  }
  return accounts;
}

export function getActiveAccount() {
  const accounts = getBankAccounts();
  return accounts.find(a => a.isDefault) || accounts[0];
}

export function saveBankAccount(account) {
  const accounts = getBankAccounts();
  const idx = accounts.findIndex(a => a.id === account.id);
  if (idx >= 0) {
    accounts[idx] = account;
  } else {
    accounts.push(account);
  }
  setLocal(STORAGE_KEYS.ACCOUNTS, accounts);
  apiRequest('/api/accounts', { method: 'PUT', body: JSON.stringify(account) });
  return account;
}

export function updateCurrentCheckNo(accountId, newCheckNo) {
  const accounts = getBankAccounts();
  const acc = accounts.find(a => a.id === accountId);
  if (acc) {
    acc.currentCheckNo = newCheckNo;
    setLocal(STORAGE_KEYS.ACCOUNTS, accounts);
    apiRequest('/api/accounts', { method: 'PUT', body: JSON.stringify(acc) });
  }
}

// ----------------- PAYEES REPOSITORY -----------------
export function getPayees() {
  const raw = getLocal(STORAGE_KEYS.PAYEES, null);
  let list = [];

  if (Array.isArray(raw)) {
    list = raw.filter(p => typeof p === 'string' && p.trim() && !OLD_DEFAULT_PAYEES.includes(p.trim().toUpperCase()));
  }

  const cheques = getCheques();
  cheques.forEach(c => {
    if (c.payee && typeof c.payee === 'string') {
      const clean = c.payee.trim().toUpperCase();
      if (clean && !OLD_DEFAULT_PAYEES.includes(clean) && !list.includes(clean) && clean !== 'PAYEE NAME HERE') {
        list.push(clean);
      }
    }
  });

  const unique = [...new Set(list.map(p => p.trim().toUpperCase()))];
  setLocal(STORAGE_KEYS.PAYEES, unique);
  return unique;
}

export function addPayeeIfNotExists(name) {
  if (!name || typeof name !== 'string') return getPayees();
  const clean = name.trim().toUpperCase();
  if (clean.length < 2 || clean === 'PAYEE NAME HERE' || OLD_DEFAULT_PAYEES.includes(clean)) {
    return getPayees();
  }

  let payees = getPayees();
  if (!payees.includes(clean)) {
    payees.unshift(clean);
    if (payees.length > 100) payees.pop();
    setLocal(STORAGE_KEYS.PAYEES, payees);
    apiRequest('/api/payees', { method: 'POST', body: JSON.stringify({ name: clean }) });
  }
  return payees;
}

export function deletePayee(name) {
  if (!name || typeof name !== 'string') return getPayees();
  const clean = name.trim().toUpperCase();
  let payees = getPayees();
  payees = payees.filter(p => p !== clean);
  setLocal(STORAGE_KEYS.PAYEES, payees);
  apiRequest(`/api/payees/${encodeURIComponent(clean)}`, { method: 'DELETE' });
  return payees;
}

// ----------------- CHEQUES REPOSITORY -----------------
export function getCheques() {
  return getLocal(STORAGE_KEYS.CHEQUES, []);
}

export function getChequeById(id) {
  const cheques = getCheques();
  return cheques.find(c => c.id === id) || null;
}

export function saveCheque(chequeData, userId = 'Operator') {
  const cheques = getCheques();
  const now = new Date().toISOString();
  const issuer = (chequeData.issuedBy || userId || 'Operator').trim() || 'Operator';
  let savedCheque;
  let isEdit = false;

  if (chequeData.id) {
    // Edit existing
    const idx = cheques.findIndex(c => c.id === chequeData.id);
    if (idx >= 0) {
      isEdit = true;
      savedCheque = {
        ...cheques[idx],
        ...chequeData,
        checkNo: chequeData.checkNo !== undefined ? String(chequeData.checkNo).trim() : (cheques[idx].checkNo || ''),
        payee: chequeData.payee !== undefined ? String(chequeData.payee).trim().toUpperCase() : cheques[idx].payee,
        amount: chequeData.amount !== undefined ? (Number(chequeData.amount) || 0) : cheques[idx].amount,
        issuedBy: issuer,
        printFields: chequeData.printFields || cheques[idx].printFields || { date: true, payee: true, amount: true },
        updatedAt: now,
        updatedBy: issuer,
        printedAt: chequeData.status === 'printed' ? now : (cheques[idx].printedAt || null)
      };
      cheques[idx] = savedCheque;
      if (savedCheque.payee) addPayeeIfNotExists(savedCheque.payee);
      addIssuerIfNotExists(issuer);
      const chkNoStr = savedCheque.checkNo ? ` [#${savedCheque.checkNo}]` : '';
      addAuditLog(issuer, 'CHEQUE_EDITED', `Updated cheque${chkNoStr} for ${savedCheque.payee || '(No Payee)'} (by ${issuer})`, false);
    }
  }

  if (!isEdit) {
    // New Cheque
    const nextId = 'chk_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    savedCheque = {
      id: nextId,
      accountId: chequeData.accountId || 'acc_primary',
      checkNo: (chequeData.checkNo || '').trim(),
      date: chequeData.date || '',
      payee: (chequeData.payee || '').trim().toUpperCase(),
      amount: Number(chequeData.amount) || 0,
      amountInWords: (chequeData.amountInWords || '').trim(),
      issuedBy: issuer,
      printFields: {
        checkNo: chequeData.printFields?.checkNo !== false,
        date: chequeData.printFields?.date !== false,
        payee: chequeData.printFields?.payee !== false,
        amount: chequeData.printFields?.amount !== false
      },
      isCrossed: !!chequeData.isCrossed,
      crossStyle: chequeData.crossStyle || (chequeData.isCrossed ? 'account-payee' : ''),
      status: chequeData.status || 'issued',
      remarks: (chequeData.remarks || '').trim(),
      voidReason: '',
      createdAt: now,
      updatedAt: now,
      createdBy: issuer,
      updatedBy: issuer,
      printedAt: chequeData.status === 'printed' ? now : null
    };
    cheques.unshift(savedCheque);
    if (savedCheque.payee) addPayeeIfNotExists(savedCheque.payee);
    addIssuerIfNotExists(issuer);
    const amtStr = savedCheque.amount > 0
      ? ` for ₱${savedCheque.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
      : '';
    const chkNoStr = savedCheque.checkNo ? ` [#${savedCheque.checkNo}]` : '';
    addAuditLog(issuer, 'CHEQUE_CREATED', `Issued cheque${chkNoStr} to ${savedCheque.payee || '(No Payee)'}${amtStr} (by ${issuer})`, false);
  }

  setLocal(STORAGE_KEYS.CHEQUES, cheques);

  // Sync to shared LAN server
  if (isEdit) {
    apiRequest(`/api/cheques/${encodeURIComponent(savedCheque.id)}`, {
      method: 'PUT',
      body: JSON.stringify(savedCheque)
    });
  } else {
    apiRequest('/api/cheques', {
      method: 'POST',
      body: JSON.stringify(savedCheque)
    });
  }

  return savedCheque;
}

export function updateChequeStatus(id, newStatus, reason = '', userId = 'Operator') {
  const cheques = getCheques();
  const chk = cheques.find(c => c.id === id);
  if (chk) {
    const prevStatus = chk.status;
    chk.status = newStatus;
    chk.updatedAt = new Date().toISOString();
    chk.updatedBy = userId;
    if (newStatus === 'void') {
      chk.voidReason = reason;
    }
    if (newStatus === 'printed') {
      chk.printedAt = new Date().toISOString();
    }
    setLocal(STORAGE_KEYS.CHEQUES, cheques);
    addAuditLog(userId, `CHEQUE_${newStatus.toUpperCase()}`, `Changed cheque for ${chk.payee || '(No Payee)'} from ${prevStatus} to ${newStatus}${reason ? ` (Reason: ${reason})` : ''}`, false);

    apiRequest(`/api/cheques/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus, reason, userId })
    });
  }
}

export function clearCheques(userId = 'Operator') {
  setLocal(STORAGE_KEYS.CHEQUES, []);
  addAuditLog(userId, 'REGISTER_CLEARED', 'Cleared all cheque records from register', false);
  apiRequest('/api/cheques', {
    method: 'DELETE',
    body: JSON.stringify({ userId })
  });
  return [];
}

// ----------------- CALIBRATION REPOSITORY (PER-PC LOCAL) -----------------
export function getCalibration() {
  const calib = getLocal(STORAGE_KEYS.CALIBRATION, DEFAULT_CALIBRATION);
  if (calib && calib.fields) {
    let updated = false;
    if (!calib.paperMode) {
      calib.paperMode = 'carrier-short-bond';
      updated = true;
    }
    if (!calib.version || calib.version < 8) {
      calib.fields.date = { xMm: 155.2, yMm: 0.1, fontSizePt: 9.5 };
      calib.fields.payee = { xMm: 34.0, yMm: 7.8, fontSizePt: 13.0 };
      calib.fields.amountWords = { xMm: 28.0, yMm: 15.0, fontSizePt: 9.6 };
      calib.fields.amountFigures = { xMm: 153.5, yMm: 6.5, fontSizePt: 13.5 };
      calib.fields.crossCheque = { xMm: 6.0, yMm: -12.0, angleDeg: -45 };
      calib.paperMode = 'carrier-short-bond';
      calib.version = 27;
      updated = true;
    } else if (calib.version < 27) {
      calib.fields.date = { ...(calib.fields.date || {}), xMm: 155.2, yMm: 0.1, fontSizePt: 9.5 };
      calib.fields.payee = { ...(calib.fields.payee || {}), xMm: 34.0, yMm: 7.8, fontSizePt: 13.0 };
      calib.fields.amountWords = { ...(calib.fields.amountWords || {}), xMm: 28.0, yMm: 15.0, fontSizePt: 9.6 };
      calib.fields.amountFigures = { ...(calib.fields.amountFigures || {}), xMm: 153.5, yMm: 6.5, fontSizePt: 13.5 };
      calib.fields.crossCheque = { ...(calib.fields.crossCheque || {}), xMm: 6.0, yMm: -12.0, angleDeg: -45 };
      calib.version = 27;
      updated = true;
    }
    if (updated) {
      setLocal(STORAGE_KEYS.CALIBRATION, calib);
    }
  }
  return calib;
}

export function saveCalibration(calibrationData, userId = 'admin') {
  setLocal(STORAGE_KEYS.CALIBRATION, calibrationData);
  addAuditLog(userId, 'CALIBRATION_SAVED', `Updated calibration offsets (X: ${calibrationData.offsetXmm}mm, Y: ${calibrationData.offsetYmm}mm)`);
}

// ----------------- SETTINGS REPOSITORY -----------------
export function getSettings() {
  return getLocal(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
}

export function saveSettings(settingsData, userId = 'admin') {
  setLocal(STORAGE_KEYS.SETTINGS, settingsData);
  addAuditLog(userId, 'SETTINGS_UPDATED', `Inactivity auto-lock: ${settingsData.autoLockDisabled ? 'Disabled' : settingsData.autoLockMinutes + ' mins'}`);
}

// ----------------- AUDIT LOG REPOSITORY -----------------
export function getAuditLogs() {
  return getLocal(STORAGE_KEYS.AUDIT_LOGS, []);
}

export function addAuditLog(userId, action, details, syncRemote = true) {
  const logs = getAuditLogs();
  const entry = {
    id: 'log_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5),
    timestamp: new Date().toISOString(),
    userId: userId || 'Operator',
    action,
    details
  };
  logs.unshift(entry);
  if (logs.length > 1000) logs.pop();
  setLocal(STORAGE_KEYS.AUDIT_LOGS, logs);
  if (syncRemote) {
    apiRequest('/api/audit', {
      method: 'POST',
      body: JSON.stringify({ userId: entry.userId, action, details })
    });
  }
}

export function clearAllDatabase() {
  localStorage.removeItem(STORAGE_KEYS.CHEQUES);
  localStorage.removeItem(STORAGE_KEYS.PAYEES);
  localStorage.removeItem(STORAGE_KEYS.ISSUERS);
  localStorage.removeItem(STORAGE_KEYS.AUDIT_LOGS);
  setLocal(STORAGE_KEYS.CHEQUES, []);
  setLocal(STORAGE_KEYS.PAYEES, []);
  setLocal(STORAGE_KEYS.ISSUERS, []);
  setLocal(STORAGE_KEYS.AUDIT_LOGS, []);
  apiRequest('/api/database', { method: 'DELETE' });
}

export function seedSampleDataIfEmpty() {
  const isPurged = localStorage.getItem('cheque_manager_db_purged_v1');
  if (!isPurged) {
    localStorage.setItem('cheque_manager_db_purged_v1', 'true');
    if (!serverState.connected) {
      setLocal(STORAGE_KEYS.CHEQUES, []);
      setLocal(STORAGE_KEYS.PAYEES, []);
      setLocal(STORAGE_KEYS.AUDIT_LOGS, []);
    }
    return;
  }
  const cheques = getCheques();
  const cleaned = cheques.filter(c => !c.id.startsWith('chk_sample_'));
  if (cleaned.length !== cheques.length) {
    setLocal(STORAGE_KEYS.CHEQUES, cleaned);
  }
  getPayees();
}
