/**
 * Settings & Security View Template
 * Security policies & auto-lock, bank account details, user management, and audit logs
 */

export const settingsTemplate = `
<section class="view-panel" id="viewSettings">
  <div class="view-header">
    <div>
      <h1 class="view-title">Settings & System Security</h1>
      <p class="view-desc">Configure security vault policies, user accounts, bank account presets, and view audit trail.</p>
    </div>
  </div>

  <div class="settings-tabs-container">
    <div class="settings-nav-tabs">
      <button class="settings-tab active" data-tab="tabSecurity">Security & Auto-Lock</button>
      <button class="settings-tab" data-tab="tabAccounts">Bank Account Details</button>
      <button class="settings-tab" data-tab="tabUsers">User Accounts</button>
      <button class="settings-tab" data-tab="tabAudit">Audit Trail Logs</button>
    </div>

    <!-- TAB 1: SECURITY & AUTO-LOCK -->
    <div class="settings-tab-pane active" id="tabSecurity">
      <div class="settings-card">
        <h3 class="settings-heading">Inactivity Auto-Lock Timer</h3>
        <p class="settings-subtext">Locks the interface when the workstation is left unattended to protect financial data.</p>
        
        <form id="formSecuritySettings">
          <div class="form-group">
            <label class="toggle-control toggle-large">
              <input type="checkbox" id="settingDisableAutoLock">
              <span class="toggle-slider"></span>
              <div>
                <strong>Disable Inactivity Timer Completely</strong>
                <div class="text-muted">Keep application unlocked continuously during busy work shifts (Admin privilege)</div>
              </div>
            </label>
          </div>

          <div class="form-group" id="groupLockDuration">
            <label for="settingLockMinutes" class="input-label">Auto-Lock Duration (When Enabled)</label>
            <select id="settingLockMinutes" class="input-field select-field">
              <option value="1">1 Minute of Inactivity</option>
              <option value="3">3 Minutes of Inactivity</option>
              <option value="5" selected>5 Minutes of Inactivity (Recommended)</option>
              <option value="15">15 Minutes of Inactivity</option>
              <option value="30">30 Minutes of Inactivity</option>
            </select>
          </div>

          <div class="divider-line"></div>

          <h3 class="settings-heading">Crucial Action Password Gates</h3>
          <p class="settings-subtext">Require operator password before executing financial modifications.</p>

          <div class="checkbox-group">
            <label class="checkbox-control">
              <input type="checkbox" id="settingGateIssuance" checked disabled>
              <span>Require password to issue & print a new cheque (Enforced)</span>
            </label>
            <label class="checkbox-control">
              <input type="checkbox" id="settingGateEdit" checked disabled>
              <span>Require password to edit an existing cheque (Enforced)</span>
            </label>
            <label class="checkbox-control">
              <input type="checkbox" id="settingGateVoid" checked disabled>
              <span>Require password to void / cancel a cheque (Enforced)</span>
            </label>
          </div>

          <div class="mt-4">
            <button type="submit" class="btn-tactile btn-primary btn-sm">Save Security Policies</button>
          </div>
        </form>
      </div>
    </div>

    <!-- TAB 2: BANK ACCOUNT DETAILS -->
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
    </div>

    <!-- TAB 3: USER ACCOUNTS -->
    <div class="settings-tab-pane" id="tabUsers">
      <div class="settings-card">
        <div class="card-header-bar mb-3">
          <div>
            <h3 class="settings-heading">Operator Accounts</h3>
            <p class="settings-subtext">Manage accounts authorized to issue and print cheques.</p>
          </div>
          <button type="button" class="btn-tactile btn-outline btn-sm" id="btnOpenNewUserModal">+ Add Operator</button>
        </div>

        <div class="user-list-table-wrap">
          <table class="user-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Full Name</th>
                <th>Role</th>
                <th>Created</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody id="userTableBody">
              <!-- Populated dynamically -->
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- TAB 4: AUDIT TRAIL LOGS -->
    <div class="settings-tab-pane" id="tabAudit">
      <div class="settings-card">
        <div class="card-header-bar mb-3">
          <div>
            <h3 class="settings-heading">Tamper-Evident Audit Trail</h3>
            <p class="settings-subtext">Chronological log of every issuance, reprint, edit, and void.</p>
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
