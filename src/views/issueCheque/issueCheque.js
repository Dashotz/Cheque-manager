/**
 * Issue Cheque View Controller
 * Orchestrates form lifecycle, print field toggles, edit mode, and cheque submission.
 */

import { amountToPesoWords } from '../../services/numberToWords.js';
import {
  addPayeeIfNotExists,
  getLastIssuedBy,
  setLastIssuedBy,
  saveCheque,
  getChequeById,
  getActiveAccount
} from '../../services/storage.js';
import { showToast } from '../../components/toast/toast.js';
import { executePhysicalChequePrint, executeTestSheetPrint } from '../../print/printEngine.js';
import { getPrintFieldStates, updateChequeLivePreview as renderPreview } from './chequePreview.js';
import { renderIssuerDatalist, renderPayeeDatalistAndChips as renderPayees } from './payeeDirectory.js';
import { formatAmountLive, formatAmountBlur, validateFormFields } from './chequeValidation.js';

export { getPrintFieldStates, renderIssuerDatalist, validateFormFields };

let getSession = () => null;
let getAccount = () => null;
let onChequeCommitted = () => {};
let currentCrossStyle = 'account-payee';
let editingChequeId = null;

export function updateChequeLivePreview() {
  renderPreview(currentCrossStyle);
}

export function renderPayeeDatalistAndChips() {
  renderPayees(updateChequeLivePreview);
}

function syncPrintFieldToggleUI() {
  const { checkNo, date, amount, payee } = getPrintFieldStates();

  document.getElementById('groupInputCheckNo')?.classList.toggle('field-print-off', !checkNo);
  document.getElementById('groupInputDate')?.classList.toggle('field-print-off', !date);
  document.getElementById('groupInputAmount')?.classList.toggle('field-print-off', !amount);
  document.getElementById('groupInputWords')?.classList.toggle('field-print-off', !amount);
  document.getElementById('groupInputPayee')?.classList.toggle('field-print-off', !payee);

  const setBadge = (id, off) => {
    const el = document.getElementById(id);
    if (el) el.style.display = off ? 'inline-flex' : 'none';
  };
  setBadge('badgeCheckNoOff', !checkNo);
  setBadge('badgeDatePrintOff', !date);
  setBadge('badgeAmountPrintOff', !amount);
  setBadge('badgePayeePrintOff', !payee);

  document.getElementById('btnPresetAll')?.classList.toggle('active', date && amount && payee);
  document.getElementById('btnPresetNameOnly')?.classList.toggle('active', !date && !amount && payee);
  document.getElementById('btnPresetDateAmount')?.classList.toggle('active', date && amount && !payee);

  updateChequeLivePreview();
}

function applyPrintPreset(preset) {
  const tCheckNo = document.getElementById('togglePrintCheckNo');
  const tDate = document.getElementById('togglePrintDate');
  const tAmt = document.getElementById('togglePrintAmount');
  const tPayee = document.getElementById('togglePrintPayee');
  if (!tDate || !tAmt || !tPayee) return;

  if (preset === 'name-only') {
    tDate.checked = false;
    tAmt.checked = false;
    tPayee.checked = true;
  } else if (preset === 'date-amount') {
    tDate.checked = true;
    tAmt.checked = true;
    tPayee.checked = false;
  } else {
    if (tCheckNo) tCheckNo.checked = true;
    tDate.checked = true;
    tAmt.checked = true;
    tPayee.checked = true;
  }
  syncPrintFieldToggleUI();
}

