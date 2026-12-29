/**
 * Cheque Live Preview Renderer & Print Field State Reader
 * Keeps the visual BDO cheque canvas synchronized with form inputs and print toggles.
 */

import { getCalibration } from '../../services/storage.js';

export function getPrintFieldStates() {
  return {
    checkNo: document.getElementById('togglePrintCheckNo')?.checked !== false,
    date: document.getElementById('togglePrintDate')?.checked !== false,
    amount: document.getElementById('togglePrintAmount')?.checked !== false,
    payee: document.getElementById('togglePrintPayee')?.checked !== false
  };
}

export function updateChequeLivePreview(crossStyle = 'account-payee') {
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
    payeeEl.textContent = !printFields.payee ? '' : (payeeVal || 'PAYEE NAME HERE');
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
    crossText.textContent = crossStyle === 'lines-only' ? '' : '// ACCOUNT PAYEE ONLY //';
  }

  // Calibration offset display tag
  const calib = getCalibration();
  const offsetTag = document.getElementById('previewCalibrationOffsetTag');
  if (offsetTag) {
    offsetTag.textContent = `Offset: X ${calib.offsetXmm}mm / Y ${calib.offsetYmm}mm`;
  }
}

