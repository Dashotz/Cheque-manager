/**
 * Application Entry Point & Root Orchestrator
 * Cheque Manager — Digital Cheque Issuing & Printing System
 * Supports multi-PC shared localhost/LAN sync with real-time SSE updates.
 */

// View Templates
import { issueChequeTemplate } from './views/issueCheque/issueCheque.template.js';
import { dashboardTemplate } from './views/dashboard/dashboard.template.js';
import { registerTemplate } from './views/register/register.template.js';
import { calibrationTemplate } from './views/calibration/calibration.template.js';
import { settingsTemplate } from './views/settings/settings.template.js';
import { modalsTemplate } from './components/modals/modals.template.js';

// Services
import { getCurrentSession } from './services/auth.js';
import {
  seedSampleDataIfEmpty,
  getActiveAccount,
  initSharedStorage,
  getServerStatus
} from './services/storage.js';

// UI Components
import {
  initTheme,
  switchView,
  setupNavigation,
  updateHeaderUI,
  applyRolePermissions
} from './components/navigation/navigation.js';
import { setupPasswordModals } from './components/modals/authModal.js';

// View Controllers
import {
  setupChequeIssuing,
  loadChequeForEdit,
  renderPayeeDatalistAndChips,
  renderIssuerDatalist
} from './views/issueCheque/issueCheque.js';
import { setupDashboard, renderDashboardView } from './views/dashboard/dashboard.js';
import { setupRegister, renderHistoryView } from './views/register/register.js';
import { setupCalibrationView } from './views/calibration/calibration.js';
import { setupSettingsView, renderLanSyncSettings } from './views/settings/settings.js';

// Application State
let currentSession = null;

function refreshAllViews() {
  renderDashboardView();
  renderHistoryView();
  renderPayeeDatalistAndChips();
  renderIssuerDatalist();
  updateHeaderUI();
}

function updateLanStatusIndicator() {
  const status = getServerStatus();
  const labelEl = document.getElementById('systemStatusLabel');
  const infoEl = document.getElementById('lanShareInfo');
  const chipEl = document.getElementById('systemStatusChip');

  if (status.connected && status.isRemote) {
    if (labelEl) labelEl.textContent = 'Synced to Host PC';
    if (infoEl) {
      infoEl.textContent = status.displayUrl || status.serverUrl || window.location.origin;
      infoEl.title = 'Connected to remote Host PC — click to configure Multi-PC LAN Sync';
    }
  } else if (status.connected) {
    if (labelEl) labelEl.textContent = 'LAN Host Active';
    if (infoEl) {
      const primaryIp = status.lanIps && status.lanIps.length > 0 ? status.lanIps[0] : 'localhost';
      infoEl.textContent = `LAN: http://${primaryIp}:${status.port}`;
      infoEl.title = 'Enter this URL on other PCs in Settings → Multi-PC LAN Sync';
    }
  } else {
    if (labelEl) labelEl.textContent = 'Local Vault Only';
    if (infoEl) infoEl.textContent = status.error || 'v1.2.1 • Click to configure LAN';
  }
  if (chipEl) {
    chipEl.style.cursor = 'pointer';
    chipEl.title = 'Click to open Multi-PC LAN Sync settings';
  }
  renderLanSyncSettings();
}

/**
 * Bootstrap the Application Shell and Mount Modular Components
 */
async function initApp() {
  // 1. Mount Modular View Panels into Viewport
  const viewport = document.getElementById('mainViewport');
  if (viewport) {
    viewport.innerHTML =
      issueChequeTemplate +
      dashboardTemplate +
      registerTemplate +
      calibrationTemplate +
      settingsTemplate;
  }

  // 2. Mount Modular Dialogs & Overlays
  const modalContainer = document.getElementById('modalContainer');
  if (modalContainer) {
    modalContainer.innerHTML = modalsTemplate;
  }

  // 3. Initialize Design System Theme & Database Seeds
  initTheme();
  seedSampleDataIfEmpty();

  // 4. Setup Void Cheque Confirmation Modal
  setupPasswordModals(
    () => currentSession,
    () => {
      renderHistoryView();
      renderDashboardView();
      updateHeaderUI();
    }
  );

  // 5. Setup Navigation, Responsive Drawer & Global Hotkeys
  setupNavigation({
    onViewSwitch: (viewId) => {
      if (viewId === 'dashboard') renderDashboardView();
      if (viewId === 'history') renderHistoryView();
      if (viewId === 'new-cheque') updateHeaderUI();
    }
  });

  // 6. Initialize Feature Views
  setupChequeIssuing(
    () => currentSession,
    () => getActiveAccount(),
    () => {
      renderDashboardView();
      renderHistoryView();
      updateHeaderUI();
    }
  );

  setupDashboard(switchView);

  setupRegister(
    switchView,
    () => currentSession,
    () => {
      renderDashboardView();
      updateHeaderUI();
    },
    (chequeId) => {
      if (loadChequeForEdit(chequeId)) {
        switchView('new-cheque');
      }
    }
  );

  setupCalibrationView(
    () => currentSession,
    () => {}
  );

  setupSettingsView(
    () => currentSession,
    () => getActiveAccount(),
    () => {},
    () => {
      updateLanStatusIndicator();
      refreshAllViews();
    }
  );

  // Clicking the sidebar LAN status chip jumps straight to Multi-PC LAN Sync settings
  document.getElementById('systemStatusChip')?.addEventListener('click', () => {
    switchView('settings');
    renderLanSyncSettings();
  });

  // 7. Ready State: Immediate Access to Cheque System
  currentSession = getCurrentSession();
  updateHeaderUI();
  applyRolePermissions();
  switchView('new-cheque');

  // 8. Connect to Shared Localhost/LAN Server (hydrates shared history & subscribes to live updates)
  await initSharedStorage(() => {
    refreshAllViews();
  });
  updateLanStatusIndicator();
  refreshAllViews();
}

// Kickstart on DOM Ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
