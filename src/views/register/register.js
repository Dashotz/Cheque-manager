/**
 * Cheque Register (History) View Controller
 * Shared lifecycle ledger table with Check No., Issued By, Edit action,
 * multi-field filtering, search querying, pagination, and CSV export.
 */

import { getCheques, updateChequeStatus, clearCheques, getLastIssuedBy } from '../../services/storage.js';
import { showToast } from '../../components/toast/toast.js';
import { executePhysicalChequePrint } from '../../print/printEngine.js';
import { safeStatus, escapeHtml, renderStatusBadgeHtml, setupVoidReasonTooltip } from './voidTooltip.js';
import { populateSelectOptions, filterCheques, buildPaginationButtonsHtml } from './registerFilters.js';

let activeStatusFilter = 'all';
let activeDateFilter = '';
let activeIssuerFilter = 'all';
let activePayeeFilter = 'all';
let activeCrossedFilter = 'all';
let currentPage = 1;
let pageSize = 10;

let navigateTo = () => {};
let getSession = () => null;
let onStatusChangeCallback = () => {};
let onEditChequeCallback = () => {};

function csvSafe(val) {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

export function setupRegister(navigator, sessionGetter, onStatusChanged, onEditCheque) {
  if (navigator) navigateTo = navigator;
  if (sessionGetter) getSession = sessionGetter;
  if (onStatusChanged) onStatusChangeCallback = onStatusChanged;
  if (onEditCheque) onEditChequeCallback = onEditCheque;

  setupVoidReasonTooltip();

  const searchInput = document.getElementById('inputSearchCheques');
  const clearSearchBtn = document.getElementById('btnClearSearch');

  const syncClearBtn = () => {
    if (clearSearchBtn && searchInput) {
      clearSearchBtn.style.display = searchInput.value.length > 0 ? 'inline-flex' : 'none';
    }
  };

  searchInput?.addEventListener('input', () => {
    currentPage = 1;
    syncClearBtn();
    renderHistoryView();
  });

  clearSearchBtn?.addEventListener('click', () => {
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    currentPage = 1;
    syncClearBtn();
    renderHistoryView();
  });

  document.querySelectorAll('.status-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.status-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeStatusFilter = tab.dataset.status;
      currentPage = 1;
      renderHistoryView();
    });
  });

  document.getElementById('filterChequeDate')?.addEventListener('change', (e) => {
    activeDateFilter = e.target.value || '';
    currentPage = 1;
    renderHistoryView();
  });

  document.getElementById('filterIssuedBy')?.addEventListener('change', (e) => {
    activeIssuerFilter = e.target.value || 'all';
    currentPage = 1;
    renderHistoryView();
  });

  document.getElementById('filterPayee')?.addEventListener('change', (e) => {
    activePayeeFilter = e.target.value || 'all';
    currentPage = 1;
    renderHistoryView();
  });

  document.getElementById('filterCrossed')?.addEventListener('change', (e) => {
    activeCrossedFilter = e.target.value || 'all';
    currentPage = 1;
    renderHistoryView();
  });

  document.getElementById('btnClearFilters')?.addEventListener('click', () => {
    activeStatusFilter = 'all';
    activeDateFilter = '';
    activeIssuerFilter = 'all';
    activePayeeFilter = 'all';
    activeCrossedFilter = 'all';
    currentPage = 1;

    if (searchInput) searchInput.value = '';
    syncClearBtn();

    const dateEl = document.getElementById('filterChequeDate');
    const issuerEl = document.getElementById('filterIssuedBy');
    const payeeEl = document.getElementById('filterPayee');
    const crossedEl = document.getElementById('filterCrossed');
    if (dateEl) dateEl.value = '';
    if (issuerEl) issuerEl.value = 'all';
    if (payeeEl) payeeEl.value = 'all';
    if (crossedEl) crossedEl.value = 'all';

    document.querySelectorAll('.status-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.status === 'all');
    });

    renderHistoryView();
  });

  document.getElementById('selectPageSize')?.addEventListener('change', (e) => {
    const nextSize = Number(e.target.value);
    if (nextSize > 0) {
      pageSize = nextSize;
      currentPage = 1;
      renderHistoryView();
    }
  });

  document.getElementById('paginationControls')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-page]');
    if (!btn || btn.disabled) return;
    const targetPage = Number(btn.dataset.page);
    if (!isNaN(targetPage) && targetPage >= 1 && targetPage !== currentPage) {
      currentPage = targetPage;
      renderHistoryView();
    }
  });

  document.getElementById('btnExportCsv')?.addEventListener('click', exportChequesCsv);

  document.getElementById('btnRegisterNewCheque')?.addEventListener('click', () => {
    navigateTo('new-cheque');
  });

  document.getElementById('btnClearHistory')?.addEventListener('click', () => {
    const all = getCheques();
    if (all.length === 0) {
      showToast('Cheque register is already empty', 'info');
      return;
    }
    const confirmed = window.confirm(`Clear all ${all.length} cheque record(s) from the shared register ledger? This will reset the history for all connected PCs.`);
    if (confirmed) {
      const actor = getLastIssuedBy() || getSession()?.fullName || 'Operator';
      clearCheques(actor);
      renderHistoryView();
      if (onStatusChangeCallback) onStatusChangeCallback();
      showToast('Cheque register history cleared', 'success');
    }
  });

  window.editChequeRecord = (id) => {
    if (typeof onEditChequeCallback === 'function') onEditChequeCallback(id);
  };

  window.reprintChequeRecord = (id) => {
    const chk = getCheques().find(c => c.id === id);
    if (chk) {
      executePhysicalChequePrint(chk);
      const label = chk.checkNo ? `#${chk.checkNo}` : (chk.payee || 'Cheque');
      showToast(`Cheque ${label} sent to printer`, 'info');
    }
  };

  window.markChequeCleared = (id) => {
    const chk = getCheques().find(c => c.id === id);
    if (chk) {
      const actor = getLastIssuedBy() || getSession()?.fullName || 'Operator';
      updateChequeStatus(id, 'cleared', '', actor);
      renderHistoryView();
      if (onStatusChangeCallback) onStatusChangeCallback();
      const label = chk.checkNo ? `#${chk.checkNo}` : (chk.payee || 'Cheque');
      showToast(`Cheque ${label} marked CLEARED`, 'success');
    }
  };

  const handleRowActionClick = (e) => {
    const btn = e.target.closest('button[data-action][data-id]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (!id) return;

    if (action === 'edit') window.editChequeRecord(id);
    else if (action === 'print') window.reprintChequeRecord(id);
    else if (action === 'clear') window.markChequeCleared(id);
    else if (action === 'void') {
      const chk = getCheques().find(c => c.id === id);
      const label = chk ? (chk.payee || chk.checkNo || 'this cheque') : 'this cheque';
      if (typeof window.openVoidChequeModal === 'function') {
        window.openVoidChequeModal(id, label);
      }
    }
  };
  document.getElementById('chequeTableBody')?.addEventListener('click', handleRowActionClick);
  document.getElementById('chequeMobileCards')?.addEventListener('click', handleRowActionClick);
}