function setEditModeUI(cheque) {
  const banner = document.getElementById('editModeBanner');
  const bannerText = document.getElementById('editModeBannerText');
  const cardTitle = document.getElementById('formCardTitle');
  const cardSub = document.getElementById('formCardSubtitle');
  const btnDraftLabel = document.getElementById('btnSaveDraftLabel');
  const btnPrintLabel = document.getElementById('btnPrintChequeLabel');

  if (cheque) {
    editingChequeId = cheque.id;
    const refLabel = cheque.checkNo ? `Check #${cheque.checkNo}` : (cheque.payee || 'Cheque Record');
    if (banner) banner.style.display = 'flex';
    if (bannerText) bannerText.textContent = `Editing ${refLabel}${cheque.payee && cheque.checkNo ? ` — ${cheque.payee}` : ''}`;
    if (cardTitle) cardTitle.textContent = 'Edit Cheque Details';
    if (cardSub) cardSub.textContent = 'Editing Register Record';
    if (btnDraftLabel) btnDraftLabel.textContent = 'Save Changes';
    if (btnPrintLabel) btnPrintLabel.textContent = 'Save & Print Cheque';
  } else {
    editingChequeId = null;
    if (banner) banner.style.display = 'none';
    if (cardTitle) cardTitle.textContent = 'Cheque Details Entry';
    if (cardSub) cardSub.textContent = 'Flexible Print Toggles';
    if (btnDraftLabel) btnDraftLabel.textContent = 'Save as Draft';
    if (btnPrintLabel) btnPrintLabel.textContent = 'Authorize & Print Cheque';
  }
}

export function resetIssueForm(keepIssuedBy = true) {
  const inputCheckNo = document.getElementById('inputCheckNo');
  const inputIssuedBy = document.getElementById('inputIssuedBy');
  const inputDate = document.getElementById('inputDate');
  const inputPayee = document.getElementById('inputPayee');
  const inputAmount = document.getElementById('inputAmount');
  const inputWords = document.getElementById('inputAmountWords');
  const inputRemarks = document.getElementById('inputRemarks');

  [inputCheckNo, inputIssuedBy, inputDate, inputPayee, inputAmount].forEach(el => el?.classList.remove('input-field-error'));

  if (inputCheckNo) inputCheckNo.value = '';
  if (!keepIssuedBy && inputIssuedBy) inputIssuedBy.value = getLastIssuedBy();
  if (inputDate) inputDate.value = new Date().toISOString().split('T')[0];
  if (inputPayee) inputPayee.value = '';
  if (inputAmount) inputAmount.value = '';
  if (inputWords) inputWords.value = '';
  if (inputRemarks) inputRemarks.value = '';

  currentCrossStyle = 'account-payee';
  document.getElementById('btnCrossStyleAccountPayee')?.classList.add('active');
  document.getElementById('btnCrossStyleLinesOnly')?.classList.remove('active');
  if (typeof window.syncCrossChequeState === 'function') window.syncCrossChequeState(false);

  applyPrintPreset('all');
  setEditModeUI(null);
  updateChequeLivePreview();
}

