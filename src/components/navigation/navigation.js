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
export function applyRolePermissions() {
  document.body.classList.remove('role-clerk', 'role-issuer', 'role-user');
  document.body.classList.add('role-admin');
  document.querySelectorAll('.admin-only').forEach(el => {
    el.style.display = 'flex';
  });
}

export function updateHeaderUI() {
  // Update history count badge
  const allCheques = getCheques();
  const countBadge = document.getElementById('navChequeCount');
  if (countBadge) countBadge.textContent = allCheques.length;
}

/**
 * ----------------- VIEW SWITCHER -----------------
 */
export function switchView(viewId) {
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
export function setupNavigation({ onViewSwitch }) {
  if (onViewSwitch) onViewChanged = onViewSwitch;

  const closeMobileDrawer = () => {
    document.getElementById('appSidebar')?.classList.remove('open');
    document.getElementById('sidebarBackdrop')?.classList.remove('active');
  };

  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetView = btn.dataset.view;
      switchView(targetView);
      closeMobileDrawer();
    });
  });

  // Mobile drawer toggle & backdrop
  const mobileToggle = document.getElementById('mobileNavToggle');
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');

  mobileToggle?.addEventListener('click', () => {
    const sidebar = document.getElementById('appSidebar');
    const isOpen = sidebar?.classList.toggle('open');
    if (isOpen) {
      sidebarBackdrop?.classList.add('active');
    } else {
      sidebarBackdrop?.classList.remove('active');
    }
  });

  sidebarBackdrop?.addEventListener('click', () => {
    closeMobileDrawer();
  });

  // Desktop Productivity Hotkeys:
  // Alt+N (Issue), Alt+D (Dashboard), Alt+H (History), Alt+C (Calibration), Alt+S (Settings)
  // '/' (Focus Cheque Register search), Esc (Close Modals & Mobile Drawer)
  window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;

    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      const k = e.key.toLowerCase();
      if (k === 'n') {
        e.preventDefault();
        switchView('new-cheque');
        document.getElementById('inputPayee')?.focus();
      } else if (k === 'd') {
        e.preventDefault();
        switchView('dashboard');
      } else if (k === 'h') {
        e.preventDefault();
        switchView('history');
      } else if (k === 'c') {
        e.preventDefault();
        switchView('calibration');
      } else if (k === 's') {
        e.preventDefault();
        switchView('settings');
      }
    } else if (e.key === '/' && !isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const historyPanel = document.getElementById('viewHistory');
      if (historyPanel?.classList.contains('active')) {
        e.preventDefault();
        document.getElementById('inputSearchCheques')?.focus();
      }
    }

    if (e.key === 'Escape') {
      closeAllModals();
      closeMobileDrawer();
    }
  });

  // Quick action switcher buttons embedded across views
  document.getElementById('btnDashNewCheque')?.addEventListener('click', () => switchView('new-cheque'));
  document.getElementById('btnRegisterNewCheque')?.addEventListener('click', () => switchView('new-cheque'));
  document.getElementById('btnViewAllHistory')?.addEventListener('click', () => switchView('history'));
}
