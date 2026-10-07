/**
 * Issue Cheque View Controller
 * Form input handling, strict numeric validation, dynamic words conversion,
 * live preview updates, autocomplete payee directory, draft & print actions.
 */

import { amountToPesoWords } from '../../services/numberToWords.js';
import { 
  getPayees, 
  addPayeeIfNotExists, 
  deletePayee, 
  saveCheque, 
  getActiveAccount, 
  getCalibration 
} from '../../services/storage.js';
import { showToast } from '../../components/toast/toast.js';
import { executePhysicalChequePrint, executeTestSheetPrint } from '../../print/printEngine.js';

let getSession = () => null;
let getAccount = () => null;
let onChequeCommitted = () => {};
let currentCrossStyle = 'account-payee';

export function setupChequeIssuing(sessionGetter, accountGetter, onCommittedCallback) {
  getSession = sessionGetter;
  getAccount = accountGetter;
  if (onCommittedCallback) onChequeCommitted = onCommittedCallback;

  const form = document.getElementById('chequeForm');
  const inputDate = document.getElementById('inputDate');
  const inputPayee = document.getElementById('inputPayee');
  const inputAmount = document.getElementById('inputAmount');
  const inputWords = document.getElementById('inputAmountWords');
  const formToggleCross = document.getElementById('formToggleCrossCheque');
  const formCrossBox = document.getElementById('formCrossChequeBox');
  const formCrossBadge = document.getElementById('formCrossStatusBadge');
  const toggleBg = document.getElementById('toggleShowBgGuide');
  const crossStyleBox = document.getElementById('crossStyleSelector');
  const btnStyleAcc = document.getElementById('btnCrossStyleAccountPayee');
  const btnStyleLines = document.getElementById('btnCrossStyleLinesOnly');

  if (!inputDate || !inputPayee) return;

  // Cross Cheque state handler (supports Account Payee Only & Two Parallel Lines)
  function syncCrossChequeState(isChecked) {
    if (formToggleCross) formToggleCross.checked = isChecked;
    if (formCrossBox) {
      if (isChecked) {
        formCrossBox.classList.add('is-active');
        if (crossStyleBox) crossStyleBox.style.display = 'flex';
        if (formCrossBadge) {
          formCrossBadge.textContent = currentCrossStyle === 'lines-only' ? '// Two Lines Only //' : '// ACCOUNT PAYEE ONLY //';
          formCrossBadge.className = 'badge-status status-issued cross-status-chip';
        }
      } else {
        formCrossBox.classList.remove('is-active');
        if (crossStyleBox) crossStyleBox.style.display = 'none';
        if (formCrossBadge) {
          formCrossBadge.textContent = 'Standard (Uncrossed)';
          formCrossBadge.className = 'badge-status status-draft cross-status-chip';
        }
      }
    }
    updateChequeLivePreview();
  }
  window.syncCrossChequeState = syncCrossChequeState;

  // Cross style buttons
  btnStyleAcc?.addEventListener('click', (e) => {
    e.stopPropagation();
    currentCrossStyle = 'account-payee';
    btnStyleAcc.classList.add('active');
    btnStyleLines?.classList.remove('active');
    if (formCrossBadge) formCrossBadge.textContent = '// ACCOUNT PAYEE ONLY //';
    updateChequeLivePreview();
  });

  btnStyleLines?.addEventListener('click', (e) => {
    e.stopPropagation();
    currentCrossStyle = 'lines-only';
    btnStyleLines.classList.add('active');
    btnStyleAcc?.classList.remove('active');
    if (formCrossBadge) formCrossBadge.textContent = '// Two Lines Only //';
    updateChequeLivePreview();
  });

  // Default date to today
  const today = new Date().toISOString().split('T')[0];
  inputDate.value = today;

  // Render quick payee chips
  renderPayeeDatalistAndChips();

  // Quick date buttons
  document.getElementById('btnDateToday')?.addEventListener('click', () => {
    inputDate.value = new Date().toISOString().split('T')[0];
    updateChequeLivePreview();
  });
  document.getElementById('btnDatePlus30')?.addEventListener('click', () => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    inputDate.value = d.toISOString().split('T')[0];
    updateChequeLivePreview();
  });
  document.getElementById('btnDatePlus60')?.addEventListener('click', () => {
    const d = new Date();
    d.setDate(d.getDate() + 60);
    inputDate.value = d.toISOString().split('T')[0];
    updateChequeLivePreview();
  });

  // Cross toggle
  if (formToggleCross) {
    formToggleCross.addEventListener('change', () => syncCrossChequeState(formToggleCross.checked));
  }
  if (formCrossBox) {
    formCrossBox.addEventListener('click', (e) => {
      if (e.target.closest('.toggle-control')) return;
      if (formToggleCross) {
        formToggleCross.checked = !formToggleCross.checked;
        syncCrossChequeState(formToggleCross.checked);
      }
    });
  }

  // Guide toggle
  if (toggleBg) {
    toggleBg.addEventListener('change', () => {
      document.getElementById('chequeCanvas')?.setAttribute('data-show-bg', toggleBg.checked ? 'true' : 'false');
    });
  }

  // Amount formatting helpers
  function formatAmountLive(val) {
    if (!val) return '';
    const clean = val.replace(/[^0-9.]/g, '');
    if (!clean) return '';

    const dotIdx = clean.indexOf('.');
    let intStr = dotIdx !== -1 ? clean.slice(0, dotIdx) : clean;
    let decStr = dotIdx !== -1 ? clean.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2) : null;

    if (intStr.length > 1) {
      intStr = intStr.replace(/^0+/, '') || '0';
    } else if (intStr.length === 0 && dotIdx !== -1) {
      intStr = '0';
    }

    const formattedInt = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return dotIdx !== -1 ? `${formattedInt}.${decStr}` : formattedInt;
  }

  function formatAmountBlur(val) {
    if (!val || !val.trim()) return '';
    const num = parseFloat(val.replace(/,/g, ''));
    if (isNaN(num) || num <= 0) return '';
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function syncAmountWordsAndPreview() {
    const raw = inputAmount.value.replace(/,/g, '');
    const num = parseFloat(raw);
    if (!isNaN(num) && num > 0) {
      inputWords.value = amountToPesoWords(num);
    } else {
      inputWords.value = '';
    }
    updateChequeLivePreview();
  }

  function applyLiveAmountFormatting() {
    const oldVal = inputAmount.value;
    const oldPos = inputAmount.selectionStart || 0;
    const rawBefore = oldVal.slice(0, oldPos).replace(/[^0-9.]/g, '').length;
    const formatted = formatAmountLive(oldVal);
    inputAmount.value = formatted;

    let newPos = 0;
    let count = 0;
    for (let i = 0; i < formatted.length; i++) {
      if (/[0-9.]/.test(formatted[i])) count++;
      if (count === rawBefore) {
        newPos = i + 1;
        break;
      }
    }
    if (rawBefore === 0) newPos = 0;
    if (newPos > formatted.length) newPos = formatted.length;
    inputAmount.setSelectionRange(newPos, newPos);
  }

  // Keydown filter
  inputAmount.addEventListener('keydown', (e) => {
    const navKeys = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab', 'Enter', 'Home', 'End'];
    if (navKeys.includes(e.key)) {
      if (e.key === 'Backspace') {
        const cur = inputAmount.selectionStart;
        if (cur > 0 && inputAmount.selectionEnd === cur && inputAmount.value[cur - 1] === ',') {
          e.preventDefault();
          const val = inputAmount.value;
          inputAmount.value = val.slice(0, cur - 2) + val.slice(cur - 1);
          applyLiveAmountFormatting();
          syncAmountWordsAndPreview();
        }
      }
      return;
    }

    if (e.ctrlKey || e.metaKey) return;

    if (e.key === '.') {
      if (inputAmount.value.includes('.')) {
        e.preventDefault();
      }
      return;
    }

    if (/^[0-9]$/.test(e.key)) {
      const val = inputAmount.value;
      const dotIdx = val.indexOf('.');
      const cur = inputAmount.selectionStart;
      const selLen = inputAmount.selectionEnd - cur;
      if (dotIdx !== -1 && cur > dotIdx && selLen === 0) {
        const decPart = val.slice(dotIdx + 1);
        if (decPart.length >= 2) {
          e.preventDefault();
        }
      }
      return;
    }

    e.preventDefault();
  });

  inputAmount.addEventListener('paste', (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData || window.clipboardData).getData('text') || '';
    const clean = pasted.replace(/[^0-9.]/g, '');
    if (!clean) return;

    const curStart = inputAmount.selectionStart;
    const curEnd = inputAmount.selectionEnd;
    const curVal = inputAmount.value;
    const combined = curVal.slice(0, curStart) + clean + curVal.slice(curEnd);
    
    inputAmount.value = formatAmountLive(combined);
    syncAmountWordsAndPreview();
  });

  inputAmount.addEventListener('input', () => {
    inputAmount.classList.remove('input-field-error');
    applyLiveAmountFormatting();
    syncAmountWordsAndPreview();
  });

  inputAmount.addEventListener('blur', () => {
    const finalized = formatAmountBlur(inputAmount.value);
    if (finalized) {
      inputAmount.value = finalized;
    }
    syncAmountWordsAndPreview();
  });

  // Words recalculate
  document.getElementById('btnRegenerateWords')?.addEventListener('click', () => {
    const num = parseFloat(inputAmount.value.replace(/,/g, ''));
    if (!isNaN(num) && num > 0) {
      inputWords.value = amountToPesoWords(num);
      updateChequeLivePreview();
      showToast('Amount in words recalculated', 'info');
    }
  });

  // Input listeners
  inputDate.addEventListener('input', () => {
    inputDate.classList.remove('input-field-error');
    updateChequeLivePreview();
  });
  inputPayee.addEventListener('input', () => {
    inputPayee.classList.remove('input-field-error');
    updateChequeLivePreview();
  });

  const recordPayeeToHistory = () => {
    const val = inputPayee.value.trim().toUpperCase();
    if (val.length >= 2 && val !== 'PAYEE NAME HERE') {
      addPayeeIfNotExists(val);
      renderPayeeDatalistAndChips();
    }
  };

  inputPayee.addEventListener('change', recordPayeeToHistory);
  inputPayee.addEventListener('blur', recordPayeeToHistory);
  inputPayee.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      recordPayeeToHistory();
      inputAmount.focus();
    }
  });

  inputWords.addEventListener('input', updateChequeLivePreview);

  // Clear form
  document.getElementById('btnQuickClear')?.addEventListener('click', () => {
    [inputDate, inputPayee, inputAmount].forEach(el => el.classList.remove('input-field-error'));
    inputPayee.value = '';
    inputAmount.value = '';
    inputWords.value = '';
    const rem = document.getElementById('inputRemarks');
    if (rem) rem.value = '';
    currentCrossStyle = 'account-payee';
    btnStyleAcc?.classList.add('active');
    btnStyleLines?.classList.remove('active');
    syncCrossChequeState(false);
    updateChequeLivePreview();
    inputPayee.focus();
  });

  // Test alignment sheet print
  document.getElementById('btnTestPrintAlign')?.addEventListener('click', () => {
    executeTestSheetPrint();
  });

  // Save Draft
  document.getElementById('btnSaveDraft')?.addEventListener('click', () => {
    if (!validateFormFields()) return;
    const payeeName = inputPayee.value.trim().toUpperCase();
    window.requestCrucialPasswordAuth(
      'Authorize Save Draft',
      `Save Cheque for "${payeeName}" as Draft?`,
      () => {
        commitChequeRecord('draft');
      }
    );
  });

  // Authorize & Print Cheque
  document.getElementById('btnPrintCheque')?.addEventListener('click', () => {
    if (!validateFormFields()) return;
    
    const payeeName = inputPayee.value.trim().toUpperCase();
    const amountVal = parseFloat(inputAmount.value.replace(/,/g, ''));
    const formattedAmount = `₱${amountVal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

    window.requestCrucialPasswordAuth(
      'Authorize Cheque Issuance',
      `Confirm issuing Cheque for "${payeeName}" in the amount of ${formattedAmount}.`,
      () => {
        const saved = commitChequeRecord('printed');
        executePhysicalChequePrint(saved);
      }
    );
  });

  updateChequeLivePreview();
}

export function validateFormFields() {
  const inputDate = document.getElementById('inputDate');
  const inputPayee = document.getElementById('inputPayee');
  const inputAmount = document.getElementById('inputAmount');

  inputDate.classList.remove('input-field-error');
  inputPayee.classList.remove('input-field-error');
  inputAmount.classList.remove('input-field-error');

  const dateVal = inputDate.value.trim();
  const payeeVal = inputPayee.value.trim();
  const rawAmt = inputAmount.value.replace(/,/g, '').trim();
  const amt = parseFloat(rawAmt);

  if (!dateVal) {
    inputDate.classList.add('input-field-error');
    showToast('Please select a cheque date', 'error');
    inputDate.focus();
    return false;
  }

  if (!payeeVal || payeeVal.length < 2) {
    inputPayee.classList.add('input-field-error');
    showToast('Please enter a valid payee name (minimum 2 characters)', 'error');
    inputPayee.focus();
    return false;
  }
  if (payeeVal.includes('*')) {
    inputPayee.classList.add('input-field-error');
    showToast('Please enter payee without asterisks (***)', 'error');
    inputPayee.focus();
    return false;
  }

  if (!rawAmt || isNaN(amt) || amt <= 0) {
    inputAmount.classList.add('input-field-error');
    showToast('Please enter an amount in figures greater than ₱0.00', 'error');
    inputAmount.focus();
    return false;
  }
  if (amt > 999999999.99) {
    inputAmount.classList.add('input-field-error');
    showToast('Amount exceeds maximum allowable cheque limit (₱999,999,999.99)', 'error');
    inputAmount.focus();
    return false;
  }

  return true;
}

export function updateChequeLivePreview() {
  const dateInput = document.getElementById('inputDate');
  if (!dateInput) return;
  const dateVal = dateInput.value;
  const payeeVal = document.getElementById('inputPayee')?.value.trim().toUpperCase() || '';
  const amountVal = document.getElementById('inputAmount')?.value.replace(/,/g, '') || '';
  const wordsVal = document.getElementById('inputAmountWords')?.value.trim() || '';
  const isCrossed = !!document.getElementById('formToggleCrossCheque')?.checked;

  // 1. Populate the 8 Date Boxes: M M D D Y Y Y Y
  if (dateVal && dateVal.includes('-')) {
    const [y, m, d] = dateVal.split('-');
    const digits = `${m}${d}${y}`;
    for (let i = 0; i < 8; i++) {
      const box = document.getElementById(`dBox${i}`);
      if (box) box.textContent = digits[i] || '';
    }
  } else {
    for (let i = 0; i < 8; i++) {
      const box = document.getElementById(`dBox${i}`);
      if (box) box.textContent = '';
    }
  }

  // 2. Payee
  const payeeEl = document.getElementById('previewPayeeText');
  if (payeeEl) {
    payeeEl.textContent = payeeVal || 'PAYEE NAME HERE';
  }

  // 3. Amount in Words
  const wordsEl = document.getElementById('previewWordsText');
  if (wordsEl) {
    const text = wordsVal || 'AMOUNT IN WORDS WILL APPEAR HERE';
    wordsEl.textContent = text;
    const len = text.length;
    if (len > 95) {
      wordsEl.style.fontSize = '0.38vw';
      wordsEl.style.letterSpacing = '-0.03em';
    } else if (len > 80) {
      wordsEl.style.fontSize = '0.43vw';
      wordsEl.style.letterSpacing = '-0.025em';
    } else if (len > 65) {
      wordsEl.style.fontSize = '0.48vw';
      wordsEl.style.letterSpacing = '-0.02em';
    } else if (len > 45) {
      wordsEl.style.fontSize = '0.54vw';
      wordsEl.style.letterSpacing = '-0.01em';
    } else {
      wordsEl.style.fontSize = '0.62vw';
      wordsEl.style.letterSpacing = 'normal';
    }
  }

  // 4. Amount in Figures
  const num = parseFloat(amountVal);
  const figEl = document.getElementById('previewAmountFigures');
  if (figEl) {
    if (!isNaN(num) && num > 0) {
      figEl.textContent = num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } else {
      figEl.textContent = '0.00';
    }
  }

  // 5. Cross Stamp (Symmetrical Corner Crossing)
  const crossStamp = document.getElementById('printCrossStamp');
  const crossText = document.getElementById('previewCrossText');
  if (crossStamp) {
    crossStamp.style.display = isCrossed ? 'block' : 'none';
  }
  if (crossText) {
    crossText.textContent = currentCrossStyle === 'lines-only' ? '' : '// ACCOUNT PAYEE ONLY //';
  }

  // Calibration offset display tag
  const calib = getCalibration();
  const offsetTag = document.getElementById('previewCalibrationOffsetTag');
  if (offsetTag) {
    offsetTag.textContent = `Offset: X ${calib.offsetXmm}mm / Y ${calib.offsetYmm}mm`;
  }
}

export function renderPayeeDatalistAndChips() {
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
          updateChequeLivePreview();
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
        renderPayeeDatalistAndChips();
        showToast(`Removed "${p}" from payee suggestions`, 'info');
      });

      pill.appendChild(chipBtn);
      pill.appendChild(removeBtn);
      chipsContainer.appendChild(pill);
    }
  });
}

export function commitChequeRecord(initialStatus = 'issued') {
  const dateVal = document.getElementById('inputDate').value;
  const payeeVal = document.getElementById('inputPayee').value.trim().toUpperCase();
  const amt = parseFloat(document.getElementById('inputAmount').value.replace(/,/g, ''));
  const wordsVal = document.getElementById('inputAmountWords').value.trim();
  const isCrossed = !!document.getElementById('formToggleCrossCheque')?.checked;
  const remarks = document.getElementById('inputRemarks').value.trim();

  const today = new Date().toISOString().split('T')[0];
  let finalStatus = initialStatus;
  if (initialStatus !== 'draft' && dateVal > today) {
    finalStatus = 'pdc';
  }

  const session = getSession();
  const account = getAccount() || getActiveAccount();

  const chequeData = {
    accountId: account.id,
    date: dateVal,
    payee: payeeVal,
    amount: amt,
    amountInWords: wordsVal,
    isCrossed,
    crossStyle: currentCrossStyle,
    status: finalStatus,
    remarks
  };

  const saved = saveCheque(chequeData, session ? session.fullName : 'Operator');

  renderPayeeDatalistAndChips();
  if (onChequeCommitted) onChequeCommitted(saved);

  showToast(`Cheque for "${saved.payee}" committed successfully`, 'success');
  return saved;
}
