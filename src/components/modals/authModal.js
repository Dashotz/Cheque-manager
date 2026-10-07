/**
 * Security Authorization & Crucial Action Modal Controller
 * Gatekeeper for critical financial operations (Issuing, Voiding, Calibration, User Admin).
 */

import { verifyCurrentPassword } from '../../services/auth.js';
import { updateChequeStatus } from '../../services/storage.js';
import { showToast } from '../toast/toast.js';

let pendingCrucialAction = null;
let pendingVoidChequeId = null;
let getSession = () => null;
let onChequeVoided = () => {};

export function setupPasswordModals(sessionGetter, onVoidCallback) {
  if (sessionGetter) getSession = sessionGetter;
  if (onVoidCallback) onChequeVoided = onVoidCallback;

  const pwdModal = document.getElementById('passwordConfirmModal');
  const pwdForm = document.getElementById('formPasswordConfirm');
  const pwdInput = document.getElementById('inputConfirmPassword');
  const pwdError = document.getElementById('pwdModalError');

  window.requestCrucialPasswordAuth = function(actionTitle, actionDesc, onAuthorizedCallback) {
    if (!pwdModal || !pwdInput) {
      if (onAuthorizedCallback) onAuthorizedCallback();
      return;
    }

    const titleEl = document.getElementById('pwdModalTitle');
    const descEl = document.getElementById('pwdModalDesc');
    if (titleEl) titleEl.textContent = actionTitle || 'Security Authorization';
    if (descEl) descEl.textContent = actionDesc || 'Please enter your password to authorize this action.';

    const currentSession = getSession();
    if (currentSession) {
      const uNameEl = document.getElementById('pwdModalUserName');
      const avatarEl = document.getElementById('pwdModalAvatar');
      const labelEl = document.getElementById('pwdModalLabel');
      if (uNameEl) uNameEl.textContent = `Operator: ${currentSession.fullName} (@${currentSession.username})`;
      if (avatarEl) avatarEl.textContent = currentSession.fullName.substring(0, 2).toUpperCase();
      if (labelEl) labelEl.textContent = `Password for ${currentSession.username}`;
      pwdInput.placeholder = `Enter password for ${currentSession.username}`;
    }

    pwdInput.value = '';
    if (pwdError) pwdError.style.display = 'none';
    pendingCrucialAction = onAuthorizedCallback;
    pwdModal.style.display = 'flex';
    setTimeout(() => pwdInput.focus(), 60);
  };

  pwdForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const entered = pwdInput.value;
    const ok = await verifyCurrentPassword(entered);

    if (ok) {
      pwdModal.style.display = 'none';
      const action = pendingCrucialAction;
      pendingCrucialAction = null;
      if (action) action();
    } else {
      const currentSession = getSession();
      if (pwdError) {
        pwdError.textContent = `Incorrect password for ${currentSession ? currentSession.username : 'user'}. Please try again.`;
        pwdError.style.display = 'block';
      }
      pwdInput.select();
    }
  });

  document.getElementById('btnCancelPasswordModal')?.addEventListener('click', () => {
    if (pwdModal) pwdModal.style.display = 'none';
    pendingCrucialAction = null;
  });

  // Void modal
  const voidModal = document.getElementById('voidChequeModal');
  const voidForm = document.getElementById('formVoidCheque');

  window.openVoidChequeModal = function(chequeId, payeeName) {
    if (!voidModal) return;
    pendingVoidChequeId = chequeId;
    const infoEl = document.getElementById('voidModalChequeInfo');
    if (infoEl) infoEl.textContent = `Cheque for "${payeeName || 'this payee'}" will be marked VOID and cancelled.`;

    const currentSession = getSession();
    if (currentSession) {
      const vNameEl = document.getElementById('voidModalUserName');
      const vAvatarEl = document.getElementById('voidModalAvatar');
      const vLabelEl = document.getElementById('voidModalLabel');
      const vPwdInput = document.getElementById('inputVoidPassword');
      if (vNameEl) vNameEl.textContent = `Operator: ${currentSession.fullName} (@${currentSession.username})`;
      if (vAvatarEl) vAvatarEl.textContent = currentSession.fullName.substring(0, 2).toUpperCase();
      if (vLabelEl) vLabelEl.textContent = `Password for ${currentSession.username}`;
      if (vPwdInput) vPwdInput.placeholder = `Enter password for ${currentSession.username}`;
    }

    const rInput = document.getElementById('inputVoidReason');
    const pInput = document.getElementById('inputVoidPassword');
    const vErr = document.getElementById('voidModalError');
    if (rInput) rInput.value = '';
    if (pInput) pInput.value = '';
    if (vErr) vErr.style.display = 'none';

    voidModal.style.display = 'flex';
    setTimeout(() => rInput?.focus(), 60);
  };

  voidForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const reason = document.getElementById('inputVoidReason')?.value.trim();
    const pwd = document.getElementById('inputVoidPassword')?.value;
    const ok = await verifyCurrentPassword(pwd);

    if (!ok) {
      const currentSession = getSession();
      const vErr = document.getElementById('voidModalError');
      if (vErr) {
        vErr.textContent = `Incorrect password for ${currentSession ? currentSession.username : 'user'}.`;
        vErr.style.display = 'block';
      }
      return;
    }

    if (pendingVoidChequeId && reason) {
      const currentSession = getSession();
      updateChequeStatus(pendingVoidChequeId, 'void', reason, currentSession ? currentSession.fullName : 'Operator');
      voidModal.style.display = 'none';
      if (onChequeVoided) onChequeVoided();
      showToast('Cheque voided successfully', 'error');
    }
  });

  document.getElementById('btnCancelVoidModal')?.addEventListener('click', () => {
    if (voidModal) voidModal.style.display = 'none';
    pendingVoidChequeId = null;
  });
}

export function closeAllModals() {
  const p = document.getElementById('passwordConfirmModal');
  const v = document.getElementById('voidChequeModal');
  const u = document.getElementById('newUserModal');
  if (p) p.style.display = 'none';
  if (v) v.style.display = 'none';
  if (u) u.style.display = 'none';
  pendingCrucialAction = null;
}
