/**
 * Login & Session Lock Screen Controller
 * Handles Unified Login, Screen Locking, Inactivity Lock Timer, and Session Resumption.
 */

import { loginUser, clearSession, verifyCurrentPassword, IdleLockManager } from '../../services/auth.js';
import { showToast } from '../toast/toast.js';

let idleManager = null;
let currentSessionGetter = () => null;

/**
 * Display the Unified Login Screen Overlay
 */
export function showLoginOverlay() {
  const overlay = document.getElementById('loginScreenOverlay');
  if (!overlay) return;
  overlay.style.display = 'flex';
  const uInput = document.getElementById('loginUsername');
  const pInput = document.getElementById('loginPassword');
  const errEl = document.getElementById('loginErrorMsg');
  if (uInput) uInput.value = '';
  if (pInput) pInput.value = '';
  if (errEl) errEl.style.display = 'none';
  setTimeout(() => uInput?.focus(), 80);
}

/**
 * Hide the Unified Login Screen Overlay
 */
export function hideLoginOverlay() {
  const overlay = document.getElementById('loginScreenOverlay');
  if (overlay) overlay.style.display = 'none';
}

/**
 * Lock the application screen (invoked manually or via idle timeout)
 */
export function lockAppScreen() {
  const session = currentSessionGetter();
  if (!session) return;

  const overlay = document.getElementById('lockScreenOverlay');
  if (!overlay) return;

  const lName = document.getElementById('lockUserName');
  const lAvatar = document.getElementById('lockUserAvatar');
  if (lName) lName.textContent = session.fullName;
  if (lAvatar) lAvatar.textContent = session.fullName.substring(0, 2).toUpperCase();

  overlay.style.display = 'flex';
  const input = document.getElementById('inputUnlockPassword');
  const errEl = document.getElementById('lockErrorMsg');
  if (input) input.value = '';
  if (errEl) errEl.style.display = 'none';
  setTimeout(() => input?.focus(), 50);
}

/**
 * Hide the lock screen
 */
export function hideLockScreen() {
  const overlay = document.getElementById('lockScreenOverlay');
  if (overlay) overlay.style.display = 'none';
}

/**
 * Return current idle lock manager instance
 */
export function getIdleManager() {
  return idleManager;
}

/**
 * Initialize Unified Login and Lock Screen forms
 */
export function setupLoginAndLock({ getSession, onLoginSuccess, onLogout }) {
  currentSessionGetter = getSession || (() => null);

  // Setup idle lock manager
  idleManager = new IdleLockManager(() => {
    lockAppScreen();
  });

  const loginForm = document.getElementById('formUnifiedLogin');
  const uInput = document.getElementById('loginUsername');
  const pInput = document.getElementById('loginPassword');
  const errEl = document.getElementById('loginErrorMsg');

  // Unified login submission
  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const uVal = uInput.value.trim();
    const pVal = pInput.value;
    if (errEl) errEl.style.display = 'none';

    const res = await loginUser(uVal, pVal);
    if (res.success) {
      hideLoginOverlay();
      if (idleManager) idleManager.start();
      if (onLoginSuccess) onLoginSuccess(res.user);
    } else {
      if (errEl) {
        errEl.textContent = res.message || 'Invalid username or password.';
        errEl.style.display = 'block';
      }
      pInput?.select();
    }
  });

  // Unlock screen submission
  const unlockForm = document.getElementById('formUnlock');
  const unlockInput = document.getElementById('inputUnlockPassword');
  const unlockErr = document.getElementById('lockErrorMsg');

  unlockForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pwd = unlockInput?.value || '';
    const isMatch = await verifyCurrentPassword(pwd);

    if (isMatch) {
      hideLockScreen();
      if (idleManager) idleManager.unlock();
      showToast('Session unlocked', 'success');
    } else {
      if (unlockErr) unlockErr.style.display = 'block';
      unlockInput?.select();
    }
  });

  // Lock screen "Sign in as different user" button
  const btnLockSignOut = document.getElementById('btnLockSignOut');
  btnLockSignOut?.addEventListener('click', () => {
    clearSession();
    if (idleManager) idleManager.stop();
    hideLockScreen();
    if (onLogout) onLogout();
    showLoginOverlay();
    showToast('Please sign in with your credentials', 'info');
  });
}
