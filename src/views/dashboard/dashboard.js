/**
 * Dashboard View Controller
 * Computes monthly totals, cleared and PDC disbursements, Recent Activity with Check No. & Issued By,
 * PDC Maturity Radar, and Issued By team breakdown.
 */

import { getCheques } from '../../services/storage.js';

let navigateTo = (viewName) => {};

const VALID_STATUSES = new Set(['draft', 'issued', 'printed', 'pdc', 'cleared', 'void']);

function safeStatus(status) {
  return VALID_STATUSES.has(status) ? status : 'issued';
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function setupDashboard(navigator) {
  if (navigator) navigateTo = navigator;

  document.getElementById('btnDashNewCheque')?.addEventListener('click', () => {
    navigateTo('new-cheque');
  });

  document.getElementById('btnViewAllHistory')?.addEventListener('click', () => {
    navigateTo('history');
  });

  document.getElementById('dashPdcRadarList')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action="clear"][data-id]');
    if (btn && typeof window.markChequeCleared === 'function') {
      window.markChequeCleared(btn.dataset.id);
    }
  });
}

export function renderDashboardView() {
  const cheques = getCheques();
  const now = new Date();
  const currentMonth = now.toISOString().substring(0, 7); // YYYY-MM

  let monthDisbursed = 0;
  let monthCount = 0;
  let pdcTotal = 0;
  let pdcCount = 0;
  let clearedTotal = 0;
  let clearedCount = 0;
  let voidCount = 0;
  let voidTotal = 0;

  const issuerMap = new Map();

  cheques.forEach(c => {
    const isThisMonth = c.date
      ? c.date.startsWith(currentMonth)
      : (c.createdAt && c.createdAt.startsWith(currentMonth));
    const amt = Number(c.amount) || 0;

    if (c.status === 'cleared') {
      clearedTotal += amt;
      clearedCount++;
      if (isThisMonth) { monthDisbursed += amt; monthCount++; }
    } else if (c.status === 'printed' || c.status === 'issued') {
      if (isThisMonth) { monthDisbursed += amt; monthCount++; }
    } else if (c.status === 'pdc') {
      pdcTotal += amt;
      pdcCount++;
    } else if (c.status === 'void') {
      voidCount++;
      voidTotal += amt;
    }

    // Track per-issuer stats (exclude voided from total amount, still count issued)
    const issuer = (c.issuedBy || c.createdBy || 'Operator').trim() || 'Operator';
    if (!issuerMap.has(issuer)) {
      issuerMap.set(issuer, { name: issuer, count: 0, totalAmount: 0, voidCount: 0 });
    }
    const stat = issuerMap.get(issuer);
    stat.count++;
    if (c.status === 'void') {
      stat.voidCount++;
    } else {
      stat.totalAmount += amt;
    }
  });

  const fmt = (n) => '₱' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const elMonthDisbursed = document.getElementById('kpiMonthDisbursed');
  if (elMonthDisbursed) elMonthDisbursed.textContent = fmt(monthDisbursed);

  const elMonthCount = document.getElementById('kpiMonthCount');
  if (elMonthCount) elMonthCount.textContent = `${monthCount} cheques issued this month`;

  const elPdcTotal = document.getElementById('kpiPdcTotal');
  if (elPdcTotal) elPdcTotal.textContent = fmt(pdcTotal);

  const elPdcCount = document.getElementById('kpiPdcCount');
  if (elPdcCount) elPdcCount.textContent = `${pdcCount} post-dated cheques`;

  const elClearedTotal = document.getElementById('kpiClearedTotal');
  if (elClearedTotal) elClearedTotal.textContent = fmt(clearedTotal);

  const elClearedCount = document.getElementById('kpiClearedCount');
  if (elClearedCount) elClearedCount.textContent = `${clearedCount} cheques cleared`;

  const elVoidCount = document.getElementById('kpiVoidCount');
  if (elVoidCount) elVoidCount.textContent = voidCount;

  const elVoidTotal = document.getElementById('kpiVoidTotal');
  if (elVoidTotal) elVoidTotal.textContent = fmt(voidTotal) + ' value';

  // Recent activity list
  const recentList = document.getElementById('dashRecentList');
  if (recentList) {
    recentList.innerHTML = '';
    if (cheques.length === 0) {
      recentList.innerHTML = '<div class="text-muted" style="padding: 12px 0;">No cheque activity recorded yet.</div>';
    } else {
      cheques.slice(0, 6).forEach(c => {
        const issuer = escapeHtml(c.issuedBy || c.createdBy || 'Operator');
        const chkNoTag = c.checkNo ? `<span class="mono">#${escapeHtml(c.checkNo)}</span><span>•</span>` : '';
        const amtText = Number(c.amount) > 0 ? fmt(c.amount) : '—';
        const st = safeStatus(c.status);
        const voidReasonText = (c.voidReason || '').trim() || 'No cancellation reason recorded';
        const statusBadge = st === 'void'
          ? `<span class="badge-status status-void void-reason-trigger" tabindex="0" data-void-reason="${escapeHtml(voidReasonText)}" aria-label="Void reason: ${escapeHtml(voidReasonText)}">${st}<svg class="void-info-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg></span>`
          : `<span class="badge-status status-${st}">${st}</span>`;
        const item = document.createElement('div');
        item.className = 'recent-item';
        item.innerHTML = `
          <div class="recent-meta-left">
            <span class="recent-payee">${escapeHtml(c.payee || '(No Payee)')}</span>
            <span class="recent-subline">
              ${chkNoTag}
              <span>Date: <strong>${escapeHtml(c.date || 'Pending')}</strong></span>
              <span>•</span>
              <span>By: <strong>${issuer}</strong></span>
              ${c.isCrossed ? '<span>•</span> <span class="text-muted">// Crossed //</span>' : ''}
            </span>
          </div>
          <div class="recent-meta-right">
            <span class="recent-amount">${amtText}</span>
            ${statusBadge}
          </div>
        `;
        recentList.appendChild(item);
      });
    }
  }

  // PDC Radar (Upcoming post-dated cheques)
  const pdcRadar = document.getElementById('dashPdcRadarList');
  if (pdcRadar) {
    pdcRadar.innerHTML = '';
    const pdcs = cheques.filter(c => c.status === 'pdc').sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    if (pdcs.length === 0) {
      pdcRadar.innerHTML = '<div class="text-muted" style="padding: 12px 0;">No pending post-dated cheques found.</div>';
    } else {
      pdcs.forEach(c => {
        const issuer = escapeHtml(c.issuedBy || c.createdBy || 'Operator');
        const chkNoTag = c.checkNo ? `<span class="mono">#${escapeHtml(c.checkNo)}</span><span>•</span>` : '';
        const item = document.createElement('div');
        item.className = 'recent-item';
        item.innerHTML = `
          <div class="recent-meta-left">
            <span class="recent-payee">${escapeHtml(c.payee || '(No Payee)')}</span>
            <span class="recent-subline">
              ${chkNoTag}
              <span>Matures: <strong>${escapeHtml(c.date || 'Pending')}</strong></span>
              <span>•</span>
              <span>By: <strong>${issuer}</strong></span>
            </span>
          </div>
          <div class="recent-meta-right">
            <span class="recent-amount">${Number(c.amount) > 0 ? fmt(c.amount) : '—'}</span>
            <button class="btn-micro" data-action="clear" data-id="${escapeHtml(c.id)}">Mark Cleared</button>
          </div>
        `;
        pdcRadar.appendChild(item);
      });
    }
  }

  // Issued By Team Breakdown
  const breakdownEl = document.getElementById('dashIssuerBreakdown');
  const countBadge = document.getElementById('dashIssuerCountBadge');
  if (breakdownEl) {
    breakdownEl.innerHTML = '';
    const issuers = Array.from(issuerMap.values()).sort((a, b) => b.count - a.count);
    if (countBadge) {
      countBadge.textContent = `${issuers.length} operator${issuers.length === 1 ? '' : 's'}`;
    }
    if (issuers.length === 0) {
      breakdownEl.innerHTML = '<div class="text-muted" style="padding: 8px 0;">No cheques issued yet. Operator activity will appear here automatically.</div>';
    } else {
      issuers.forEach(stat => {
        const tile = document.createElement('div');
        tile.className = 'issuer-stat-tile';
        tile.innerHTML = `
          <div class="issuer-stat-top">
            <span class="issuer-stat-name">${escapeHtml(stat.name)}</span>
            <span class="badge-status status-issued">${stat.count} cheque${stat.count === 1 ? '' : 's'}</span>
          </div>
          <div class="issuer-stat-amount mono">${fmt(stat.totalAmount)}</div>
          <div class="issuer-stat-sub">${stat.voidCount > 0 ? `${stat.voidCount} voided` : 'Active disbursements'}</div>
        `;
        breakdownEl.appendChild(tile);
      });
    }
  }
}
