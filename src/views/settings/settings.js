/**
 * Settings & Security View Controller
 * Inactivity timeout policies, active bank account details,
 * user account management, and tamper-evident audit logging.
 */

import { 
  getSettings, 
  saveSettings, 
  saveBankAccount, 
  getAuditLogs, 
  addAuditLog 
} from '../../services/storage.js';
import { getUsers, saveUsers, hashPassword } from '../../services/auth.js';
import { showToast } from '../../components/toast/toast.js';

let getSession = () => null;
let getAccount = () => null;
let onAccountUpdated = () => {};
let resetIdleTimer = () => {};

export function setupSettingsView(sessionGetter, accountGetter, onAccountSavedCallback, idleResetCallback) {
  if (sessionGetter) getSession = sessionGetter;
  if (accountGetter) getAccount = accountGetter;
  if (onAccountSavedCallback) onAccountUpdated = onAccountSavedCallback;
  if (idleResetCallback) resetIdleTimer = idleResetCallback;

  // Tabs
  document.querySelectorAll('.settings-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.settings-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.settings-tab-pane').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      const targetPane = document.getElementById(tab.dataset.tab);
      if (targetPane) targetPane.classList.add('active');
      if (tab.dataset.tab === 'tabUsers') renderUserList();
      if (tab.dataset.tab === 'tabAudit') renderAuditLogs();
    });
  });

  // Security Form
  const chkDisable = document.getElementById('settingDisableAutoLock');
  const selMinutes = document.getElementById('settingLockMinutes');
  const grpMinutes = document.getElementById('groupLockDuration');

  const appSettings = getSettings();
  if (chkDisable) chkDisable.checked = !!appSettings.autoLockDisabled;
  if (selMinutes) selMinutes.value = appSettings.autoLockMinutes || '5';
  if (grpMinutes) grpMinutes.style.opacity = chkDisable?.checked ? '0.4' : '1';

  chkDisable?.addEventListener('change', () => {
    if (grpMinutes) grpMinutes.style.opacity = chkDisable.checked ? '0.4' : '1';
  });

  document.getElementById('formSecuritySettings')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const session = getSession();
    window.requestCrucialPasswordAuth(
      'Authorize Security Policy Change',
      'Confirm changes to system security policies and auto-lock settings.',
      () => {
        appSettings.autoLockDisabled = chkDisable.checked;
        appSettings.autoLockMinutes = parseInt(selMinutes.value, 10);
        saveSettings(appSettings, session ? session.fullName : 'Admin');
        if (resetIdleTimer) resetIdleTimer();
        showToast('Security policies updated successfully', 'success');
      }
    );
  });

  // Bank Account Form
  const currentAccount = getAccount();
  if (currentAccount) {
    const elBank = document.getElementById('settingBankName');
    const elAccNo = document.getElementById('settingAccountNo');
    const elAccName = document.getElementById('settingAccountName');
    const elBrstn = document.getElementById('settingBrstn');
    const elBranch = document.getElementById('settingBranchAddress');

    if (elBank) elBank.value = currentAccount.bankName || '';
    if (elAccNo) elAccNo.value = currentAccount.accountNumber || '';
    if (elAccName) elAccName.value = currentAccount.accountName || '';
    if (elBrstn) elBrstn.value = currentAccount.brstn || '';
    if (elBranch) elBranch.value = currentAccount.branch || '';
  }

  document.getElementById('formBankAccount')?.addEventListener('submit', (e) => {
    e.preventDefault();
    window.requestCrucialPasswordAuth(
      'Authorize Bank Account Edit',
      'Confirm update to active bank account configuration.',
      () => {
        const acc = getAccount();
        acc.bankName = document.getElementById('settingBankName').value.trim();
        acc.accountNumber = document.getElementById('settingAccountNo').value.trim();
        acc.accountName = document.getElementById('settingAccountName').value.trim();
        acc.brstn = document.getElementById('settingBrstn').value.trim();
        acc.branch = document.getElementById('settingBranchAddress').value.trim();
        saveBankAccount(acc);
        if (onAccountUpdated) onAccountUpdated(acc);
        showToast('Bank account details updated', 'success');
      }
    );
  });

  // Add User Modal
  const newUserModal = document.getElementById('newUserModal');
  document.getElementById('btnOpenNewUserModal')?.addEventListener('click', () => {
    document.getElementById('formNewUser')?.reset();
    if (newUserModal) newUserModal.style.display = 'flex';
  });
  document.getElementById('btnCancelNewUserModal')?.addEventListener('click', () => {
    if (newUserModal) newUserModal.style.display = 'none';
  });

  document.getElementById('formNewUser')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fullName = document.getElementById('newFullName').value.trim();
    const username = document.getElementById('newUsername').value.trim();
    const password = document.getElementById('newPassword').value;
    const role = document.getElementById('newRole').value;

    const users = getUsers();
    if (users.find(u => u.username.toLowerCase() === username.toLowerCase())) {
      showToast('Username already exists', 'error');
      return;
    }

    const hashed = await hashPassword(password);
    users.push({
      id: 'user_' + Date.now(),
      username,
      passwordHash: hashed,
      fullName,
      role,
      createdAt: new Date().toISOString()
    });
    saveUsers(users);
    const session = getSession();
    addAuditLog(session ? session.fullName : 'Admin', 'USER_CREATED', `Created ${role} account: ${username} (${fullName})`);
    if (newUserModal) newUserModal.style.display = 'none';
    renderUserList();
    showToast(`Operator "${username}" created`, 'success');
  });

  // Export Audit Log
  document.getElementById('btnExportAuditLog')?.addEventListener('click', () => {
    const logs = getAuditLogs();
    let csv = 'Timestamp,User,Action,Details\n';
    logs.forEach(l => {
      csv += `"${l.timestamp}","${l.userId}","${l.action}","${l.details.replace(/"/g, '""')}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit_trail_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Audit log exported', 'success');
  });
}

export function renderUserList() {
  const users = getUsers();
  const tbody = document.getElementById('userTableBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  users.forEach(u => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="mono" style="font-weight: 600;">${u.username}</td>
      <td>${u.fullName}</td>
      <td><span class="badge-status status-issued">${u.role.toUpperCase()}</span></td>
      <td class="text-muted mono" style="font-size: 11px;">${(u.createdAt || '').substring(0, 10)}</td>
      <td class="text-right">
        ${u.username !== 'admin' ? `<button class="btn-micro" style="color: #F87171;" onclick="window.removeUser('${u.id}')">Remove</button>` : '<span class="text-muted" style="font-size: 11px;">System</span>'}
      </td>
    `;
    tbody.appendChild(tr);
  });
}

window.removeUser = function(id) {
  window.requestCrucialPasswordAuth(
    'Authorize User Removal',
    'Confirm removing this operator account from the system.',
    () => {
      let users = getUsers();
      users = users.filter(u => u.id !== id);
      saveUsers(users);
      renderUserList();
      showToast('Operator removed', 'info');
    }
  );
};

export function renderAuditLogs() {
  const logs = getAuditLogs();
  const feed = document.getElementById('auditLogFeed');
  if (!feed) return;
  feed.innerHTML = '';

  if (logs.length === 0) {
    feed.innerHTML = '<div class="text-muted">No audit logs recorded yet.</div>';
    return;
  }

  logs.forEach(l => {
    const item = document.createElement('div');
    item.className = 'audit-log-item';
    item.innerHTML = `
      <div>
        <span class="audit-action">${l.action}</span>
        <div style="font-size: 13px; margin-top: 2px;">${l.details}</div>
        <div class="text-muted" style="font-size: 11px; margin-top: 2px;">By: <strong>${l.userId}</strong></div>
      </div>
      <span class="audit-time">${new Date(l.timestamp).toLocaleTimeString()} • ${new Date(l.timestamp).toLocaleDateString()}</span>
    `;
    feed.appendChild(item);
  });
}
