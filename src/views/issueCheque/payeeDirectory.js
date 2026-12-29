/**
 * Payee & Issuer Directory UI Helpers
 * Renders autocomplete datalists and quick-select payee chips.
 */

import { getPayees, deletePayee, getIssuers } from '../../services/storage.js';
import { showToast } from '../../components/toast/toast.js';

export function renderIssuerDatalist() {
  const issuers = getIssuers();
  const datalist = document.getElementById('issuerList');
  if (!datalist) return;
  datalist.innerHTML = '';
  issuers.forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    datalist.appendChild(opt);
  });
}

export function renderPayeeDatalistAndChips(onSelectPayee) {
  const payees = getPayees();
  const datalist = document.getElementById('payeeList');
  const chipsContainer = document.getElementById('quickPayeeChips');
  const emptyMsg = document.getElementById('payeeHistoryEmpty');
  const headerEl = document.getElementById('payeeHistoryHeader');
  const countEl = document.getElementById('payeeHistoryCount');

  if (datalist) datalist.innerHTML = '';
  if (chipsContainer) chipsContainer.innerHTML = '';

  if (countEl) countEl.textContent = payees.length;

  if (payees.length === 0) {
    if (emptyMsg) emptyMsg.style.display = 'flex';
    if (headerEl) headerEl.style.display = 'none';
    return;
  }

  if (emptyMsg) emptyMsg.style.display = 'none';
  if (headerEl) headerEl.style.display = 'flex';

  payees.forEach(p => {
    if (datalist) {
      const opt = document.createElement('option');
      opt.value = p;
      datalist.appendChild(opt);
    }

    if (chipsContainer) {
      const pill = document.createElement('div');
      pill.className = 'payee-chip-pill';

      const chipBtn = document.createElement('button');
      chipBtn.type = 'button';
      chipBtn.className = 'payee-chip-text';
      chipBtn.textContent = p;
      chipBtn.title = `Fill "${p}" as Payee`;
      chipBtn.addEventListener('click', () => {
        const pInput = document.getElementById('inputPayee');
        if (pInput) {
          pInput.value = p;
          if (typeof onSelectPayee === 'function') onSelectPayee();
          document.getElementById('inputAmount')?.focus();
        }
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'payee-chip-remove';
      removeBtn.innerHTML = '&times;';
      removeBtn.title = `Remove "${p}" from previous payees`;
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deletePayee(p);
        renderPayeeDatalistAndChips(onSelectPayee);
        showToast(`Removed "${p}" from payee suggestions`, 'info');
      });

      pill.appendChild(chipBtn);
      pill.appendChild(removeBtn);
      chipsContainer.appendChild(pill);
    }
  });
}

