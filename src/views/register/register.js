/**
 * Cheque Register (History) View Controller
 * Shared lifecycle ledger table with Check No., Issued By, Edit action,
 * status filtering, search querying, and CSV export.
 */

import { getCheques, updateChequeStatus, clearCheques, getLastIssuedBy } from '../../services/storage.js';
import { showToast } from '../../components/toast/toast.js';
import { executePhysicalChequePrint } from '../../print/printEngine.js';

let activeStatusFilter = 'all';
let navigateTo = () => {};
let getSession = () => null;
let onStatusChangeCallback = () => {};
let onEditChequeCallback = () => {};

const VALID_STATUSES = new Set(['draft', 'issued', 'printed', 'pdc', 'cleared', 'void']);

function safeStatus(status) {
  return VALID_STATUSES.has(status) ? status : 'issued';
}

function csvSafe(val) {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function setupRegister(navigator, sessionGetter, onStatusChanged, onEditCheque) {
  if (navigator) navigateTo = navigator;
  if (sessionGetter) getSession = sessionGetter;
  if (onStatusChanged) onStatusChangeCallback = onStatusChanged;
  if (onEditCheque) onEditChequeCallback = onEditCheque;

  document.getElementById('inputSearchCheques')?.addEventListener('input', renderHistoryView);

  document.querySelectorAll('.status-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.status-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeStatusFilter = tab.dataset.status;
      renderHistoryView();
    });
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

  // Attach global action helpers for dynamically rendered action buttons
  window.editChequeRecord = function(id) {
    if (typeof onEditChequeCallback === 'function') {
      onEditChequeCallback(id);
    }
  };

  window.reprintChequeRecord = function(id) {
    const chk = getCheques().find(c => c.id === id);
    if (chk) {
      executePhysicalChequePrint(chk);
      const label = chk.checkNo ? `#${chk.checkNo}` : (chk.payee || 'Cheque');
      showToast(`Cheque ${label} sent to printer`, 'info');
    }
  };

  window.markChequeCleared = function(id) {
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

  // Delegated click handler for desktop table & mobile cards (eliminates inline onclick XSS sinks)
  const handleRowActionClick = (e) => {
    const btn = e.target.closest('button[data-action][data-id]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    if (!id) return;

    if (action === 'edit') {
      window.editChequeRecord(id);
    } else if (action === 'print') {
      window.reprintChequeRecord(id);
    } else if (action === 'clear') {
      window.markChequeCleared(id);
    } else if (action === 'void') {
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
  const searchTxt = searchInput ? searchInput.value.toLowerCase().trim() : '';
  const tbody = document.getElementById('chequeTableBody');
  const mobileContainer = document.getElementById('chequeMobileCards');
  const emptyState = document.getElementById('historyEmptyState');

  if (!tbody || !mobileContainer) return;

  tbody.innerHTML = '';
  mobileContainer.innerHTML = '';

  // Update count pills
  const counts = { all: cheques.length, issued: 0, printed: 0, pdc: 0, cleared: 0, void: 0 };
  cheques.forEach(c => {
    if (counts[c.status] !== undefined) counts[c.status]++;
  });

  const setCnt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setCnt('cntAll', counts.all);
  setCnt('cntIssued', counts.issued);
  setCnt('cntPrinted', counts.printed);
  setCnt('cntPdc', counts.pdc);
  setCnt('cntCleared', counts.cleared);
  setCnt('cntVoid', counts.void);

  const navCnt = document.getElementById('navChequeCount');
  if (navCnt) navCnt.textContent = counts.all;

  // Filter
  const filtered = cheques.filter(c => {
    const matchStatus = activeStatusFilter === 'all' || c.status === activeStatusFilter;
    const issuer = (c.issuedBy || c.createdBy || '').toLowerCase();
    const checkNo = (c.checkNo || '').toLowerCase();
    const payee = (c.payee || '').toLowerCase();
    const matchSearch = !searchTxt ||
      checkNo.includes(searchTxt) ||
      payee.includes(searchTxt) ||
      issuer.includes(searchTxt) ||
      (c.date && c.date.includes(searchTxt)) ||
      String(c.amount || '').includes(searchTxt);
    return matchStatus && matchSearch;
  });

  if (filtered.length === 0) {
    if (emptyState) emptyState.style.display = 'block';
    return;
  }
  if (emptyState) emptyState.style.display = 'none';

  const fmt = (n) => {
    const num = Number(n);
    if (!num || num <= 0) return '—';
    return '₱' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  filtered.forEach(c => {
    const checkNoDisplay = c.checkNo ? escapeHtml(c.checkNo) : '<span class="text-muted">—</span>';
    const dateDisplay = c.date ? escapeHtml(c.date) : '<span class="text-muted">—</span>';
    const payeeDisplay = c.payee ? escapeHtml(c.payee) : '<span class="text-muted">(No Payee)</span>';
    const issuedByDisplay = escapeHtml(c.issuedBy || c.createdBy || 'Operator');
    const st = safeStatus(c.status);
    const idAttr = escapeHtml(c.id);

    // Desktop Table Row
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="mono" style="font-weight: 600;">${checkNoDisplay}</td>
      <td class="mono">${dateDisplay}</td>
      <td style="font-weight: 600;">${payeeDisplay}</td>
      <td class="text-right mono" style="font-weight: 700;">${fmt(c.amount)}</td>
      <td><span class="issuer-chip">${issuedByDisplay}</span></td>
      <td>${c.isCrossed ? '<span class="badge-status status-issued">// YES //</span>' : '<span class="text-muted">No</span>'}</td>
      <td><span class="badge-status status-${st}">${st}</span></td>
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

    // Mobile Card
    const card = document.createElement('div');
    card.className = 'mobile-cheque-card';
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="mono text-muted">${c.checkNo ? `#${escapeHtml(c.checkNo)} • ` : ''}${c.date ? escapeHtml(c.date) : 'No Date'}</span>
        <span class="badge-status status-${st}">${st}</span>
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
