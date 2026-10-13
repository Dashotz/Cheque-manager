/**
 * Settings View Controller
 * Bank account details and audit trail logging.
 */

import { 
  saveBankAccount, 
  getAuditLogs,
  clearAllDatabase
} from '../../services/storage.js';
import { showToast } from '../../components/toast/toast.js';

let getAccount = () => null;
let onAccountUpdated = () => {};

export function setupSettingsView(sessionGetter, accountGetter, onAccountSavedCallback) {
  if (accountGetter) getAccount = accountGetter;
  if (onAccountSavedCallback) onAccountUpdated = onAccountSavedCallback;

  // Tabs
  document.querySelectorAll('.settings-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.settings-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.settings-tab-pane').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      const targetPane = document.getElementById(tab.dataset.tab);
      if (targetPane) targetPane.classList.add('active');
      if (tab.dataset.tab === 'tabAudit') renderAuditLogs();
    });
  });

  // Populate Bank Account Form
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

  // Save Bank Account Form (Direct, no password prompt)
  document.getElementById('formBankAccount')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const acc = getAccount() || {};
    acc.bankName = document.getElementById('settingBankName')?.value.trim() || '';
    acc.accountNumber = document.getElementById('settingAccountNo')?.value.trim() || '';
    acc.accountName = document.getElementById('settingAccountName')?.value.trim() || '';
    acc.brstn = document.getElementById('settingBrstn')?.value.trim() || '';
    acc.branch = document.getElementById('settingBranchAddress')?.value.trim() || '';
    saveBankAccount(acc);
    if (onAccountUpdated) onAccountUpdated(acc);
    showToast('Bank account details saved successfully', 'success');
  });

  // Export Audit Log
  document.getElementById('btnExportAuditLog')?.addEventListener('click', () => {
    const logs = getAuditLogs();
    let csv = 'Timestamp,User,Action,Details\n';
    logs.forEach(l => {
      csv += `"${l.timestamp}","${l.userId}","${l.action}","${(l.details || '').replace(/"/g, '""')}"\n`;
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

  // Purge All Database Records
  document.getElementById('btnPurgeDatabase')?.addEventListener('click', () => {
    if (confirm('Are you sure you want to completely clear the database? All cheque records, payee suggestions, and audit logs will be permanently deleted.')) {
      clearAllDatabase();
      renderAuditLogs();
      showToast('Database cleared successfully. Starting fresh!', 'success');
    }
  });
}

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
      </div>
      <span class="audit-time">${new Date(l.timestamp).toLocaleTimeString()} • ${new Date(l.timestamp).toLocaleDateString()}</span>
    `;
    feed.appendChild(item);
  });
}
