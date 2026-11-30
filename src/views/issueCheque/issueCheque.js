/**
 * Issue Cheque View Controller
 * Form input handling, Check Number & Issued By tracking, Print Field Toggles
 * (Name Only / Date & Amount / All), Edit Mode from Register, strict numeric validation,
 * dynamic words conversion, live preview updates, autocomplete payee directory, draft & print actions.
 */

import { amountToPesoWords } from '../../services/numberToWords.js';
import {
  getPayees,
  addPayeeIfNotExists,
  deletePayee,
  getIssuers,
  getLastIssuedBy,
  setLastIssuedBy,
  saveCheque,
  getChequeById,
  getActiveAccount,
  getCalibration
} from '../../services/storage.js';
import { showToast } from '../../components/toast/toast.js';
import { executePhysicalChequePrint, executeTestSheetPrint } from '../../print/printEngine.js';

let getSession = () => null;
let getAccount = () => null;
let onChequeCommitted = () => {};
let currentCrossStyle = 'account-payee';
let editingChequeId = null;

export function getPrintFieldStates() {
  return {
    checkNo: document.getElementById('togglePrintCheckNo')?.checked !== false,
    date: document.getElementById('togglePrintDate')?.checked !== false,
    amount: document.getElementById('togglePrintAmount')?.checked !== false,
    payee: document.getElementById('togglePrintPayee')?.checked !== false
  };
}

