/**
 * Dashboard View Controller
 * Computes monthly totals, cleared and PDC disbursements, and renders lists.
 */

import { getCheques } from '../../services/storage.js';

let navigateTo = (viewName) => {};

export function setupDashboard(navigator) {
  if (navigator) navigateTo = navigator;

  document.getElementById('btnDashNewCheque')?.addEventListener('click', () => {
    navigateTo('new-cheque');
  });

  document.getElementById('btnViewAllHistory')?.addEventListener('click', () => {
    navigateTo('history');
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

  cheques.forEach(c => {
    const isThisMonth = c.date && c.date.startsWith(currentMonth);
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
  });

  const fmt = (n) => '₱' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  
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
    cheques.slice(0, 5).forEach(c => {
      const item = document.createElement('div');
      item.className = 'recent-item';
      item.innerHTML = `
        <div class="recent-meta-left">
          <span class="recent-payee">${c.payee}</span>
          <span class="recent-subline">
            <span>Date: <strong>${c.date}</strong></span>
            ${c.isCrossed ? '<span>•</span> <span class="text-muted">// Crossed //</span>' : ''}
          </span>
        </div>
        <div class="recent-meta-right">
          <span class="recent-amount">${fmt(c.amount)}</span>
          <span class="badge-status status-${c.status}">${c.status}</span>
        </div>
      `;
      recentList.appendChild(item);
    });
  }

  // PDC Radar (Upcoming within 30 days)
  const pdcRadar = document.getElementById('dashPdcRadarList');
  if (pdcRadar) {
    pdcRadar.innerHTML = '';
    const pdcs = cheques.filter(c => c.status === 'pdc').sort((a, b) => a.date.localeCompare(b.date));

    if (pdcs.length === 0) {
      pdcRadar.innerHTML = '<div class="text-muted" style="padding: 12px 0;">No pending post-dated cheques found.</div>';
    } else {
      pdcs.forEach(c => {
        const item = document.createElement('div');
        item.className = 'recent-item';
        item.innerHTML = `
          <div class="recent-meta-left">
            <span class="recent-payee">${c.payee}</span>
            <span class="recent-subline">Matures on: <strong>${c.date}</strong></span>
          </div>
          <div class="recent-meta-right">
            <span class="recent-amount">${fmt(c.amount)}</span>
            <button class="btn-micro" onclick="window.markChequeCleared('${c.id}')">Mark Cleared</button>
          </div>
        `;
        pdcRadar.appendChild(item);
      });
    }
  }
}
