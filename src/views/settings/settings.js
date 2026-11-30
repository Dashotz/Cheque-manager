/**
 * Settings View Controller
 * Multi-PC LAN Sync configuration, bank account details, and audit trail logging.
 */

import {
  saveBankAccount,
  getAuditLogs,
  clearAllDatabase,
  getConfiguredServerUrl,
  setConfiguredServerUrl,
  getServerStatus,
  initSharedStorage
} from '../../services/storage.js';
import { showToast } from '../../components/toast/toast.js';

let getAccount = () => null;
let onAccountUpdated = () => {};
let onSyncReconnected = () => {};

export function renderLanSyncSettings() {
  const status = getServerStatus();
  const statusText = document.getElementById('settingsLanStatusText');
  const hostUrlsEl = document.getElementById('settingsLanHostUrls');
  const inputUrl = document.getElementById('inputHostServerUrl');

  if (inputUrl && document.activeElement !== inputUrl) {
    inputUrl.value = getConfiguredServerUrl();
  }

  if (statusText) {
    if (status.connected && status.isRemote) {
      statusText.textContent = `Connected to Host PC (${status.displayUrl || status.serverUrl || window.location.origin})`;
      statusText.style.color = '#10B981';
    } else if (status.connected) {
      statusText.textContent = 'Running as Host PC (Auto-Discoverable on LAN)';
      statusText.style.color = '#10B981';
    } else {
      statusText.textContent = status.error || 'Offline / Local Only';
      statusText.style.color = '#F59E0B';
    }
  }

  if (hostUrlsEl) {
    if (status.connected && !status.isRemote && status.lanIps && status.lanIps.length > 0) {
      const urls = status.lanIps.map(ip => `http://${ip}:${status.port}`);
      hostUrlsEl.textContent = `Share with other PCs: ${urls.join('  •  ')}`;
    } else if (status.connected && status.isRemote) {
      hostUrlsEl.textContent = 'Live sync active — Cheque Register & Dashboard update automatically.';
    } else {
      hostUrlsEl.textContent = '';
    }
  }
}

export function setupSettingsView(sessionGetter, accountGetter, onAccountSavedCallback, onSyncChangedCallback) {
  if (accountGetter) getAccount = accountGetter;
  if (onAccountSavedCallback) onAccountUpdated = onAccountSavedCallback;
  if (onSyncChangedCallback) onSyncReconnected = onSyncChangedCallback;

  // Tabs
  document.querySelectorAll('.settings-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.settings-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.settings-tab-pane').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      const targetPane = document.getElementById(tab.dataset.tab);
      if (targetPane) targetPane.classList.add('active');
      if (tab.dataset.tab === 'tabAudit') renderAuditLogs();
      if (tab.dataset.tab === 'tabLanSync') renderLanSyncSettings();
    });
  });

  // Multi-PC LAN Sync Form
  document.getElementById('formLanSync')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = document.getElementById('inputHostServerUrl')?.value || '';
    const normalized = setConfiguredServerUrl(raw);
    const inputEl = document.getElementById('inputHostServerUrl');
    if (inputEl) inputEl.value = normalized;

    showToast(normalized ? `Connecting to ${normalized}...` : 'Switching to This PC (Host)...', 'info');
    const st = await initSharedStorage();
    renderLanSyncSettings();
    if (onSyncReconnected) onSyncReconnected(st);

    if (st.connected) {
      showToast(st.isRemote ? `Synced with Host PC (${st.serverUrl})` : 'Connected to This PC (Host)', 'success');
    } else {
      showToast(st.error || 'Could not reach Host PC', 'error');
    }
  });

  document.getElementById('btnAutoDiscoverLan')?.addEventListener('click', async () => {
    showToast('Scanning local network for another Cheque Manager PC...', 'info');
    try {
      const res = await fetch('/api/discover', { cache: 'no-store' });
      const data = await res.json();
      if (data && data.found && data.peer && data.peer.url) {
        setConfiguredServerUrl(data.peer.url);
        const inputEl = document.getElementById('inputHostServerUrl');
        if (inputEl) inputEl.value = data.peer.url;
        const st = await initSharedStorage();
        renderLanSyncSettings();
        if (onSyncReconnected) onSyncReconnected(st);
        showToast(`Auto-connected to Host PC at ${data.peer.url}`, 'success');
      } else {
        showToast('No other Cheque Manager Host PC found on LAN right now', 'info');
      }
    } catch {
      showToast('LAN scan unavailable — ensure Host PC is running', 'error');
    }
  });

  document.getElementById('btnResetHostLocal')?.addEventListener('click', async () => {
    setConfiguredServerUrl('');
    const inputEl = document.getElementById('inputHostServerUrl');
    if (inputEl) inputEl.value = '';
    const st = await initSharedStorage();
    renderLanSyncSettings();
    if (onSyncReconnected) onSyncReconnected(st);
    showToast('Switched back to This PC (Host)', 'info');
  });

  document.getElementById('btnCopyLanUrl')?.addEventListener('click', async () => {
    const status = getServerStatus();
    const primaryUrl = status.isRemote
      ? status.serverUrl
      : (status.lanIps && status.lanIps.length > 0 ? `http://${status.lanIps[0]}:${status.port}` : `http://localhost:${status.port}`);
    try {
      await navigator.clipboard.writeText(primaryUrl);
      showToast(`Copied ${primaryUrl}`, 'success');
    } catch {
      showToast(`LAN URL: ${primaryUrl}`, 'info');
    }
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

  // Save Bank Account Form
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

  // Export Audit Log (CSV formula injection neutralized)
  const csvSafe = (val) => {
    let s = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  document.getElementById('btnExportAuditLog')?.addEventListener('click', () => {
    const logs = getAuditLogs();
    let csv = 'Timestamp,User,Action,Details\n';
    logs.forEach(l => {
      csv += [csvSafe(l.timestamp), csvSafe(l.userId), csvSafe(l.action), csvSafe(l.details)].join(',') + '\n';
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

  renderLanSyncSettings();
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

    const leftDiv = document.createElement('div');
    const actionSpan = document.createElement('span');
    actionSpan.className = 'audit-action';
    actionSpan.textContent = l.action || '';
    const detailsDiv = document.createElement('div');
    detailsDiv.style.fontSize = '13px';
    detailsDiv.style.marginTop = '2px';
    detailsDiv.textContent = l.details || '';
    leftDiv.appendChild(actionSpan);
    leftDiv.appendChild(detailsDiv);

    const timeSpan = document.createElement('span');
    timeSpan.className = 'audit-time';
    const d = new Date(l.timestamp);
    timeSpan.textContent = `${d.toLocaleTimeString()} • ${d.toLocaleDateString()}`;

    item.appendChild(leftDiv);
    item.appendChild(timeSpan);
    feed.appendChild(item);
  });
}
