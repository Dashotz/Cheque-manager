/**
 * Cheque Register (History) View Template
 * Complete lifecycle ledger with status filter tabs, search, table and mobile cards
 */

export const registerTemplate = `
<section class="view-panel" id="viewHistory">
  <div class="view-header">
    <div>
      <h1 class="view-title">Cheque Register & Audit History</h1>
      <p class="view-desc">Complete lifecycle ledger with status tracking, void reasons, and CSV export.</p>
    </div>
    <div class="view-actions">
      <button id="btnClearHistory" class="btn-tactile btn-ghost btn-sm" title="Clear all cheques from register">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        <span>Clear History</span>
      </button>
      <button id="btnExportCsv" class="btn-tactile btn-outline btn-sm">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        <span>Export CSV</span>
      </button>
      <button id="btnRegisterNewCheque" class="btn-tactile btn-primary btn-sm">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        <span>Issue New</span>
      </button>
    </div>
  </div>

  <!-- FILTER & SEARCH BAR -->
  <div class="filter-bar">
    <div class="search-input-wrapper">
      <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input type="text" id="inputSearchCheques" class="search-field" placeholder="Search Check No., Payee, Issued By, Date, Amount, or Void Reason...">
      <button type="button" id="btnClearSearch" class="search-clear-btn" title="Clear search" aria-label="Clear search" style="display: none;">&times;</button>
    </div>
    <div class="status-tabs" id="historyStatusTabs">
      <button class="status-tab active" data-status="all">All (<span id="cntAll">0</span>)</button>
      <button class="status-tab" data-status="issued">Issued (<span id="cntIssued">0</span>)</button>
      <button class="status-tab" data-status="printed">Printed (<span id="cntPrinted">0</span>)</button>
      <button class="status-tab" data-status="pdc">PDC (<span id="cntPdc">0</span>)</button>
      <button class="status-tab" data-status="cleared">Cleared (<span id="cntCleared">0</span>)</button>
      <button class="status-tab" data-status="void">Void (<span id="cntVoid">0</span>)</button>
    </div>
  </div>

  <!-- FIELD FILTERS BAR (DATE, ISSUED BY, PAYEE, CROSSED) -->
  <div class="field-filters-bar" id="historyFieldFilters">
    <label class="field-filter-group">
      <span class="field-filter-label">Date</span>
      <input type="date" id="filterChequeDate" class="field-filter-control" aria-label="Filter by cheque date">
    </label>

    <label class="field-filter-group">
      <span class="field-filter-label">Issued By</span>
      <select id="filterIssuedBy" class="field-filter-control" aria-label="Filter by Issued By">
        <option value="all">All Issuers</option>
      </select>
    </label>

    <label class="field-filter-group field-filter-payee">
      <span class="field-filter-label">Payee</span>
      <select id="filterPayee" class="field-filter-control" aria-label="Filter by Payee">
        <option value="all">All Payees</option>
      </select>
    </label>

    <label class="field-filter-group">
      <span class="field-filter-label">Crossed</span>
      <select id="filterCrossed" class="field-filter-control" aria-label="Filter by Crossed status">
        <option value="all">All</option>
        <option value="yes">Crossed Only</option>
        <option value="no">Not Crossed</option>
      </select>
    </label>

    <button type="button" id="btnClearFilters" class="btn-tactile btn-ghost btn-sm field-filter-reset" style="display: none;">
      Clear Filters
    </button>
  </div>

  <!-- TABLE FOR DESKTOP / CARD LIST FOR MOBILE -->
  <div class="table-card-container">
    <div class="responsive-table-wrap">
      <table class="cheque-table" id="chequeTable">
        <thead>
          <tr>
            <th>Check No.</th>
            <th>Date</th>
            <th>Payee</th>
            <th class="text-right">Amount (PHP)</th>
            <th>Issued By</th>
            <th>Crossed</th>
            <th>Status</th>
            <th class="text-right">Actions</th>
          </tr>
        </thead>
        <tbody id="chequeTableBody">
          <!-- Dynamic rows -->
        </tbody>
      </table>
    </div>

    <!-- Mobile Card View (shown below 768px) -->
    <div class="cheque-mobile-cards" id="chequeMobileCards">
      <!-- Populated dynamically -->
    </div>

    <!-- Empty State -->
    <div class="empty-state" id="historyEmptyState" style="display: none;">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/><line x1="6" y1="15" x2="10" y2="15"/></svg>
      <h3>No cheques found</h3>
      <p>No cheque records match your current filter criteria.</p>
    </div>

    <!-- Pagination Bar -->
    <div class="pagination-bar" id="historyPaginationBar" style="display: none;">
      <div class="pagination-info">
        <span id="paginationSummary">Showing 0–0 of 0 cheques</span>
        <label class="page-size-wrap">
          <span>Rows:</span>
          <select id="selectPageSize" class="page-size-select" aria-label="Rows per page">
            <option value="10" selected>10</option>
            <option value="20">20</option>
            <option value="50">50</option>
            <option value="100">100</option>
          </select>
        </label>
      </div>
      <div class="pagination-controls" id="paginationControls">
        <!-- Populated dynamically -->
      </div>
    </div>
  </div>
</section>
`;
