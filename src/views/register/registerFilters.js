/**
 * Cheque Register Filtering & Pagination Helpers
 * Pure/DOM-light logic for multi-field filtering, dropdown population, and page controls.
 */

import { safeStatus } from './voidTooltip.js';

export function toLocalYmd(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function populateSelectOptions(selectEl, values, defaultLabel, currentValue) {
  if (!selectEl) return 'all';
  const sorted = [...values].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  selectEl.innerHTML = '';

  const defaultOpt = document.createElement('option');
  defaultOpt.value = 'all';
  defaultOpt.textContent = defaultLabel;
  selectEl.appendChild(defaultOpt);

  sorted.forEach(val => {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = val;
    selectEl.appendChild(opt);
  });

  if (currentValue !== 'all' && sorted.includes(currentValue)) {
    selectEl.value = currentValue;
    return currentValue;
  }
  selectEl.value = 'all';
  return 'all';
}

export function filterCheques(cheques, criteria) {
  const {
    status = 'all',
    date = '',
    issuer = 'all',
    payee = 'all',
    crossed = 'all',
    search = ''
  } = criteria;

  const searchTxt = (search || '').toLowerCase().trim();
  const numericSearch = searchTxt.replace(/[₱,\s]/g, '');

  return cheques.filter(c => {
    if (status !== 'all' && c.status !== status) return false;

    if (date) {
      const chequeDate = (c.date || '').trim();
      const matchDate = chequeDate
        ? chequeDate === date
        : toLocalYmd(c.createdAt) === date;
      if (!matchDate) return false;
    }

    if (issuer !== 'all') {
      const issuerVal = (c.issuedBy || c.createdBy || 'Operator').trim() || 'Operator';
      if (issuerVal !== issuer) return false;
    }

    if (payee !== 'all') {
      const payeeVal = (c.payee || '').trim();
      if (payeeVal !== payee) return false;
    }

    if (crossed === 'yes' && !c.isCrossed) return false;
    if (crossed === 'no' && c.isCrossed) return false;

    if (!searchTxt) return true;

    const issuerLower = (c.issuedBy || c.createdBy || '').toLowerCase();
    const checkNo = (c.checkNo || '').toLowerCase();
    const payeeLower = (c.payee || '').toLowerCase();
    const dateStr = (c.date || '').toLowerCase();
    const statusStr = safeStatus(c.status).toLowerCase();
    const voidReason = (c.voidReason || '').toLowerCase();
    const remarks = (c.remarks || '').toLowerCase();
    const rawAmt = c.amount != null ? String(c.amount) : '';
    const formattedAmt = Number(c.amount) > 0
      ? Number(c.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).toLowerCase()
      : '';

    return checkNo.includes(searchTxt) ||
      payeeLower.includes(searchTxt) ||
      issuerLower.includes(searchTxt) ||
      dateStr.includes(searchTxt) ||
      statusStr.includes(searchTxt) ||
      voidReason.includes(searchTxt) ||
      remarks.includes(searchTxt) ||
      rawAmt.includes(searchTxt) ||
      formattedAmt.includes(searchTxt) ||
      (numericSearch && rawAmt.includes(numericSearch));
  });
}

export function buildPaginationButtonsHtml(page, totalPages) {
  const pages = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push('...');
    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (page < totalPages - 2) pages.push('...');
    pages.push(totalPages);
  }

  let html = `<button type="button" class="page-btn" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Previous page">Prev</button>`;
  pages.forEach(p => {
    if (p === '...') {
      html += `<span class="page-ellipsis" aria-hidden="true">…</span>`;
    } else {
      html += `<button type="button" class="page-btn${p === page ? ' active' : ''}" data-page="${p}" ${p === page ? 'aria-current="page"' : ''}>${p}</button>`;
    }
  });
  html += `<button type="button" class="page-btn" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''} aria-label="Next page">Next</button>`;
  return html;
}

