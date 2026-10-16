/**
 * Local Data Storage & Repository Layer
 * Implements offline repository pattern ready for future SQLite or remote SQL connection.
 */

const STORAGE_KEYS = {
  CHEQUES: 'cheque_manager_cheques',
  ACCOUNTS: 'cheque_manager_bank_accounts',
  PAYEES: 'cheque_manager_payees',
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

// Initial Payee Directory - strictly starts empty so suggestions are 100% based on user's own entered history
const DEFAULT_PAYEES = [];

// Default Millimeter Calibration for Philippine PCHC Cheques (203.2mm x 76.2mm)
// Calibrated to real BDO Cheque scan (203.2mm x 76.2mm)
const DEFAULT_CALIBRATION = {
  bankKey: 'standard',
  offsetXmm: 0.0,
  offsetYmm: 0.0,
  scale: 1.0,
  paperMode: 'carrier-short-bond', // 'carrier-short-bond' (8.5" x 11" Portrait, Flush Top-Left) or 'direct-cheque' (8" x 3" Landscape)
  feedOrientation: 'carrier-short-bond',
  fields: {
    // Date: X=155.2mm (centered in boxes), Y=0.1mm (lifted 0.9mm UP from bottom line/letters), 9.5pt font
    // Payee: X=34.0mm (clear of ORDER OF), Y=7.8mm (sits cleanly on line, 13.0pt bold font)
    // Amount Figures: X=153.5mm, Y=6.5mm (centered in white amount box, 13.5pt bold font)
    // Amount Words: X=28.0mm, Y=15.0mm (sits cleanly above PESOS line, single line nowrap, 9.6pt font)
    // Cross Cheque: X=6.0mm, Y=-12.0mm (slashes across ACCOUNT No. 002288002758, clear of payee)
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

function getLocal(key, defaultVal) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : defaultVal;
  } catch {
    return defaultVal;
  }
}

function setLocal(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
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
  return account;
}

export function updateCurrentCheckNo(accountId, newCheckNo) {
  const accounts = getBankAccounts();
  const acc = accounts.find(a => a.id === accountId);
  if (acc) {
    acc.currentCheckNo = newCheckNo;
    setLocal(STORAGE_KEYS.ACCOUNTS, accounts);
  }
}

// ----------------- PAYEES REPOSITORY -----------------
export function getPayees() {
  const raw = getLocal(STORAGE_KEYS.PAYEES, null);
  let list = [];
  
  if (Array.isArray(raw)) {
    // Filter out any legacy dummy seeded payees
    list = raw.filter(p => typeof p === 'string' && p.trim() && !OLD_DEFAULT_PAYEES.includes(p.trim().toUpperCase()));
  }

  // Also include any unique payees from actual user cheques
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
    // Put most recent payee at the front so it appears as first suggestion
    payees.unshift(clean);
    if (payees.length > 50) payees.pop();
    setLocal(STORAGE_KEYS.PAYEES, payees);
  }
  return payees;
}

export function deletePayee(name) {
  if (!name || typeof name !== 'string') return getPayees();
  const clean = name.trim().toUpperCase();
  let payees = getPayees();
  payees = payees.filter(p => p !== clean);
  setLocal(STORAGE_KEYS.PAYEES, payees);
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

export function saveCheque(chequeData, userId = 'system') {
  const cheques = getCheques();
  const now = new Date().toISOString();
  let savedCheque;

  if (chequeData.id) {
    // Edit existing
    const idx = cheques.findIndex(c => c.id === chequeData.id);
    if (idx >= 0) {
      savedCheque = {
        ...cheques[idx],
        ...chequeData,
        updatedAt: now,
        updatedBy: userId
      };
      cheques[idx] = savedCheque;
      addAuditLog(userId, 'CHEQUE_EDITED', `Updated cheque for ${savedCheque.payee}`);
    }
  } else {
    // New Cheque
    const nextId = 'chk_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    savedCheque = {
      id: nextId,
      date: chequeData.date,
      payee: chequeData.payee.trim().toUpperCase(),
      amount: Number(chequeData.amount),
      amountInWords: chequeData.amountInWords,
      isCrossed: !!chequeData.isCrossed,
      crossStyle: chequeData.crossStyle || (chequeData.isCrossed ? 'account-payee' : ''),
      status: chequeData.status || 'issued', // draft, issued, printed, cleared, pdc, void
      remarks: chequeData.remarks || '',
      voidReason: '',
      createdAt: now,
      updatedAt: now,
      createdBy: userId,
      printedAt: chequeData.status === 'printed' ? now : null
    };
    cheques.unshift(savedCheque);
    addPayeeIfNotExists(savedCheque.payee);
    addAuditLog(userId, 'CHEQUE_CREATED', `Issued cheque to ${savedCheque.payee} for ₱${savedCheque.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`);
  }

  setLocal(STORAGE_KEYS.CHEQUES, cheques);
  return savedCheque;
}

