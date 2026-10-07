/**
 * Navigation, Theme & Session Shell Controller
 * Manages view routing, sidebar tabs, responsive drawer, theme switcher, hotkeys, and header state.
 */

import { getCheques } from '../../services/storage.js';
import { clearSession } from '../../services/auth.js';
import { showToast } from '../toast/toast.js';
import { closeAllModals } from '../modals/authModal.js';

let currentSessionGetter = () => null;
let onViewChanged = () => {};

/**
 * ----------------- THEME MANAGEMENT (LIGHT / OBSIDIAN) -----------------
 */
export function initTheme() {
  const saved = localStorage.getItem('cheque_manager_theme') || 'dark';
  applyTheme(saved);

  const btnHeader = document.getElementById('btnThemeToggle');
  const btnLogin = document.getElementById('btnLoginThemeToggle');

  btnHeader?.addEventListener('click', toggleTheme);
  btnLogin?.addEventListener('click', toggleTheme);
}

export function applyTheme(theme) {
  const isLight = theme === 'light';
  if (isLight) {
    document.body.classList.remove('theme-obsidian');
    document.body.classList.add('theme-light');
  } else {
    document.body.classList.remove('theme-light');
    document.body.classList.add('theme-obsidian');
  }

  const label = document.querySelector('#btnThemeToggle .theme-label');
  if (label) {
    label.textContent = isLight ? 'Dark' : 'Light';
  }

  localStorage.setItem('cheque_manager_theme', isLight ? 'light' : 'dark');
}

export function toggleTheme() {
  const isLight = document.body.classList.contains('theme-light');
  const next = isLight ? 'dark' : 'light';
  applyTheme(next);
  showToast(`Switched to ${next === 'light' ? 'Light' : 'Obsidian Dark'} mode`, 'info');
}

/**
 * ----------------- ROLE PERMISSIONS & HEADER STATE -----------------
 */
export function applyRolePermissions(session) {
  const currentSession = session || currentSessionGetter();
  if (!currentSession) return;
  const isAdmin = currentSession.role === 'admin';

  // Toggle body classes for CSS styling
  if (isAdmin) {
    document.body.classList.remove('role-clerk', 'role-issuer', 'role-user');
    document.body.classList.add('role-admin');
  } else {
    document.body.classList.remove('role-admin');
    document.body.classList.add('role-clerk');
  }

  // Hide or show Admin-only navigation and sections
  document.querySelectorAll('.admin-only').forEach(el => {
    el.style.display = isAdmin ? 'flex' : 'none';
  });
}

export function updateHeaderUI(session) {
  const currentSession = session || currentSessionGetter();
  if (currentSession) {
    const uName = document.getElementById('headerUserName');
    const uRole = document.getElementById('headerUserRole');
    const uAvatar = document.getElementById('headerUserAvatar');
    const lName = document.getElementById('lockUserName');
    const lAvatar = document.getElementById('lockUserAvatar');

    if (uName) uName.textContent = currentSession.fullName;
    if (uRole) uRole.textContent = currentSession.role === 'admin' ? 'ADMIN' : 'OFFICER';
    if (uAvatar) uAvatar.textContent = currentSession.fullName.substring(0, 2).toUpperCase();
    if (lName) lName.textContent = currentSession.fullName;
    if (lAvatar) lAvatar.textContent = currentSession.fullName.substring(0, 2).toUpperCase();
  }

  // Update history count badge
  const allCheques = getCheques();
  const countBadge = document.getElementById('navChequeCount');
  if (countBadge) countBadge.textContent = allCheques.length;
}

/**
 * ----------------- VIEW SWITCHER -----------------
 */
export function switchView(viewId) {
  const currentSession = currentSessionGetter();

  // Guard admin-only views from standard users
  if (currentSession && currentSession.role !== 'admin' && (viewId === 'calibration' || viewId === 'settings')) {
    showToast('Restricted: Administrator access required', 'error');
    switchView('new-cheque');
    return;
  }

  // Update sidebar active state
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.view === viewId);
  });

  // Show corresponding panel
  const panels = {
    'new-cheque': 'viewNewCheque',
    'dashboard': 'viewDashboard',
    'history': 'viewHistory',
    'calibration': 'viewCalibration',
    'settings': 'viewSettings'
  };

  document.querySelectorAll('.view-panel').forEach(p => p.classList.remove('active'));
  const activePanelId = panels[viewId] || 'viewNewCheque';
  const panelEl = document.getElementById(activePanelId);
  if (panelEl) panelEl.classList.add('active');

  // Notify listeners (e.g. to re-render dashboard or register table)
  if (onViewChanged) onViewChanged(viewId);
}

/**
 * ----------------- NAVIGATION SETUP -----------------
 */
export function setupNavigation({ getSession, onLockScreen, onLogout, onViewSwitch }) {
  currentSessionGetter = getSession || (() => null);
  if (onViewSwitch) onViewChanged = onViewSwitch;

  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetView = btn.dataset.view;
      switchView(targetView);
      // Close mobile drawer if open
      document.getElementById('appSidebar')?.classList.remove('open');
    });
  });

  // Mobile drawer toggle
  const mobileToggle = document.getElementById('mobileNavToggle');
  mobileToggle?.addEventListener('click', () => {
    document.getElementById('appSidebar')?.classList.toggle('open');
  });

  // Header lock screen button
  document.getElementById('btnLockScreen')?.addEventListener('click', () => {
    if (onLockScreen) onLockScreen();
  });

  // Header logout button
  document.getElementById('btnLogout')?.addEventListener('click', () => {
    clearSession();
    closeAllModals();
    if (onLogout) onLogout();
    showToast('Signed out successfully', 'info');
  });

  // Keyboard Hotkeys: Alt+N (New Cheque), Alt+L (Lock Screen), Esc (Close Modals)
  window.addEventListener('keydown', (e) => {
    if (e.altKey && (e.key === 'n' || e.key === 'N')) {
      e.preventDefault();
      switchView('new-cheque');
      document.getElementById('inputPayee')?.focus();
    }
    if (e.altKey && (e.key === 'l' || e.key === 'L')) {
      e.preventDefault();
      if (onLockScreen) onLockScreen();
    }
    if (e.key === 'Escape') {
      closeAllModals();
    }
  });

  // Quick action switcher buttons embedded across views
  document.getElementById('btnDashNewCheque')?.addEventListener('click', () => switchView('new-cheque'));
  document.getElementById('btnRegisterNewCheque')?.addEventListener('click', () => switchView('new-cheque'));
  document.getElementById('btnViewAllHistory')?.addEventListener('click', () => switchView('history'));
}