export function renderHistoryView() {
  const cheques = getCheques();
  const searchInput = document.getElementById('inputSearchCheques');
  const searchTxt = searchInput ? searchInput.value.trim() : '';
  const tbody = document.getElementById('chequeTableBody');
  const mobileContainer = document.getElementById('chequeMobileCards');
  const emptyState = document.getElementById('historyEmptyState');
  const paginationBar = document.getElementById('historyPaginationBar');
  const paginationSummary = document.getElementById('paginationSummary');
  const paginationControls = document.getElementById('paginationControls');

  if (!tbody || !mobileContainer) return;

  tbody.innerHTML = '';
  mobileContainer.innerHTML = '';

  const issuerSet = new Set();
  const payeeSet = new Set();
  const counts = { all: cheques.length, issued: 0, printed: 0, pdc: 0, cleared: 0, void: 0 };

  cheques.forEach(c => {
    if (counts[c.status] !== undefined) counts[c.status]++;
    issuerSet.add((c.issuedBy || c.createdBy || 'Operator').trim() || 'Operator');
    const payeeVal = (c.payee || '').trim();
    if (payeeVal) payeeSet.add(payeeVal);
  });

  activeIssuerFilter = populateSelectOptions(document.getElementById('filterIssuedBy'), issuerSet, 'All Issuers', activeIssuerFilter);
  activePayeeFilter = populateSelectOptions(document.getElementById('filterPayee'), payeeSet, 'All Payees', activePayeeFilter);

  const clearFiltersBtn = document.getElementById('btnClearFilters');
  if (clearFiltersBtn) {
    const hasActive = Boolean(
      activeDateFilter ||
      activeIssuerFilter !== 'all' ||
      activePayeeFilter !== 'all' ||
      activeCrossedFilter !== 'all' ||
      activeStatusFilter !== 'all' ||
      searchTxt
    );
    clearFiltersBtn.style.display = hasActive ? 'inline-flex' : 'none';
  }

  const setCnt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setCnt('cntAll', counts.all);
  setCnt('cntIssued', counts.issued);
  setCnt('cntPrinted', counts.printed);
  setCnt('cntPdc', counts.pdc);
  setCnt('cntCleared', counts.cleared);
  setCnt('cntVoid', counts.void);
  setCnt('navChequeCount', counts.all);

  const filtered = filterCheques(cheques, {
    status: activeStatusFilter,
    date: activeDateFilter,
    issuer: activeIssuerFilter,
    payee: activePayeeFilter,
    crossed: activeCrossedFilter,
    search: searchTxt
  });

  if (filtered.length === 0) {
    if (emptyState) emptyState.style.display = 'block';
    if (paginationBar) paginationBar.style.display = 'none';
    return;
  }
  if (emptyState) emptyState.style.display = 'none';

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  currentPage = Math.min(Math.max(1, currentPage), totalPages);

  const startIdx = (currentPage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, totalItems);
  const pageItems = filtered.slice(startIdx, endIdx);

  const fmt = (n) => {
    const num = Number(n);
    if (!num || num <= 0) return '—';
    return '₱' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  pageItems.forEach(c => {
    const checkNoDisplay = c.checkNo ? escapeHtml(c.checkNo) : '<span class="text-muted">—</span>';
    const dateDisplay = c.date ? escapeHtml(c.date) : '<span class="text-muted">—</span>';
    const payeeDisplay = c.payee ? escapeHtml(c.payee) : '<span class="text-muted">(No Payee)</span>';
    const issuedByDisplay = escapeHtml(c.issuedBy || c.createdBy || 'Operator');
    const st = safeStatus(c.status);
    const statusBadgeHtml = renderStatusBadgeHtml(c);
    const idAttr = escapeHtml(c.id);

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="mono" style="font-weight: 600;">${checkNoDisplay}</td>
      <td class="mono">${dateDisplay}</td>
      <td style="font-weight: 600;">${payeeDisplay}</td>
      <td class="text-right mono" style="font-weight: 700;">${fmt(c.amount)}</td>
      <td><span class="issuer-chip">${issuedByDisplay}</span></td>
      <td>${c.isCrossed ? '<span class="badge-status status-issued">// YES //</span>' : '<span class="text-muted">No</span>'}</td>
      <td>${statusBadgeHtml}</td>
      <td class="text-right">
        <div class="table-action-btns">
          ${st !== 'void' ? `<button class="btn-micro btn-edit-row" title="Edit Cheque" data-action="edit" data-id="${idAttr}">Edit</button>` : ''}
          <button class="btn-micro" title="Reprint Cheque" data-action="print" data-id="${idAttr}">Print</button>
          ${st !== 'cleared' && st !== 'void' ? `<button class="btn-micro" data-action="clear" data-id="${idAttr}">Clear</button>` : ''}
          ${st !== 'void' ? `<button class="btn-micro" style="color: #F87171;" data-action="void" data-id="${idAttr}">Void</button>` : ''}
        </div>
      </td>
    `;
    tbody.appendChild(tr);

    const card = document.createElement('div');
    card.className = 'mobile-cheque-card';
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="mono text-muted">${c.checkNo ? `#${escapeHtml(c.checkNo)} • ` : ''}${c.date ? escapeHtml(c.date) : 'No Date'}</span>
        ${statusBadgeHtml}
      </div>
      <div style="font-weight: 700; font-size: 15px;">${payeeDisplay}</div>
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="text-muted" style="font-size: 12px;">By: <strong>${issuedByDisplay}</strong> • ${c.isCrossed ? '// Crossed //' : 'Standard'}</span>
        <span class="mono" style="font-weight: 800; font-size: 15px;">${fmt(c.amount)}</span>
      </div>
      <div style="display: flex; gap: 8px; justify-content: flex-end; margin-top: 6px; flex-wrap: wrap;">
        ${st !== 'void' ? `<button class="btn-micro btn-edit-row" data-action="edit" data-id="${idAttr}">Edit</button>` : ''}
        <button class="btn-micro" data-action="print" data-id="${idAttr}">Reprint</button>
        ${st !== 'cleared' && st !== 'void' ? `<button class="btn-micro" data-action="clear" data-id="${idAttr}">Clear</button>` : ''}
        ${st !== 'void' ? `<button class="btn-micro" style="color: #F87171;" data-action="void" data-id="${idAttr}">Void</button>` : ''}
      </div>
    `;
    mobileContainer.appendChild(card);
  });

  if (paginationBar) paginationBar.style.display = 'flex';
  if (paginationSummary) {
    paginationSummary.textContent = `Showing ${startIdx + 1}–${endIdx} of ${totalItems} cheque${totalItems === 1 ? '' : 's'}`;
  }
  if (paginationControls) {
    paginationControls.innerHTML = buildPaginationButtonsHtml(currentPage, totalPages);
  }
}

export function exportChequesCsv() {
  const cheques = getCheques();
  if (cheques.length === 0) {
    showToast('No cheques to export', 'error');
    return;
  }

  let csv = 'CheckNo,Date,Payee,Amount,IssuedBy,Status,Crossed,Remarks,VoidReason,CreatedAt\n';
  cheques.forEach(c => {
    const row = [
      csvSafe(c.checkNo || ''),
      csvSafe(c.date || ''),
      csvSafe(c.payee || ''),
      c.amount || 0,
      csvSafe(c.issuedBy || c.createdBy || 'Operator'),
      csvSafe(safeStatus(c.status)),
      c.isCrossed ? 'YES' : 'NO',
      csvSafe(c.remarks || ''),
      csvSafe(c.voidReason || ''),
      csvSafe(c.createdAt || '')
    ];
    csv += row.join(',') + '\n';
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cheque_register_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Cheque register exported to CSV', 'success');
}
