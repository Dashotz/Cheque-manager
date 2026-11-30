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
      <button class="settings-tab active" data-tab="tabLanSync">Multi-PC LAN Sync</button>
      <button class="settings-tab" data-tab="tabAccounts">Bank Account Details</button>
      <button class="settings-tab" data-tab="tabAudit">Audit Trail Logs</button>
    </div>

    <!-- TAB 0: MULTI-PC LAN SYNC -->
    <div class="settings-tab-pane active" id="tabLanSync">
      <div class="settings-card">
        <h3 class="settings-heading">Multi-PC Shared Cheque Register (LAN Sync)</h3>
        <p class="settings-subtext">Connect 2 or more PCs on the same Wi-Fi/LAN so everyone shares the exact same Cheque Register in real time.</p>

        <div class="lan-status-box" id="settingsLanStatusBox" style="padding: 12px 14px; border-radius: 10px; background: var(--bg-surface-elevated); border: 1px solid var(--border-subtle); margin-bottom: 18px;">
          <div style="font-size: 12px; color: var(--text-muted); font-weight: 600; margin-bottom: 4px;">CURRENT CONNECTION</div>
          <div id="settingsLanStatusText" style="font-size: 14px; font-weight: 700; color: var(--text-main);">Checking...</div>
          <div id="settingsLanHostUrls" class="mono" style="font-size: 12px; color: var(--accent-primary); margin-top: 6px;"></div>
        </div>

        <form id="formLanSync">
          <div class="form-group" style="margin-bottom: 14px;">
            <label for="inputHostServerUrl" class="input-label">Connect to Another PC (Host Server Address)</label>
            <p class="settings-subtext" style="margin: 2px 0 8px 0;">
              <strong>On PC 1 (Main / Host PC):</strong> Leave this blank and share your LAN URL above.<br>
              <strong>On PC 2, PC 3 (Other PCs):</strong> Enter PC 1's LAN URL (for example <span class="mono">http://192.168.1.50:3456</span>) and click Connect.
            </p>
            <input type="text" id="inputHostServerUrl" class="input-field mono" placeholder="Leave blank for This PC (Host), or enter e.g. http://192.168.1.50:3456">
          </div>

          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <button type="submit" class="btn-tactile btn-primary btn-sm" id="btnConnectHost">Connect &amp; Sync</button>
            <button type="button" class="btn-tactile btn-outline btn-sm" id="btnAutoDiscoverLan">Scan LAN for Host</button>
            <button type="button" class="btn-tactile btn-outline btn-sm" id="btnResetHostLocal">Use This PC as Host</button>
            <button type="button" class="btn-tactile btn-ghost btn-sm" id="btnCopyLanUrl">Copy My LAN URL</button>
          </div>
        </form>

        <div style="margin-top: 16px; padding: 10px 12px; border-radius: 8px; background: rgba(59, 130, 246, 0.08); border: 1px solid rgba(59, 130, 246, 0.25); font-size: 12px; color: var(--text-muted); line-height: 1.5;">
          <strong>Tip:</strong> Both PCs must be on the same Wi-Fi/LAN network, and the Host PC's Cheque Manager app must be open. If Windows Firewall asks for permission on the Host PC, click <strong>Allow access</strong> on Private Networks.
        </div>
      </div>
    </div>

    <!-- TAB 1: BANK ACCOUNT DETAILS -->
    <div class="settings-tab-pane" id="tabAccounts">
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

