/**
 * Cheque Register (History) View Controller
 * Lifecycle ledger table, status filtering, search querying, and CSV export.
 */

import { getCheques, updateChequeStatus, clearCheques } from '../../services/storage.js';
import { showToast } from '../../components/toast/toast.js';
import { executePhysicalChequePrint } from '../../print/printEngine.js';

let activeStatusFilter = 'all';
let navigateTo = () => {};
let getSession = () => null;
let onStatusChangeCallback = () => {};

export function setupRegister(navigator, sessionGetter, onStatusChanged) {
  if (navigator) navigateTo = navigator;
  if (sessionGetter) getSession = sessionGetter;
  if (onStatusChanged) onStatusChangeCallback = onStatusChanged;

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
    const confirmed = window.confirm(`Clear all ${all.length} cheque record(s) from the register ledger? This will reset the history to a clean state.`);
    if (confirmed) {
      clearCheques();
      renderHistoryView();
      if (onStatusChangeCallback) onStatusChangeCallback();
      showToast('Cheque register history cleared', 'success');
    }
  });

  // Attach global action helpers for dynamically rendered action buttons
  window.reprintChequeRecord = function(id) {
    const chk = getCheques().find(c => c.id === id);
    if (chk) {
      executePhysicalChequePrint(chk);
      showToast(`Cheque for "${chk.payee}" sent to printer`, 'info');
    }
  };

  window.markChequeCleared = function(id) {
    const chk = getCheques().find(c => c.id === id);
    if (chk) {
      const session = getSession();
      updateChequeStatus(id, 'cleared', '', session ? session.fullName : 'Operator');
      renderHistoryView();
      if (onStatusChangeCallback) onStatusChangeCallback();
      showToast(`Cheque for "${chk.payee}" marked CLEARED`, 'success');
    }
  };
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
    const matchSearch = !searchTxt || 
      c.payee.toLowerCase().includes(searchTxt) ||
      (c.date && c.date.includes(searchTxt)) ||
      c.amount.toString().includes(searchTxt);
    return matchStatus && matchSearch;
  });

  if (filtered.length === 0) {
    if (emptyState) emptyState.style.display = 'block';
    return;
  }
  if (emptyState) emptyState.style.display = 'none';

  const fmt = (n) => '₱' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  filtered.forEach(c => {
    // Desktop Table Row
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="mono">${c.date}</td>
      <td style="font-weight: 600;">${c.payee}</td>
      <td class="text-right mono" style="font-weight: 700;">${fmt(c.amount)}</td>
      <td>${c.isCrossed ? '<span class="badge-status status-issued">// YES //</span>' : '<span class="text-muted">No</span>'}</td>
      <td><span class="badge-status status-${c.status}">${c.status}</span></td>
      <td class="text-right">
        <div class="table-action-btns">
          <button class="btn-micro" title="Reprint Cheque" onclick="window.reprintChequeRecord('${c.id}')">Print</button>
          ${c.status !== 'cleared' && c.status !== 'void' ? `<button class="btn-micro" onclick="window.markChequeCleared('${c.id}')">Clear</button>` : ''}
          ${c.status !== 'void' ? `<button class="btn-micro" style="color: #F87171;" onclick="window.openVoidChequeModal('${c.id}', '${c.payee.replace(/'/g, "\\'")}')">Void</button>` : ''}
        </div>
      </td>
    `;
    tbody.appendChild(tr);

    // Mobile Card
    const card = document.createElement('div');
    card.className = 'mobile-cheque-card';
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="mono text-muted">${c.date}</span>
        <span class="badge-status status-${c.status}">${c.status}</span>
      </div>
      <div style="font-weight: 700; font-size: 15px;">${c.payee}</div>
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="text-muted" style="font-size: 12px;">${c.isCrossed ? '// Crossed //' : 'Standard'}</span>
        <span class="mono" style="font-weight: 800; font-size: 15px;">${fmt(c.amount)}</span>
      </div>
      <div style="display: flex; gap: 8px; justify-content: flex-end; margin-top: 6px;">
        <button class="btn-micro" onclick="window.reprintChequeRecord('${c.id}')">Reprint</button>
        ${c.status !== 'cleared' && c.status !== 'void' ? `<button class="btn-micro" onclick="window.markChequeCleared('${c.id}')">Clear</button>` : ''}
        ${c.status !== 'void' ? `<button class="btn-micro" style="color: #F87171;" onclick="window.openVoidChequeModal('${c.id}', '${c.payee.replace(/'/g, "\\'")}')">Void</button>` : ''}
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

  let csv = 'Date,Payee,Amount,Status,Crossed,Remarks,VoidReason,CreatedAt\n';
  cheques.forEach(c => {
    const row = [
      `"${c.date}"`,
      `"${c.payee.replace(/"/g, '""')}"`,
      c.amount,
      `"${c.status}"`,
      c.isCrossed ? 'YES' : 'NO',
      `"${(c.remarks || '').replace(/"/g, '""')}"`,
      `"${(c.voidReason || '').replace(/"/g, '""')}"`,
      `"${c.createdAt}"`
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
