/**
 * Application Entry Point & Root Orchestrator
 * Cheque Manager — Digital Cheque Issuing & Printing System
 * 
 * Modular architecture:
 * - src/components/toast/       -> Toast notifications
 * - src/components/modals/      -> Security authorization & Session lock overlays
 * - src/components/navigation/  -> Shell navigation, Theme toggle & Role permissions
 * - src/views/issueCheque/      -> Digital cheque issuance & BDO live preview
 * - src/views/dashboard/        -> Executive disbursement KPIs & PDC radar
 * - src/views/register/         -> Cheque register ledger & CSV exporter
 * - src/views/calibration/      -> Millimeter printer calibration & feeder controls
 * - src/views/settings/         -> Security policies & operator accounts
 * - src/print/                  -> High-precision physical leaf & test sheet print engine
 * - src/services/               -> Storage, Auth, and Number-to-Words engines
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
import { seedSampleDataIfEmpty, getActiveAccount } from './services/storage.js';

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
import { setupChequeIssuing } from './views/issueCheque/issueCheque.js';
import { setupDashboard, renderDashboardView } from './views/dashboard/dashboard.js';
import { setupRegister, renderHistoryView } from './views/register/register.js';
import { setupCalibrationView } from './views/calibration/calibration.js';
import { setupSettingsView } from './views/settings/settings.js';

// Application State
let currentSession = null;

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
    }
  );

  setupCalibrationView(
    () => currentSession,
    () => {}
  );

  setupSettingsView(
    () => currentSession,
    () => getActiveAccount(),
    () => {
      // Account updated callback
    },
    () => {}
  );

  // 7. Ready State: Immediate Access to Cheque System
  currentSession = getCurrentSession();
  updateHeaderUI();
  applyRolePermissions();
  switchView('new-cheque');
}

// Kickstart on DOM Ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