function syncPrintFieldToggleUI() {
  const { checkNo, date, amount, payee } = getPrintFieldStates();

  document.getElementById('groupInputCheckNo')?.classList.toggle('field-print-off', !checkNo);
  document.getElementById('groupInputDate')?.classList.toggle('field-print-off', !date);
  document.getElementById('groupInputAmount')?.classList.toggle('field-print-off', !amount);
  document.getElementById('groupInputWords')?.classList.toggle('field-print-off', !amount);
  document.getElementById('groupInputPayee')?.classList.toggle('field-print-off', !payee);

  const badgeCheckNo = document.getElementById('badgeCheckNoOff');
  const badgeDate = document.getElementById('badgeDatePrintOff');
  const badgeAmt = document.getElementById('badgeAmountPrintOff');
  const badgePayee = document.getElementById('badgePayeePrintOff');
  if (badgeCheckNo) badgeCheckNo.style.display = checkNo ? 'none' : 'inline-flex';
  if (badgeDate) badgeDate.style.display = date ? 'none' : 'inline-flex';
  if (badgeAmt) badgeAmt.style.display = amount ? 'none' : 'inline-flex';
  if (badgePayee) badgePayee.style.display = payee ? 'none' : 'inline-flex';

  // Highlight matching quick preset pill
  const btnAll = document.getElementById('btnPresetAll');
  const btnName = document.getElementById('btnPresetNameOnly');
  const btnDateAmt = document.getElementById('btnPresetDateAmount');
  btnAll?.classList.toggle('active', date && amount && payee);
  btnName?.classList.toggle('active', !date && !amount && payee);
  btnDateAmt?.classList.toggle('active', date && amount && !payee);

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
  const btnStyleAcc = document.getElementById('btnCrossStyleAccountPayee');
  const btnStyleLines = document.getElementById('btnCrossStyleLinesOnly');

  [inputCheckNo, inputIssuedBy, inputDate, inputPayee, inputAmount].forEach(el => el?.classList.remove('input-field-error'));

  if (inputCheckNo) inputCheckNo.value = '';
  if (!keepIssuedBy && inputIssuedBy) {
    inputIssuedBy.value = getLastIssuedBy();
  }
  if (inputDate) inputDate.value = new Date().toISOString().split('T')[0];
  if (inputPayee) inputPayee.value = '';
  if (inputAmount) inputAmount.value = '';
  if (inputWords) inputWords.value = '';
  if (inputRemarks) inputRemarks.value = '';

  currentCrossStyle = 'account-payee';
  btnStyleAcc?.classList.add('active');
  btnStyleLines?.classList.remove('active');
  if (typeof window.syncCrossChequeState === 'function') {
    window.syncCrossChequeState(false);
  }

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

  // Cross style
  currentCrossStyle = chk.crossStyle || 'account-payee';
  if (currentCrossStyle === 'lines-only') {
    btnStyleLines?.classList.add('active');
    btnStyleAcc?.classList.remove('active');
  } else {
    btnStyleAcc?.classList.add('active');
    btnStyleLines?.classList.remove('active');
  }
  if (typeof window.syncCrossChequeState === 'function') {
    window.syncCrossChequeState(!!chk.isCrossed);
  }

  // Smart default print toggles when editing a Name-Only cheque:
  // If it was previously printed with Name Only (no date & no amount), pre-select Date & Amount so they can immediately fill & print Date + Amount!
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
  const toggleBg = document.getElementById('toggleShowBgGuide');
  const crossStyleBox = document.getElementById('crossStyleSelector');
  const btnStyleAcc = document.getElementById('btnCrossStyleAccountPayee');
  const btnStyleLines = document.getElementById('btnCrossStyleLinesOnly');

  const togglePrintCheckNo = document.getElementById('togglePrintCheckNo');
  const togglePrintDate = document.getElementById('togglePrintDate');
  const togglePrintAmount = document.getElementById('togglePrintAmount');
  const togglePrintPayee = document.getElementById('togglePrintPayee');

  if (!inputDate || !inputPayee) return;

  // Cross Cheque state handler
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

  // Print Field Toggles & Presets
  togglePrintCheckNo?.addEventListener('change', syncPrintFieldToggleUI);
  togglePrintDate?.addEventListener('change', syncPrintFieldToggleUI);
  togglePrintAmount?.addEventListener('change', syncPrintFieldToggleUI);
  togglePrintPayee?.addEventListener('change', syncPrintFieldToggleUI);

  document.getElementById('btnPresetAll')?.addEventListener('click', () => applyPrintPreset('all'));
  document.getElementById('btnPresetNameOnly')?.addEventListener('click', () => applyPrintPreset('name-only'));
  document.getElementById('btnPresetDateAmount')?.addEventListener('click', () => applyPrintPreset('date-amount'));

  // Cancel Edit Mode button
  document.getElementById('btnCancelEditMode')?.addEventListener('click', () => {
    resetIssueForm(true);
    showToast('Exited edit mode', 'info');
  });

  // Restore last used Issued By name on this PC (letters/spaces/dots/hyphens only — no digits)
  const navKeysCommon = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab', 'Enter', 'Home', 'End'];
  if (inputIssuedBy) {
    const savedIssuer = getLastIssuedBy();
    if (savedIssuer) inputIssuedBy.value = savedIssuer.replace(/[0-9]/g, '');
    inputIssuedBy.addEventListener('keydown', (e) => {
      if (navKeysCommon.includes(e.key) || e.ctrlKey || e.metaKey) return;
      if (/^[0-9]$/.test(e.key)) e.preventDefault();
    });
    inputIssuedBy.addEventListener('input', () => {
      const cleaned = inputIssuedBy.value.replace(/[0-9]/g, '');
      if (cleaned !== inputIssuedBy.value) inputIssuedBy.value = cleaned;
      inputIssuedBy.classList.remove('input-field-error');
    });
    inputIssuedBy.addEventListener('change', () => {
      setLastIssuedBy(inputIssuedBy.value);
      renderIssuerDatalist();
    });
    inputIssuedBy.addEventListener('blur', () => {
      setLastIssuedBy(inputIssuedBy.value);
      renderIssuerDatalist();
    });
  }

  // Check Number strict digits-only filter & live preview update
  if (inputCheckNo) {
    inputCheckNo.addEventListener('keydown', (e) => {
      if (navKeysCommon.includes(e.key) || e.ctrlKey || e.metaKey) return;
      if (!/^[0-9]$/.test(e.key)) e.preventDefault();
    });
    inputCheckNo.addEventListener('paste', (e) => {
      e.preventDefault();
      const pasted = (e.clipboardData || window.clipboardData).getData('text') || '';
      const clean = pasted.replace(/[^0-9]/g, '');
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

  // Default date to today
  const today = new Date().toISOString().split('T')[0];
  inputDate.value = today;

  // Render quick payee chips & issuers
  renderPayeeDatalistAndChips();
  renderIssuerDatalist();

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
      if (e.target.closest('.toggle-control') || e.target.closest('.cross-style-selector')) return;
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

  // Amount in Words strict no-digits filter
  inputWords.addEventListener('keydown', (e) => {
    if (navKeysCommon.includes(e.key) || e.ctrlKey || e.metaKey) return;
    if (/^[0-9]$/.test(e.key)) e.preventDefault();
  });
  inputWords.addEventListener('paste', (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData || window.clipboardData).getData('text') || '';
    const clean = pasted.replace(/[0-9]/g, '');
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

  // Clear form
  document.getElementById('btnQuickClear')?.addEventListener('click', () => {
    resetIssueForm(true);
    inputPayee.focus();
  });

  // Test alignment sheet print
  document.getElementById('btnTestPrintAlign')?.addEventListener('click', () => {
    executeTestSheetPrint();
  });

  // Save Draft / Save Changes (when editing)
  document.getElementById('btnSaveDraft')?.addEventListener('click', () => {
    if (!validateFormFields(true)) return;
    const isEdit = !!editingChequeId;
    const existing = isEdit ? getChequeById(editingChequeId) : null;
    commitChequeRecord(isEdit ? (existing?.status || 'issued') : 'draft');
    if (isEdit) {
      resetIssueForm(true);
    }
  });

  // Authorize & Print Cheque (or Save & Print when editing)
  document.getElementById('btnPrintCheque')?.addEventListener('click', () => {
    if (!validateFormFields(false)) return;
    const isEdit = !!editingChequeId;
    const saved = commitChequeRecord('printed');
    executePhysicalChequePrint(saved);
    if (isEdit) {
      resetIssueForm(true);
    }
  });

  syncPrintFieldToggleUI();
}

export function validateFormFields(isSaveOnly = false) {
  const inputCheckNo = document.getElementById('inputCheckNo');
  const inputIssuedBy = document.getElementById('inputIssuedBy');
  const inputDate = document.getElementById('inputDate');
  const inputPayee = document.getElementById('inputPayee');
  const inputAmount = document.getElementById('inputAmount');
  const inputWords = document.getElementById('inputAmountWords');

  [inputCheckNo, inputIssuedBy, inputDate, inputPayee, inputAmount, inputWords].forEach(el => {
    el?.classList.remove('input-field-error');
  });

  const printFields = getPrintFieldStates();
  const checkNoVal = inputCheckNo?.value.trim() || '';
  const issuedByVal = inputIssuedBy?.value.trim() || '';
  const dateVal = inputDate.value.trim();
  const payeeVal = inputPayee.value.trim();
  const rawAmt = inputAmount.value.replace(/,/g, '').trim();
  const amt = parseFloat(rawAmt);
  const wordsVal = inputWords?.value.trim() || '';

  if (!isSaveOnly && !printFields.date && !printFields.payee && !printFields.amount) {
    showToast('Please enable at least one field (Date, Amount, or Name) to print', 'error');
    return false;
  }

  // Check Number validation (numbers only; required when Check No. toggle is ON)
  if (printFields.checkNo) {
    if (checkNoVal && !/^\d+$/.test(checkNoVal)) {
      inputCheckNo?.classList.add('input-field-error');
      showToast('Check Number must contain numbers only (no letters or symbols)', 'error');
      inputCheckNo?.focus();
      return false;
    }
  } else if (checkNoVal && !/^\d+$/.test(checkNoVal)) {
    inputCheckNo?.classList.add('input-field-error');
    showToast('Check Number must contain numbers only', 'error');
    inputCheckNo?.focus();
    return false;
  }

  // Issued By validation (no numbers)
  if (issuedByVal && /\d/.test(issuedByVal)) {
    inputIssuedBy?.classList.add('input-field-error');
    showToast('Issued By name cannot contain numbers', 'error');
    inputIssuedBy?.focus();
    return false;
  }

  if (printFields.date && !dateVal) {
    inputDate.classList.add('input-field-error');
    showToast('Please select a cheque date (or toggle Date OFF)', 'error');
    inputDate.focus();
    return false;
  }

  // Payee Name: allows numbers (e.g. 7-ELEVEN, 3M, 101 TRADING CORP.), disallows *
  if (printFields.payee) {
    if (!payeeVal || payeeVal.length < 2) {
      inputPayee.classList.add('input-field-error');
      showToast('Please enter a valid payee name (or toggle Name OFF)', 'error');
      inputPayee.focus();
      return false;
    }
    if (payeeVal.includes('*')) {
      inputPayee.classList.add('input-field-error');
      showToast('Please enter payee without asterisks (***)', 'error');
      inputPayee.focus();
      return false;
    }
  } else if (payeeVal && payeeVal.includes('*')) {
    inputPayee.classList.add('input-field-error');
    showToast('Please enter payee without asterisks (***)', 'error');
    inputPayee.focus();
    return false;
  }

  // Amount in Figures validation (strictly numeric)
  if (rawAmt && !/^\d+(\.\d{1,2})?$/.test(rawAmt)) {
    inputAmount.classList.add('input-field-error');
    showToast('Amount must be a valid number only (no text)', 'error');
    inputAmount.focus();
    return false;
  }

  if (printFields.amount) {
    if (!rawAmt || isNaN(amt) || amt <= 0) {
      inputAmount.classList.add('input-field-error');
      showToast('Please enter an amount greater than ₱0.00 (or toggle Amount OFF)', 'error');
      inputAmount.focus();
      return false;
    }
    if (amt > 999999999.99) {
      inputAmount.classList.add('input-field-error');
      showToast('Amount exceeds maximum allowable cheque limit (₱999,999,999.99)', 'error');
      inputAmount.focus();
      return false;
    }
  } else if (rawAmt && !isNaN(amt) && amt > 999999999.99) {
    inputAmount.classList.add('input-field-error');
    showToast('Amount exceeds maximum allowable cheque limit (₱999,999,999.99)', 'error');
    inputAmount.focus();
    return false;
  }

  // Amount in Words validation (must NOT contain any numbers)
  if (wordsVal && /\d/.test(wordsVal)) {
    inputWords?.classList.add('input-field-error');
    showToast('Amount in Words cannot contain numbers — use words only', 'error');
    inputWords?.focus();
    return false;
  }

  return true;
}

export function updateChequeLivePreview() {
  const dateInput = document.getElementById('inputDate');
  if (!dateInput) return;

  const printFields = getPrintFieldStates();
  const checkNoVal = document.getElementById('inputCheckNo')?.value.trim() || '';
  const dateVal = dateInput.value;
  const payeeVal = document.getElementById('inputPayee')?.value.trim().toUpperCase() || '';
  const amountVal = document.getElementById('inputAmount')?.value.replace(/,/g, '') || '';
  const wordsVal = document.getElementById('inputAmountWords')?.value.trim() || '';
  const isCrossed = !!document.getElementById('formToggleCrossCheque')?.checked;

  // 0. Check Number on visual top header (hidden if Check No. toggle is OFF)
  const checkNoEl = document.getElementById('previewCheckNo');
  if (checkNoEl) {
    checkNoEl.textContent = (printFields.checkNo && checkNoVal) ? checkNoVal : '[ ---------- ]';
  }

  // 1. Populate the 8 Date Boxes: M M D D Y Y Y Y (blank if Date print toggle is OFF)
  if (printFields.date && dateVal && dateVal.includes('-')) {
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

  // 2. Payee (hidden on preview if Payee print toggle is OFF)
  const payeeEl = document.getElementById('previewPayeeText');
  if (payeeEl) {
    if (!printFields.payee) {
      payeeEl.textContent = '';
    } else {
      payeeEl.textContent = payeeVal || 'PAYEE NAME HERE';
    }
  }

  // 3. Amount in Words (hidden on preview if Amount print toggle is OFF)
  const wordsEl = document.getElementById('previewWordsText');
  if (wordsEl) {
    if (!printFields.amount) {
      wordsEl.textContent = '';
    } else {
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
  }

  // 4. Amount in Figures (hidden on preview if Amount print toggle is OFF)
  const num = parseFloat(amountVal);
  const figEl = document.getElementById('previewAmountFigures');
  if (figEl) {
    if (!printFields.amount) {
      figEl.textContent = '';
    } else if (!isNaN(num) && num > 0) {
      figEl.textContent = num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } else {
      figEl.textContent = '0.00';
    }
  }

  // 5. Cross Stamp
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

  // When creating a new cheque with toggled-off fields, don't save toggled-off defaults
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
  if (issuedByInput) {
    setLastIssuedBy(issuedByInput);
  }

  const chequeData = {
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
  };

  const saved = saveCheque(chequeData, issuerName);

  renderPayeeDatalistAndChips();
  renderIssuerDatalist();
  if (onChequeCommitted) onChequeCommitted(saved);

  const label = saved.checkNo ? `#${saved.checkNo}` : (saved.payee || 'Cheque');
  showToast(isEdit ? `Cheque ${label} updated successfully` : `Cheque ${label} committed successfully`, 'success');
  return saved;
}
