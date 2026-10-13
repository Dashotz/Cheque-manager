/**
 * Settings View Template
 * Bank account details and audit logs
 */

export const settingsTemplate = `
<section class="view-panel" id="viewSettings">
  <div class="view-header">
    <div>
      <h1 class="view-title">Settings & System Preferences</h1>
      <p class="view-desc">Configure bank account details and inspect the complete audit trail.</p>
    </div>
  </div>

  <div class="settings-tabs-container">
    <div class="settings-nav-tabs">
      <button class="settings-tab active" data-tab="tabAccounts">Bank Account Details</button>
      <button class="settings-tab" data-tab="tabAudit">Audit Trail Logs</button>
    </div>

    <!-- TAB 1: BANK ACCOUNT DETAILS -->
    <div class="settings-tab-pane active" id="tabAccounts">
      <div class="settings-card">
        <h3 class="settings-heading">Active Bank Account Configuration</h3>
        <p class="settings-subtext">Details displayed on screen for visual cheque alignment reference.</p>
        
        <form id="formBankAccount">
          <div class="form-row">
            <div class="form-group">
              <label class="input-label">Bank Name</label>
              <input type="text" id="settingBankName" class="input-field" placeholder="[ BANK NAME ]" value="[ BANK NAME ]">
            </div>
            <div class="form-group">
              <label class="input-label">Account Number</label>
              <input type="text" id="settingAccountNo" class="input-field mono" placeholder="[ 000000000000 ]" value="[ 000000000000 ]">
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="input-label">Account Holder Name(s)</label>
              <input type="text" id="settingAccountName" class="input-field" placeholder="[ ACCOUNT HOLDER NAME ]" value="[ ACCOUNT HOLDER NAME ]">
            </div>
            <div class="form-group">
              <label class="input-label">BRSTN Number</label>
              <input type="text" id="settingBrstn" class="input-field mono" placeholder="[ ---------- ]" value="[ ---------- ]">
            </div>
          </div>

          <div class="form-group">
            <label class="input-label">Branch Address</label>
            <textarea id="settingBranchAddress" class="input-textarea" rows="2" placeholder="[ BRANCH / ADDRESS ]">[ BRANCH / ADDRESS ]</textarea>
          </div>

          <button type="submit" class="btn-tactile btn-primary btn-sm">Save Account Details</button>
        </form>
      </div>

      <!-- DATABASE MAINTENANCE CARD -->
      <div class="settings-card" style="margin-top: 18px; border-color: rgba(239, 68, 68, 0.25);">
        <h3 class="settings-heading" style="color: #EF4444;">Database & Storage Maintenance</h3>
        <p class="settings-subtext">Purge all local transaction history, payee autocomplete suggestions, and audit logs to reset system state.</p>
        <button type="button" id="btnPurgeDatabase" class="btn-tactile btn-danger btn-sm" style="background: rgba(239, 68, 68, 0.12); border: 1px solid #EF4444; color: #EF4444; font-weight: 600;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align: -2px; margin-right: 4px;"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
          Clear All Database Records
        </button>
      </div>
    </div>

    <!-- TAB 2: AUDIT TRAIL LOGS -->
    <div class="settings-tab-pane" id="tabAudit">
      <div class="settings-card">
        <div class="card-header-bar mb-3">
          <div>
            <h3 class="settings-heading">Audit Trail History</h3>
            <p class="settings-subtext">Chronological log of every cheque issuance, status change, and calibration update.</p>
          </div>
          <button type="button" class="btn-tactile btn-outline btn-sm" id="btnExportAuditLog">Export Audit Log</button>
        </div>

        <div class="audit-log-feed" id="auditLogFeed">
          <!-- Dynamic entries -->
        </div>
      </div>
    </div>

  </div>
</section>
`;

