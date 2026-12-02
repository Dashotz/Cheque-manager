/**
 * Cheque Register (History) View Controller
 * Shared lifecycle ledger table with Check No., Issued By, Edit action,
 * status filtering, search querying, and CSV export.
 */

import { getCheques, updateChequeStatus, clearCheques, getLastIssuedBy } from '../../services/storage.js';
import { showToast } from '../../components/toast/toast.js';
import { executePhysicalChequePrint } from '../../print/printEngine.js';

let activeStatusFilter = 'all';
let currentPage = 1;
let pageSize = 10;
let voidTooltipInitialized = false;
let navigateTo = () => {};
let getSession = () => null;
let onStatusChangeCallback = () => {};
let onEditChequeCallback = () => {};

const VALID_STATUSES = new Set(['draft', 'issued', 'printed', 'pdc', 'cleared', 'void']);

function safeStatus(status) {
  return VALID_STATUSES.has(status) ? status : 'issued';
}

function renderStatusBadgeHtml(cheque) {
  const st = safeStatus(cheque.status);
  if (st === 'void') {
    const reason = (cheque.voidReason || '').trim() || 'No cancellation reason recorded';
    return `<span class="badge-status status-void void-reason-trigger" tabindex="0" data-void-reason="${escapeHtml(reason)}" aria-label="Void reason: ${escapeHtml(reason)}">${st}<svg class="void-info-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg></span>`;
  }
  return `<span class="badge-status status-${st}">${st}</span>`;
}

function setupVoidReasonTooltip() {
  if (voidTooltipInitialized) return;
  voidTooltipInitialized = true;

  let tooltip = document.getElementById('voidReasonTooltip');
  if (!tooltip) {
    tooltip = document.createElement('div');
    tooltip.id = 'voidReasonTooltip';
    tooltip.className = 'void-reason-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.innerHTML = `<div class="void-reason-tooltip-label">Void Reason</div><div class="void-reason-tooltip-text"></div>`;
    document.body.appendChild(tooltip);
  }

  let activeTrigger = null;

  const hideTooltip = () => {
    activeTrigger = null;
    tooltip.classList.remove('visible');
  };

  const showTooltip = (trigger) => {
    const reason = trigger.getAttribute('data-void-reason');
    if (!reason) return;
    activeTrigger = trigger;

    const textEl = tooltip.querySelector('.void-reason-tooltip-text');
    if (textEl) textEl.textContent = reason;

    tooltip.classList.add('visible');

    const rect = trigger.getBoundingClientRect();
    const tipRect = tooltip.getBoundingClientRect();
    const margin = 8;

    let top = rect.top - tipRect.height - margin;
    if (top < margin) {
      top = rect.bottom + margin;
    }

    let left = rect.left + (rect.width / 2) - (tipRect.width / 2);
    const maxLeft = window.innerWidth - tipRect.width - margin;
    left = Math.max(margin, Math.min(left, maxLeft));

    tooltip.style.top = `${Math.round(top)}px`;
    tooltip.style.left = `${Math.round(left)}px`;
  };

  document.addEventListener('mouseover', (e) => {
    const trigger = e.target.closest?.('.void-reason-trigger[data-void-reason]');
    if (trigger) {
      showTooltip(trigger);
    } else if (activeTrigger) {
      hideTooltip();
    }
  });

  document.addEventListener('mouseout', (e) => {
    if (!activeTrigger) return;
    const related = e.relatedTarget;
    if (!related || !activeTrigger.contains(related)) {
      const nextTrigger = related?.closest?.('.void-reason-trigger[data-void-reason]');
      if (!nextTrigger) hideTooltip();
    }
  });

  document.addEventListener('focusin', (e) => {
    const trigger = e.target.closest?.('.void-reason-trigger[data-void-reason]');
    if (trigger) showTooltip(trigger);
  });

  document.addEventListener('focusout', (e) => {
    if (activeTrigger && e.target.closest?.('.void-reason-trigger[data-void-reason]') === activeTrigger) {
      hideTooltip();
    }
  });

  window.addEventListener('scroll', hideTooltip, true);
  window.addEventListener('resize', hideTooltip);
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
  const paginationBar = document.getElementById('historyPaginationBar');
  const paginationSummary = document.getElementById('paginationSummary');
  const paginationControls = document.getElementById('paginationControls');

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

  const numericSearch = searchTxt.replace(/[₱,\s]/g, '');

  // Filter
  const filtered = cheques.filter(c => {
    const matchStatus = activeStatusFilter === 'all' || c.status === activeStatusFilter;
    if (!matchStatus) return false;
    if (!searchTxt) return true;

    const issuer = (c.issuedBy || c.createdBy || '').toLowerCase();
    const checkNo = (c.checkNo || '').toLowerCase();
    const payee = (c.payee || '').toLowerCase();
    const dateStr = (c.date || '').toLowerCase();
    const statusStr = safeStatus(c.status).toLowerCase();
    const voidReason = (c.voidReason || '').toLowerCase();
    const remarks = (c.remarks || '').toLowerCase();
    const rawAmt = c.amount != null ? String(c.amount) : '';
    const formattedAmt = Number(c.amount) > 0
      ? Number(c.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).toLowerCase()
      : '';

    return checkNo.includes(searchTxt) ||
      payee.includes(searchTxt) ||
      issuer.includes(searchTxt) ||
      dateStr.includes(searchTxt) ||
      statusStr.includes(searchTxt) ||
      voidReason.includes(searchTxt) ||
      remarks.includes(searchTxt) ||
      rawAmt.includes(searchTxt) ||
      formattedAmt.includes(searchTxt) ||
      (numericSearch && rawAmt.includes(numericSearch));
  });

  if (filtered.length === 0) {
    if (emptyState) emptyState.style.display = 'block';
    if (paginationBar) paginationBar.style.display = 'none';
    return;
  }
  if (emptyState) emptyState.style.display = 'none';

  // Paginate
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;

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

    // Desktop Table Row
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

    // Mobile Card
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

  // Render Pagination Bar
  if (paginationBar) {
    paginationBar.style.display = 'flex';
  }
  if (paginationSummary) {
    paginationSummary.textContent = `Showing ${startIdx + 1}–${endIdx} of ${totalItems} cheque${totalItems === 1 ? '' : 's'}`;
  }
  if (paginationControls) {
    paginationControls.innerHTML = buildPaginationButtonsHtml(currentPage, totalPages);
  }
}

function buildPaginationButtonsHtml(page, totalPages) {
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
