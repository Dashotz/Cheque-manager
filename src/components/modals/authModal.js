/**
 * Security Authorization & Void Action Modal Controller
 * In single-user workstation mode, action confirmations are streamlined,
 * and the void modal preserves audit logging for cancellation reasons.
 */

import { updateChequeStatus, getLastIssuedBy } from '../../services/storage.js';
import { showToast } from '../toast/toast.js';

let pendingVoidChequeId = null;
let onChequeVoided = () => {};

export function setupPasswordModals(sessionGetter, onVoidCallback) {
  if (onVoidCallback) onChequeVoided = onVoidCallback;

  // Immediate passthrough for backwards compatibility with any remaining callers
  window.requestCrucialPasswordAuth = function(actionTitle, actionDesc, onAuthorizedCallback) {
    if (onAuthorizedCallback) onAuthorizedCallback();
  };

  // Void modal (Cancellation reason confirmation)
  const voidModal = document.getElementById('voidChequeModal');
  const voidForm = document.getElementById('formVoidCheque');

  window.openVoidChequeModal = function(chequeId, payeeName) {
    if (!voidModal) return;
    pendingVoidChequeId = chequeId;
    const infoEl = document.getElementById('voidModalChequeInfo');
    if (infoEl) infoEl.textContent = `Cheque for "${payeeName || 'this payee'}" will be marked VOID and cancelled.`;

    const rInput = document.getElementById('inputVoidReason');
    if (rInput) rInput.value = '';

    voidModal.style.display = 'flex';
    setTimeout(() => rInput?.focus(), 60);
  };

  voidForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const reason = document.getElementById('inputVoidReason')?.value.trim();

    if (pendingVoidChequeId && reason) {
      const actor = getLastIssuedBy() || 'Operator';
      updateChequeStatus(pendingVoidChequeId, 'void', reason, actor);
      voidModal.style.display = 'none';
      if (onChequeVoided) onChequeVoided();
      showToast('Cheque marked VOID', 'error');
      pendingVoidChequeId = null;
    }
  });

  document.getElementById('btnCancelVoidModal')?.addEventListener('click', () => {
    if (voidModal) voidModal.style.display = 'none';
    pendingVoidChequeId = null;
  });
}

export function closeAllModals() {
  const v = document.getElementById('voidChequeModal');
  if (v) v.style.display = 'none';
  pendingVoidChequeId = null;
}
