/**
 * Server-side Payload Validation & Sanitization for Cheque Manager LAN API
 * Enforces field whitelists, length limits, numeric bounds, and valid enums
 * independently of frontend validation.
 */

const VALID_STATUSES = new Set(['draft', 'issued', 'printed', 'pdc', 'cleared', 'void']);
const VALID_CROSS_STYLES = new Set(['', 'account-payee', 'lines-only']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function clampString(val, maxLen) {
  if (val === undefined || val === null) return '';
  return String(val).trim().slice(0, maxLen);
}

function clampAmount(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(Math.round(num * 100) / 100, 999999999.99);
}

function sanitizeStatus(status, fallback = 'issued') {
  return VALID_STATUSES.has(status) ? status : fallback;
}

function sanitizeDate(val) {
  const s = clampString(val, 20);
  return DATE_RE.test(s) ? s : '';
}

function sanitizePrintFields(pf, fallback) {
  const base = fallback || { checkNo: true, date: true, payee: true, amount: true };
  if (!pf || typeof pf !== 'object') return { ...base };
  return {
    checkNo: pf.checkNo !== undefined ? pf.checkNo !== false : base.checkNo !== false,
    date: pf.date !== undefined ? pf.date !== false : base.date !== false,
    payee: pf.payee !== undefined ? pf.payee !== false : base.payee !== false,
    amount: pf.amount !== undefined ? pf.amount !== false : base.amount !== false
  };
}

function sanitizeNewCheque(body) {
  const now = new Date().toISOString();
  const safeBody = body && typeof body === 'object' ? body : {};
  const issuer = clampString(safeBody.issuedBy || safeBody.createdBy, 80) || 'Operator';
  const status = sanitizeStatus(safeBody.status, 'issued');
  const isCrossed = Boolean(safeBody.isCrossed);
  const rawCrossStyle = clampString(safeBody.crossStyle, 30);
  const crossStyle = VALID_CROSS_STYLES.has(rawCrossStyle)
    ? (isCrossed ? (rawCrossStyle || 'account-payee') : '')
    : (isCrossed ? 'account-payee' : '');

  return {
    id: clampString(safeBody.id, 64) || ('chk_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7)),
    accountId: clampString(safeBody.accountId, 64) || 'acc_primary',
    checkNo: clampString(safeBody.checkNo, 40),
    date: sanitizeDate(safeBody.date),
    payee: clampString(safeBody.payee, 160).toUpperCase(),
    amount: clampAmount(safeBody.amount),
    amountInWords: clampString(safeBody.amountInWords, 300),
    issuedBy: issuer,
    printFields: sanitizePrintFields(safeBody.printFields),
    isCrossed,
    crossStyle,
    status,
    remarks: clampString(safeBody.remarks, 500),
    voidReason: '',
    createdAt: clampString(safeBody.createdAt, 40) || now,
    updatedAt: now,
    createdBy: issuer,
    updatedBy: issuer,
    printedAt: status === 'printed' ? now : (safeBody.printedAt ? clampString(safeBody.printedAt, 40) : null)
  };
}

function sanitizeChequeUpdate(existing, body) {
  const now = new Date().toISOString();
  const safeBody = body && typeof body === 'object' ? body : {};
  const issuer = clampString(safeBody.issuedBy || existing.issuedBy || safeBody.updatedBy, 80) || 'Operator';
  const status = safeBody.status !== undefined
    ? sanitizeStatus(safeBody.status, existing.status)
    : existing.status;
  const isCrossed = safeBody.isCrossed !== undefined ? Boolean(safeBody.isCrossed) : Boolean(existing.isCrossed);
  const rawCrossStyle = safeBody.crossStyle !== undefined
    ? clampString(safeBody.crossStyle, 30)
    : (existing.crossStyle || '');
  const crossStyle = VALID_CROSS_STYLES.has(rawCrossStyle)
    ? (isCrossed ? (rawCrossStyle || 'account-payee') : '')
    : (isCrossed ? 'account-payee' : '');

  return {
    ...existing,
    id: existing.id,
    accountId: safeBody.accountId !== undefined ? clampString(safeBody.accountId, 64) || 'acc_primary' : existing.accountId,
    checkNo: safeBody.checkNo !== undefined ? clampString(safeBody.checkNo, 40) : (existing.checkNo || ''),
    date: safeBody.date !== undefined ? sanitizeDate(safeBody.date) : (existing.date || ''),
    payee: safeBody.payee !== undefined ? clampString(safeBody.payee, 160).toUpperCase() : existing.payee,
    amount: safeBody.amount !== undefined ? clampAmount(safeBody.amount) : existing.amount,
    amountInWords: safeBody.amountInWords !== undefined ? clampString(safeBody.amountInWords, 300) : (existing.amountInWords || ''),
    issuedBy: issuer,
    printFields: sanitizePrintFields(safeBody.printFields, existing.printFields),
    isCrossed,
    crossStyle,
    status,
    remarks: safeBody.remarks !== undefined ? clampString(safeBody.remarks, 500) : (existing.remarks || ''),
    voidReason: safeBody.voidReason !== undefined ? clampString(safeBody.voidReason, 300) : (existing.voidReason || ''),
    updatedAt: now,
    updatedBy: issuer,
    printedAt: status === 'printed'
      ? now
      : (safeBody.printedAt !== undefined ? (safeBody.printedAt ? clampString(safeBody.printedAt, 40) : null) : existing.printedAt)
  };
}

function sanitizeBankAccount(body) {
  const safeBody = body && typeof body === 'object' ? body : {};
  return {
    id: clampString(safeBody.id, 64) || 'acc_primary',
    bankName: clampString(safeBody.bankName, 120) || '[ BANK NAME ]',
    accountName: clampString(safeBody.accountName, 160) || '[ ACCOUNT HOLDER NAME ]',
    accountNumber: clampString(safeBody.accountNumber, 64) || '[ 000000000000 ]',
    branch: clampString(safeBody.branch, 200) || '[ BRANCH / ADDRESS ]',
    brstn: clampString(safeBody.brstn, 40) || '[ ---------- ]',
    isDefault: Boolean(safeBody.isDefault)
  };
}

function safeDecodeParam(raw) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

module.exports = {
  VALID_STATUSES,
  clampString,
  sanitizeStatus,
  sanitizeNewCheque,
  sanitizeChequeUpdate,
  sanitizeBankAccount,
  safeDecodeParam
};