export function loadChequeForEdit(chequeId) {
  const chk = getChequeById(chequeId);
  if (!chk) {
    showToast('Cheque record not found', 'error');
    return false;
  }

  const inputCheckNo = document.getElementById('inputCheckNo');
  const inputIssuedBy = document.getElementById('inputIssuedBy');
  const inputDate = document.getElementById('inputDate');
  const inputPayee = document.getElementById('inputPayee');
  const inputAmount = document.getElementById('inputAmount');
  const inputWords = document.getElementById('inputAmountWords');
  const inputRemarks = document.getElementById('inputRemarks');
  const btnStyleAcc = document.getElementById('btnCrossStyleAccountPayee');
  const btnStyleLines = document.getElementById('btnCrossStyleLinesOnly');

  if (inputCheckNo) inputCheckNo.value = chk.checkNo || '';
  if (inputIssuedBy) inputIssuedBy.value = chk.issuedBy || chk.createdBy || getLastIssuedBy() || '';
  if (inputDate) inputDate.value = chk.date || '';
  if (inputPayee) inputPayee.value = chk.payee || '';
  if (inputAmount) {
    inputAmount.value = chk.amount > 0
      ? Number(chk.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : '';
  }
  if (inputWords) inputWords.value = chk.amountInWords || (chk.amount > 0 ? amountToPesoWords(Number(chk.amount)) : '');
  if (inputRemarks) inputRemarks.value = chk.remarks || '';

  currentCrossStyle = chk.crossStyle || 'account-payee';
  btnStyleLines?.classList.toggle('active', currentCrossStyle === 'lines-only');
  btnStyleAcc?.classList.toggle('active', currentCrossStyle !== 'lines-only');
  if (typeof window.syncCrossChequeState === 'function') window.syncCrossChequeState(!!chk.isCrossed);

  const tCheckNo = document.getElementById('togglePrintCheckNo');
  const tDate = document.getElementById('togglePrintDate');
  const tAmt = document.getElementById('togglePrintAmount');
  const tPayee = document.getElementById('togglePrintPayee');
  const wasNameOnly = chk.payee && !chk.date && !(Number(chk.amount) > 0);

  if (tCheckNo) {
    tCheckNo.checked = chk.printFields?.checkNo !== undefined ? chk.printFields.checkNo !== false : Boolean(chk.checkNo);
  }
  if (tDate && tAmt && tPayee) {
    if (wasNameOnly) {
      tDate.checked = true;
      tAmt.checked = true;
      tPayee.checked = false;
    } else if (chk.printFields) {
      tDate.checked = chk.printFields.date !== false;
      tAmt.checked = chk.printFields.amount !== false;
      tPayee.checked = chk.printFields.payee !== false;
    } else {
      tDate.checked = true;
      tAmt.checked = true;
      tPayee.checked = true;
    }
  }

  setEditModeUI(chk);
  syncPrintFieldToggleUI();

  if (wasNameOnly) {
    showToast('Loaded Name-Only cheque — toggled to Date & Amount mode for easy completion!', 'info');
    inputDate?.focus();
  } else {
    showToast(`Editing cheque${chk.checkNo ? ` #${chk.checkNo}` : ''}`, 'info');
  }
  return true;
}

export function setupChequeIssuing(sessionGetter, accountGetter, onCommittedCallback) {
  getSession = sessionGetter;
  getAccount = accountGetter;
  if (onCommittedCallback) onChequeCommitted = onCommittedCallback;

  const inputCheckNo = document.getElementById('inputCheckNo');
  const inputIssuedBy = document.getElementById('inputIssuedBy');
  const inputDate = document.getElementById('inputDate');
  const inputPayee = document.getElementById('inputPayee');
  const inputAmount = document.getElementById('inputAmount');
  const inputWords = document.getElementById('inputAmountWords');
  const formToggleCross = document.getElementById('formToggleCrossCheque');
  const formCrossBox = document.getElementById('formCrossChequeBox');
  const formCrossBadge = document.getElementById('formCrossStatusBadge');
  const crossStyleBox = document.getElementById('crossStyleSelector');
  const btnStyleAcc = document.getElementById('btnCrossStyleAccountPayee');
  const btnStyleLines = document.getElementById('btnCrossStyleLinesOnly');

  if (!inputDate || !inputPayee) return;

  function syncCrossChequeState(isChecked) {
    if (formToggleCross) formToggleCross.checked = isChecked;
    if (formCrossBox) {
      formCrossBox.classList.toggle('is-active', isChecked);
      if (crossStyleBox) crossStyleBox.style.display = isChecked ? 'flex' : 'none';
      if (formCrossBadge) {
        formCrossBadge.textContent = isChecked
          ? (currentCrossStyle === 'lines-only' ? '// Two Lines Only //' : '// ACCOUNT PAYEE ONLY //')
          : 'Standard (Uncrossed)';
        formCrossBadge.className = `badge-status ${isChecked ? 'status-issued' : 'status-draft'} cross-status-chip`;
      }
    }
    updateChequeLivePreview();
  }
  window.syncCrossChequeState = syncCrossChequeState;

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

  ['togglePrintCheckNo', 'togglePrintDate', 'togglePrintAmount', 'togglePrintPayee'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', syncPrintFieldToggleUI);
  });

  document.getElementById('btnPresetAll')?.addEventListener('click', () => applyPrintPreset('all'));
  document.getElementById('btnPresetNameOnly')?.addEventListener('click', () => applyPrintPreset('name-only'));
  document.getElementById('btnPresetDateAmount')?.addEventListener('click', () => applyPrintPreset('date-amount'));

  document.getElementById('btnCancelEditMode')?.addEventListener('click', () => {
    resetIssueForm(true);
    showToast('Exited edit mode', 'info');
  });

  const navKeys = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab', 'Enter', 'Home', 'End'];

  if (inputIssuedBy) {
    const savedIssuer = getLastIssuedBy();
    if (savedIssuer) inputIssuedBy.value = savedIssuer.replace(/[0-9]/g, '');
    inputIssuedBy.addEventListener('keydown', (e) => {
      if (!navKeys.includes(e.key) && !e.ctrlKey && !e.metaKey && /^[0-9]$/.test(e.key)) e.preventDefault();
    });
    inputIssuedBy.addEventListener('input', () => {
      const cleaned = inputIssuedBy.value.replace(/[0-9]/g, '');
      if (cleaned !== inputIssuedBy.value) inputIssuedBy.value = cleaned;
      inputIssuedBy.classList.remove('input-field-error');
    });
    const saveIssuer = () => { setLastIssuedBy(inputIssuedBy.value); renderIssuerDatalist(); };
    inputIssuedBy.addEventListener('change', saveIssuer);
    inputIssuedBy.addEventListener('blur', saveIssuer);
  }

  if (inputCheckNo) {
    inputCheckNo.addEventListener('keydown', (e) => {
      if (!navKeys.includes(e.key) && !e.ctrlKey && !e.metaKey && !/^[0-9]$/.test(e.key)) e.preventDefault();
    });
    inputCheckNo.addEventListener('paste', (e) => {
      e.preventDefault();
      const clean = ((e.clipboardData || window.clipboardData).getData('text') || '').replace(/[^0-9]/g, '');
      const s = inputCheckNo.selectionStart || 0;
      const end = inputCheckNo.selectionEnd || 0;
      inputCheckNo.value = (inputCheckNo.value.slice(0, s) + clean + inputCheckNo.value.slice(end)).replace(/[^0-9]/g, '');
      inputCheckNo.classList.remove('input-field-error');
      updateChequeLivePreview();
    });
    inputCheckNo.addEventListener('input', () => {
      const cleaned = inputCheckNo.value.replace(/[^0-9]/g, '');
      if (cleaned !== inputCheckNo.value) inputCheckNo.value = cleaned;
      inputCheckNo.classList.remove('input-field-error');
      updateChequeLivePreview();
    });
  }

  inputDate.value = new Date().toISOString().split('T')[0];
  renderPayeeDatalistAndChips();
  renderIssuerDatalist();

  const setOffsetDate = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    inputDate.value = d.toISOString().split('T')[0];
    updateChequeLivePreview();
  };
  document.getElementById('btnDateToday')?.addEventListener('click', () => setOffsetDate(0));
  document.getElementById('btnDatePlus30')?.addEventListener('click', () => setOffsetDate(30));
  document.getElementById('btnDatePlus60')?.addEventListener('click', () => setOffsetDate(60));

  formToggleCross?.addEventListener('change', () => syncCrossChequeState(formToggleCross.checked));
  formCrossBox?.addEventListener('click', (e) => {
    if (e.target.closest('.toggle-control') || e.target.closest('.cross-style-selector')) return;
    if (formToggleCross) {
      formToggleCross.checked = !formToggleCross.checked;
      syncCrossChequeState(formToggleCross.checked);
    }
  });

  document.getElementById('toggleShowBgGuide')?.addEventListener('change', (e) => {
    document.getElementById('chequeCanvas')?.setAttribute('data-show-bg', e.target.checked ? 'true' : 'false');
  });

  const syncAmountWordsAndPreview = () => {
    const num = parseFloat(inputAmount.value.replace(/,/g, ''));
    inputWords.value = (!isNaN(num) && num > 0) ? amountToPesoWords(num) : '';
    updateChequeLivePreview();
  };

  const applyLiveAmountFormatting = () => {
    const oldVal = inputAmount.value;
    const oldPos = inputAmount.selectionStart || 0;
    const rawBefore = oldVal.slice(0, oldPos).replace(/[^0-9.]/g, '').length;
    const formatted = formatAmountLive(oldVal);
    inputAmount.value = formatted;

    let newPos = 0;
    let count = 0;
    for (let i = 0; i < formatted.length; i++) {
      if (/[0-9.]/.test(formatted[i])) count++;
      if (count === rawBefore) { newPos = i + 1; break; }
    }
    if (rawBefore === 0) newPos = 0;
    inputAmount.setSelectionRange(Math.min(newPos, formatted.length), Math.min(newPos, formatted.length));
  };

  inputAmount.addEventListener('keydown', (e) => {
    if (navKeys.includes(e.key)) {
      if (e.key === 'Backspace') {
        const cur = inputAmount.selectionStart;
        if (cur > 0 && inputAmount.selectionEnd === cur && inputAmount.value[cur - 1] === ',') {
          e.preventDefault();
          inputAmount.value = inputAmount.value.slice(0, cur - 2) + inputAmount.value.slice(cur - 1);
          applyLiveAmountFormatting();
          syncAmountWordsAndPreview();
        }
      }
      return;
    }
    if (e.ctrlKey || e.metaKey) return;
    if (e.key === '.') { if (inputAmount.value.includes('.')) e.preventDefault(); return; }
    if (/^[0-9]$/.test(e.key)) {
      const dotIdx = inputAmount.value.indexOf('.');
      const cur = inputAmount.selectionStart;
      if (dotIdx !== -1 && cur > dotIdx && inputAmount.selectionEnd === cur && inputAmount.value.slice(dotIdx + 1).length >= 2) {
        e.preventDefault();
      }
      return;
    }
    e.preventDefault();
  });

  inputAmount.addEventListener('paste', (e) => {
    e.preventDefault();
    const clean = ((e.clipboardData || window.clipboardData).getData('text') || '').replace(/[^0-9.]/g, '');
    if (!clean) return;
    const combined = inputAmount.value.slice(0, inputAmount.selectionStart) + clean + inputAmount.value.slice(inputAmount.selectionEnd);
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
    if (finalized) inputAmount.value = finalized;
    syncAmountWordsAndPreview();
  });

  document.getElementById('btnRegenerateWords')?.addEventListener('click', () => {
    const num = parseFloat(inputAmount.value.replace(/,/g, ''));
    if (!isNaN(num) && num > 0) {
      inputWords.value = amountToPesoWords(num);
      updateChequeLivePreview();
      showToast('Amount in words recalculated', 'info');
    }
  });

  inputDate.addEventListener('input', () => { inputDate.classList.remove('input-field-error'); updateChequeLivePreview(); });
  inputPayee.addEventListener('input', () => { inputPayee.classList.remove('input-field-error'); updateChequeLivePreview(); });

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
    if (e.key === 'Enter') { e.preventDefault(); recordPayeeToHistory(); inputAmount.focus(); }
  });

  inputWords.addEventListener('keydown', (e) => {
    if (!navKeys.includes(e.key) && !e.ctrlKey && !e.metaKey && /^[0-9]$/.test(e.key)) e.preventDefault();
  });
  inputWords.addEventListener('paste', (e) => {
    e.preventDefault();
    const clean = ((e.clipboardData || window.clipboardData).getData('text') || '').replace(/[0-9]/g, '');
    const s = inputWords.selectionStart || 0;
    const end = inputWords.selectionEnd || 0;
    inputWords.value = (inputWords.value.slice(0, s) + clean + inputWords.value.slice(end)).replace(/[0-9]/g, '');
    inputWords.classList.remove('input-field-error');
    updateChequeLivePreview();
  });
  inputWords.addEventListener('input', () => {
    const cleaned = inputWords.value.replace(/[0-9]/g, '');
    if (cleaned !== inputWords.value) inputWords.value = cleaned;
    inputWords.classList.remove('input-field-error');
    updateChequeLivePreview();
  });

  document.getElementById('btnQuickClear')?.addEventListener('click', () => { resetIssueForm(true); inputPayee.focus(); });
  document.getElementById('btnTestPrintAlign')?.addEventListener('click', () => executeTestSheetPrint());

  document.getElementById('btnSaveDraft')?.addEventListener('click', () => {
    if (!validateFormFields(true)) return;
    const isEdit = !!editingChequeId;
    const existing = isEdit ? getChequeById(editingChequeId) : null;
    commitChequeRecord(isEdit ? (existing?.status || 'issued') : 'draft');
    if (isEdit) resetIssueForm(true);
  });

  document.getElementById('btnPrintCheque')?.addEventListener('click', () => {
    if (!validateFormFields(false)) return;
    const isEdit = !!editingChequeId;
    const saved = commitChequeRecord('printed');
    executePhysicalChequePrint(saved);
    if (isEdit) resetIssueForm(true);
  });

  syncPrintFieldToggleUI();
}