export function updateChequeStatus(id, newStatus, reason = '', userId = 'system') {
  const cheques = getCheques();
  const chk = cheques.find(c => c.id === id);
  if (chk) {
    const prevStatus = chk.status;
    chk.status = newStatus;
    chk.updatedAt = new Date().toISOString();
    if (newStatus === 'void') {
      chk.voidReason = reason;
    }
    if (newStatus === 'printed') {
      chk.printedAt = new Date().toISOString();
    }
    setLocal(STORAGE_KEYS.CHEQUES, cheques);
    addAuditLog(userId, `CHEQUE_${newStatus.toUpperCase()}`, `Changed cheque for ${chk.payee} from ${prevStatus} to ${newStatus}${reason ? ` (Reason: ${reason})` : ''}`);
  }
}

export function clearCheques() {
  setLocal(STORAGE_KEYS.CHEQUES, []);
  addAuditLog('Operator', 'REGISTER_CLEARED', 'Cleared all cheque records from register');
  return [];
}

// ----------------- CALIBRATION REPOSITORY -----------------
export function getCalibration() {
  const calib = getLocal(STORAGE_KEYS.CALIBRATION, DEFAULT_CALIBRATION);
  // Auto-migrate calibration to guarantee clean alignment with real BDO Cheque scan
  if (calib && calib.fields) {
    let updated = false;
    if (!calib.paperMode) {
      calib.paperMode = 'carrier-short-bond';
      updated = true;
    }
    // Migrate to precise BDO scan positions if previous values were from old defaults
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
      // Version 27:
      // Date lifted 0.9mm UP (Y: 0.1mm) to center digits squarely in boxes off bottom line and letters
      // Date MM & DD moved +0.4mm right (X: 155.2mm) to center inside boxes, Year horizontal preserved at 179.20mm
      // Amount in words strictly single-line nowrap 9.6pt (X: 28.0mm, Y: 15.0mm)
      // Cross cheque hits ACCOUNT No. (X: 6.0mm, Y: -12.0mm)
      // Payee 13.0pt semi-bold (X: 34.0mm, Y: 7.8mm), Figures 13.5pt (X: 153.5mm, Y: 6.5mm)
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

export function addAuditLog(userId, action, details) {
  const logs = getAuditLogs();
  const entry = {
    id: 'log_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5),
    timestamp: new Date().toISOString(),
    userId: userId || 'anonymous',
    action,
    details
  };
  logs.unshift(entry);
  // Keep last 1,000 entries
  if (logs.length > 1000) logs.pop();
  setLocal(STORAGE_KEYS.AUDIT_LOGS, logs);
}

// Completely purges all transaction and payee records from local storage
export function clearAllDatabase() {
  localStorage.removeItem(STORAGE_KEYS.CHEQUES);
  localStorage.removeItem(STORAGE_KEYS.PAYEES);
  localStorage.removeItem(STORAGE_KEYS.AUDIT_LOGS);
  setLocal(STORAGE_KEYS.CHEQUES, []);
  setLocal(STORAGE_KEYS.PAYEES, []);
  setLocal(STORAGE_KEYS.AUDIT_LOGS, []);
}

// Cleans legacy test/sample data so system starts completely fresh with 0 cheques and 0 payees
export function seedSampleDataIfEmpty() {
  const isPurged = localStorage.getItem('cheque_manager_db_purged_v1');
  if (!isPurged) {
    clearAllDatabase();
    localStorage.setItem('cheque_manager_db_purged_v1', 'true');
    return;
  }
  const cheques = getCheques();
  const cleaned = cheques.filter(c => !c.id.startsWith('chk_sample_'));
  if (cleaned.length !== cheques.length) {
    setLocal(STORAGE_KEYS.CHEQUES, cleaned);
  }
  getPayees();
}

