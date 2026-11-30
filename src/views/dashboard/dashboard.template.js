/**
 * Dashboard View Template
 * Financial KPI metrics, recent activity list, and upcoming PDC maturity radar
 */

export const dashboardTemplate = `
<section class="view-panel" id="viewDashboard">
  <div class="view-header">
    <div>
      <h1 class="view-title">Executive Dashboard</h1>
      <p class="view-desc">Real-time financial disbursement metrics, PDC maturity radar, and cheque issuing velocity.</p>
    </div>
    <div class="view-actions">
      <button class="btn-tactile btn-primary btn-sm" id="btnDashNewCheque">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        <span>New Cheque</span>
      </button>
    </div>
  </div>

  <!-- KPI STAT CARDS -->
  <div class="stats-grid">
    <div class="stat-card">
      <div class="stat-icon-wrap icon-emerald">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
      </div>
      <div class="stat-body">
        <div class="stat-label">Total Disbursed (This Month)</div>
        <div class="stat-value mono" id="kpiMonthDisbursed">₱0.00</div>
        <div class="stat-subtext" id="kpiMonthCount">0 cheques issued</div>
      </div>
    </div>

    <div class="stat-card">
      <div class="stat-icon-wrap icon-amber">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
      </div>
      <div class="stat-body">
        <div class="stat-label">Pending PDCs (Post-Dated)</div>
        <div class="stat-value mono" id="kpiPdcTotal">₱0.00</div>
        <div class="stat-subtext" id="kpiPdcCount">0 pending clearance</div>
      </div>
    </div>

    <div class="stat-card">
      <div class="stat-icon-wrap icon-indigo">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
      </div>
      <div class="stat-body">
        <div class="stat-label">Cleared Cheques</div>
        <div class="stat-value mono" id="kpiClearedTotal">₱0.00</div>
        <div class="stat-subtext" id="kpiClearedCount">0 cheques cleared</div>
      </div>
    </div>

    <div class="stat-card">
      <div class="stat-icon-wrap icon-rose">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
      </div>
      <div class="stat-body">
        <div class="stat-label">Voided / Cancelled</div>
        <div class="stat-value mono" id="kpiVoidCount">0</div>
        <div class="stat-subtext" id="kpiVoidTotal">₱0.00 value</div>
      </div>
    </div>
  </div>

  <!-- DASHBOARD BOTTOM TWO-COLUMN: RECENT CHEQUES & PDC RADAR -->
  <div class="dash-columns">
    <div class="dash-card">
      <div class="dash-card-header">
        <h3 class="dash-card-title">Recent Cheque Activity</h3>
        <button class="btn-micro" id="btnViewAllHistory">View All Register</button>
      </div>
      <div class="recent-list" id="dashRecentList">
        <!-- Populated dynamically -->
      </div>
    </div>

    <div class="dash-card">
      <div class="dash-card-header">
        <h3 class="dash-card-title">Upcoming PDC Maturity Radar</h3>
        <span class="badge-amber">Upcoming Dues</span>
      </div>
      <div class="pdc-radar-list" id="dashPdcRadarList">
        <!-- Populated dynamically -->
      </div>
    </div>
  </div>

  <!-- ISSUED BY TEAM BREAKDOWN -->
  <div class="dash-card dash-issuer-card">
    <div class="dash-card-header">
      <h3 class="dash-card-title">Issued By Summary (Shared Team Activity)</h3>
      <span class="text-muted" style="font-size: 11.5px;" id="dashIssuerCountBadge">0 operators</span>
    </div>
    <div class="issuer-breakdown-grid" id="dashIssuerBreakdown">
      <!-- Populated dynamically -->
    </div>
  </div>
</section>
`;
