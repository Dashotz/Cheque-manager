/**
 * Modals & Overlays Template
 * Security authorization modal, void confirmation modal, lock screen overlay,
 * unified login overlay, and new operator creation modal.
 */

export const modalsTemplate = `
  <!-- 1. CRUCIAL ACTION PASSWORD CONFIRMATION MODAL -->
  <div class="modal-overlay" id="passwordConfirmModal" style="display: none;">
    <div class="modal-card modal-tactile">
      <div class="modal-header">
        <div class="modal-badge-lock">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
        </div>
        <div>
          <h3 class="modal-title" id="pwdModalTitle">Security Authorization</h3>
          <p class="modal-desc" id="pwdModalDesc">Please enter your password to authorize this action.</p>
        </div>
      </div>
      
      <form id="formPasswordConfirm" class="modal-body">
        <div class="modal-operator-badge" id="pwdModalOperatorBadge" style="display: flex; align-items: center; gap: 10px; background: var(--bg-surface-elevated); padding: 8px 12px; border-radius: 10px; border: 1px solid var(--border-medium); margin-bottom: 2px;">
          <span class="user-avatar" id="pwdModalAvatar" style="width: 28px; height: 28px; font-size: 11px;">OP</span>
          <div>
            <div style="font-size: 12.5px; font-weight: 700; color: var(--text-main);" id="pwdModalUserName">Operator: Current User</div>
            <div style="font-size: 11px; color: var(--text-muted);" id="pwdModalUserHint">Sign with your user password to confirm</div>
          </div>
        </div>

        <div class="form-group">
          <label for="inputConfirmPassword" class="input-label" id="pwdModalLabel">Operator Password</label>
          <input type="password" id="inputConfirmPassword" class="input-field" placeholder="Enter your password" required autofocus>
          <div class="input-error-msg" id="pwdModalError" style="display: none;">Incorrect password. Please try again.</div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn-tactile btn-ghost" id="btnCancelPasswordModal">Cancel</button>
          <button type="submit" class="btn-tactile btn-primary" id="btnConfirmPasswordModal">
            Authorize Action
          </button>
        </div>
      </form>
    </div>
  </div>

  <!-- 2. VOID CHEQUE REASON & PASSWORD MODAL -->
  <div class="modal-overlay" id="voidChequeModal" style="display: none;">
    <div class="modal-card modal-tactile">
      <div class="modal-header">
        <div class="modal-badge-warn">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        </div>
        <div>
          <h3 class="modal-title">Void Cheque Confirmation</h3>
          <p class="modal-desc" id="voidModalChequeInfo">Cheque will be marked VOID and cancelled.</p>
        </div>
      </div>

      <form id="formVoidCheque" class="modal-body">
        <div class="modal-operator-badge" id="voidModalOperatorBadge" style="display: flex; align-items: center; gap: 10px; background: var(--bg-surface-elevated); padding: 8px 12px; border-radius: 10px; border: 1px solid var(--border-medium); margin-bottom: 2px;">
          <span class="user-avatar" id="voidModalAvatar" style="width: 28px; height: 28px; font-size: 11px;">OP</span>
          <div>
            <div style="font-size: 12.5px; font-weight: 700; color: var(--text-main);" id="voidModalUserName">Operator: Current User</div>
            <div style="font-size: 11px; color: var(--text-muted);">Enter your password to authorize cancellation</div>
          </div>
        </div>

        <div class="form-group">
          <label for="inputVoidReason" class="input-label">Mandatory Cancellation Reason</label>
          <input type="text" id="inputVoidReason" class="input-field" placeholder="e.g. Typographical error on payee, damaged leaf" required autofocus>
        </div>

        <div class="form-group">
          <label for="inputVoidPassword" class="input-label" id="voidModalLabel">Operator Password</label>
          <input type="password" id="inputVoidPassword" class="input-field" placeholder="Enter password to authorize void" required>
          <div class="input-error-msg" id="voidModalError" style="display: none;">Incorrect password.</div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn-tactile btn-ghost" id="btnCancelVoidModal">Cancel</button>
          <button type="submit" class="btn-tactile btn-danger" id="btnConfirmVoidModal">
            Void & Cancel Cheque
          </button>
        </div>
      </form>
    </div>
  </div>

  <!-- 3. LOCK SCREEN OVERLAY (IDLE OR MANUAL) -->
  <div class="lock-screen-overlay" id="lockScreenOverlay" style="display: none;">
    <div class="lock-card modal-tactile">
      <div class="lock-icon-ring">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      </div>
      <h2 class="lock-title">Cheque Manager Locked</h2>
      <p class="lock-desc">Session locked for security. Enter your password to resume.</p>
      
      <div class="locked-user-badge">
        <span class="user-avatar" id="lockUserAvatar">AD</span>
        <span class="locked-user-name" id="lockUserName">Administrator</span>
      </div>

      <form id="formUnlock" class="lock-form">
        <div class="form-group">
          <input type="password" id="inputUnlockPassword" class="input-field text-center" placeholder="Enter password to unlock" required autofocus>
          <div class="input-error-msg" id="lockErrorMsg" style="display: none;">Incorrect password.</div>
        </div>
        <button type="submit" class="btn-tactile btn-primary btn-block">Unlock System</button>
        <button type="button" class="btn-tactile btn-ghost btn-block btn-sm" id="btnLockSignOut" style="margin-top: 6px; font-size: 12px; color: var(--text-muted);">
          Sign in as Different User
        </button>
      </form>
    </div>
  </div>

  <!-- 4. UNIFIED LOGIN PAGE (ADMIN & USERS) -->
  <div class="login-screen-overlay" id="loginScreenOverlay" style="display: none;">
    <div class="login-card">
      <div style="display: flex; justify-content: flex-end; margin-top: -12px; margin-right: -10px; margin-bottom: 4px;">
        <button type="button" id="btnLoginThemeToggle" class="btn-tactile btn-ghost btn-sm btn-theme-toggle" title="Toggle Light/Dark Theme">
          <svg class="theme-icon-sun" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="5"/>
            <line x1="12" y1="1" x2="12" y2="3"/>
            <line x1="12" y1="21" x2="12" y2="23"/>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
            <line x1="1" y1="12" x2="3" y2="12"/>
            <line x1="21" y1="12" x2="23" y2="12"/>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
          </svg>
          <svg class="theme-icon-moon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
          </svg>
        </button>
      </div>
      <div class="login-brand-header">
        <div class="login-icon-badge">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
        </div>
        <h2 class="login-title">Cheque Manager</h2>
        <p class="login-subtitle">Digital Cheque Issuing & Printing System</p>
        <div class="login-security-tag">
          <span class="security-dot"></span>
          <span>Unified Access Control</span>
        </div>
      </div>

      <form id="formUnifiedLogin" class="login-form" autocomplete="on">
        <div class="form-group">
          <label for="loginUsername" class="input-label">Username</label>
          <div class="input-with-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="input-icon">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <input type="text" id="loginUsername" class="input-field input-pl-icon" placeholder="Username" required autofocus autocomplete="username">
          </div>
        </div>

        <div class="form-group">
          <label for="loginPassword" class="input-label">Password</label>
          <div class="input-with-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="input-icon">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
            <input type="password" id="loginPassword" class="input-field input-pl-icon" placeholder="••••••••" required autocomplete="current-password">
          </div>
          <div class="input-error-msg" id="loginErrorMsg" style="display: none;">Invalid username or password.</div>
        </div>

        <button type="submit" class="btn-tactile btn-primary btn-block" id="btnSubmitLogin" style="padding: 12px; font-size: 14.5px;">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>
            <polyline points="10 17 15 12 10 7"/>
            <line x1="15" y1="12" x2="3" y2="12"/>
          </svg>
          <span>Sign In to System</span>
        </button>
      </form>

      <div class="login-footer-meta">
        <span>Offline Banking Vault • Role-Based Navigation</span>
      </div>
    </div>
  </div>

  <!-- 5. ADD NEW OPERATOR MODAL -->
  <div class="modal-overlay" id="newUserModal" style="display: none;">
    <div class="modal-card modal-tactile">
      <div class="modal-header">
        <div class="modal-badge-user">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
        </div>
        <div>
          <h3 class="modal-title">Create New Operator</h3>
          <p class="modal-desc">Add a staff member authorized to issue or review cheques.</p>
        </div>
      </div>

      <form id="formNewUser" class="modal-body">
        <div class="form-group">
          <label class="input-label">Full Name</label>
          <input type="text" id="newFullName" class="input-field" placeholder="e.g. Maria Santos" required>
        </div>
        <div class="form-group">
          <label class="input-label">Username</label>
          <input type="text" id="newUsername" class="input-field" placeholder="e.g. msantos" required>
        </div>
        <div class="form-group">
          <label class="input-label">Initial Password</label>
          <input type="password" id="newPassword" class="input-field" placeholder="Create password" required>
        </div>
        <div class="form-group">
          <label class="input-label">Role</label>
          <select id="newRole" class="input-field select-field">
            <option value="clerk">Clerk / Cheque Issuer</option>
            <option value="admin">System Administrator</option>
          </select>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn-tactile btn-ghost" id="btnCancelNewUserModal">Cancel</button>
          <button type="submit" class="btn-tactile btn-primary">Create Account</button>
        </div>
      </form>
    </div>
  </div>
`;