export function commitChequeRecord(initialStatus = 'issued') {
  const printFields = getPrintFieldStates();
  const checkNoVal = document.getElementById('inputCheckNo')?.value.trim() || '';
  const issuedByInput = document.getElementById('inputIssuedBy')?.value.trim() || '';
  const rawDate = document.getElementById('inputDate').value;
  const rawPayee = document.getElementById('inputPayee').value.trim().toUpperCase();
  const parsedAmt = parseFloat(document.getElementById('inputAmount').value.replace(/,/g, ''));
  const rawAmt = !isNaN(parsedAmt) && parsedAmt > 0 ? parsedAmt : 0;
  const rawWords = document.getElementById('inputAmountWords').value.trim();
  const isCrossed = !!document.getElementById('formToggleCrossCheque')?.checked;
  const remarks = document.getElementById('inputRemarks').value.trim();

  const isEdit = !!editingChequeId;
  const finalCheckNo = (!isEdit && !printFields.checkNo) ? '' : checkNoVal;
  const dateVal = (!isEdit && !printFields.date) ? '' : rawDate;
  const amountVal = (!isEdit && !printFields.amount) ? 0 : rawAmt;
  const wordsVal = (!isEdit && !printFields.amount) ? '' : rawWords;
  const payeeVal = (!isEdit && !printFields.payee) ? '' : rawPayee;

  const today = new Date().toISOString().split('T')[0];
  let finalStatus = initialStatus;
  if (initialStatus !== 'draft' && initialStatus !== 'cleared' && initialStatus !== 'void' && dateVal && dateVal > today) {
    finalStatus = 'pdc';
  }

  const session = getSession();
  const account = getAccount() || getActiveAccount();
  const issuerName = issuedByInput || getLastIssuedBy() || (session ? session.fullName : 'Operator') || 'Operator';
  if (issuedByInput) setLastIssuedBy(issuedByInput);

  const saved = saveCheque({
    ...(isEdit ? { id: editingChequeId } : {}),
    accountId: account.id,
    checkNo: finalCheckNo,
    issuedBy: issuerName,
    date: dateVal,
    payee: payeeVal,
    amount: amountVal,
    amountInWords: wordsVal,
    printFields,
    isCrossed,
    crossStyle: currentCrossStyle,
    status: finalStatus,
    remarks
  }, issuerName);

  renderPayeeDatalistAndChips();
  renderIssuerDatalist();
  if (onChequeCommitted) onChequeCommitted(saved);

  const label = saved.checkNo ? `#${saved.checkNo}` : (saved.payee || 'Cheque');
  showToast(isEdit ? `Cheque ${label} updated successfully` : `Cheque ${label} committed successfully`, 'success');
  return saved;
}
