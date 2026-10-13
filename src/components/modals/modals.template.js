/**
 * Modals & Overlays Template
 * Cleaned for single-user workstation:
 * Only the Void Cheque confirmation modal is kept for mandatory cancellation audit logging.
 */

export const modalsTemplate = `
  <!-- VOID CHEQUE REASON CONFIRMATION MODAL -->
  <div class="modal-overlay" id="voidChequeModal" style="display: none;">
    <div class="modal-card modal-tactile">
      <div class="modal-header">
        <div class="modal-badge-warn">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        </div>
        <div>
          <h3 class="modal-title">Void Cheque Confirmation</h3>
          <p class="modal-desc" id="voidModalChequeInfo">Cheque will be marked VOID and cancelled.</p>
        </div>
      </div>

      <form id="formVoidCheque" class="modal-body">
        <div class="form-group">
          <label for="inputVoidReason" class="input-label">Cancellation Reason</label>
          <input type="text" id="inputVoidReason" class="input-field" placeholder="e.g. Typographical error on payee, damaged leaf" required autofocus>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn-tactile btn-ghost" id="btnCancelVoidModal">Cancel</button>
          <button type="submit" class="btn-tactile btn-danger" id="btnConfirmVoidModal">
            Void & Cancel Cheque
          </button>
        </div>
      </form>
    </div>
  </div>
`;
